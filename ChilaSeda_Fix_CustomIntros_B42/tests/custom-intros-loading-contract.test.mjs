import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const modRoot = fileURLToPath(new URL('../', import.meta.url));
const sourceRoot = new URL('../Source/chilaseda/customintros/', import.meta.url);
const overlay = await readFile(new URL('CustomIntrosLoadingOverlay.java', sourceRoot), 'utf8');
const advance = await readFile(new URL('CustomIntrosAutoContinue.java', sourceRoot), 'utf8');
const jdkBin = path.resolve(modRoot, '../.tools/jdk-25.0.5/bin');
const gameRoot = 'J:/SteamLibrary/steamapps/common/ProjectZomboid';
const gameJar = path.join(gameRoot, 'projectzomboid.jar');
const zombieBuddyJar = 'J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar';
const customIntrosJar = 'J:/SteamLibrary/steamapps/workshop/content/108600/3830292718/mods/PZCustomIntros/42/media/java/client/PZCustomIntros.jar';

test('vanilla zombie animation and quick tips draw after the custom loading canvas', () => {
  assert.match(overlay, /@Patch\(className = "pzcustomintros\.Boot", methodName = "renderLoading"/);
  assert.match(overlay, /@Patch\.OnExit/);
  assert.match(overlay, /if \(introRendered\) drawVanillaLoadingDetails\(\)/);
  assert.match(overlay, /invoke\(type, state, "renderProgressIndicator"\)/);
  assert.match(overlay, /invoke\(type, state, "doQuickTips"\)/);
});

test('automatic Continue changes only the final vanilla click wait after an intro', () => {
  assert.match(advance, /@Patch\(className = "zombie\.gameStates\.GameLoadingState", methodName = "update"/);
  assert.match(advance, /@Patch\.Return\(readOnly = false\) StateAction originalResult/);
  assert.match(advance, /originalResult == StateAction\.Remain/);
  assert.match(advance, /return originalRemains && activeIntro && introClosed && loadingReady && !trouble/);
  assert.match(advance, /!worldStreamBusy\(\)/);
  assert.match(advance, /!animationsLoading\(\)/);
  assert.match(advance, /originalResult = StateAction\.Continue/);
});

test('ZombieBuddy-inlined helpers are public in compiled classes and packaged JAR', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'custom-intros-access-'));
  try {
    const sourcePath = path.join(modRoot, 'Source/chilaseda/customintros/CustomIntrosAutoContinue.java');
    const classPath = [zombieBuddyJar, gameJar, customIntrosJar].join(';');
    execFileSync(path.join(jdkBin, 'javac.exe'), ['-classpath', classPath, '-d', tempDir, sourcePath]);

    const compiled = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-classpath', tempDir, 'chilaseda.customintros.CustomIntrosAutoContinue',
    ], { encoding: 'utf8' });
    const modInfo = fs.readFileSync(path.join(modRoot, '42/mod.info'), 'utf8');
    const javaJarFile = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
    assert.ok(javaJarFile, 'mod.info must select the packaged Java archive');
    const packagedJar = path.join(modRoot, '42', javaJarFile.replaceAll('/', path.sep));
    const jarTool = path.join(jdkBin, 'jar.exe');
    const archiveEntries = execFileSync(jarTool, ['tf', packagedJar], { encoding: 'utf8' });
    assert.match(archiveEntries, /chilaseda\/customintros\/CustomIntrosAutoContinue\.class/);
    execFileSync(jarTool, [
      'xf', packagedJar, 'chilaseda/customintros/CustomIntrosAutoContinue.class',
    ], { cwd: tempDir });
    const extracted = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-classpath', tempDir, 'chilaseda.customintros.CustomIntrosAutoContinue',
    ], { encoding: 'utf8' });

    for (const method of [
      'continueWhenReady', 'shouldAutoContinue', 'readStatic', 'readBoolean',
      'worldStreamBusy', 'animationsLoading', 'trace',
    ]) {
      const publicSignature = new RegExp(`public static [^\\n]*\\b${method}\\(`);
      assert.match(compiled, publicSignature, `${method} must be public in javac output`);
      assert.match(extracted, publicSignature, `${method} must be public in the selected JAR`);
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
