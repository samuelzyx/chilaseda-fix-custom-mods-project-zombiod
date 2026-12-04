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

test('vanilla zombie animation and quick tips draw from a transparent loading overlay over the intro', () => {
  assert.match(overlay, /@Patch\(className = "pzcustomintros\.GameCanvas", methodName = "end"/);
  assert.match(overlay, /@Patch\.OnExit/);
  assert.match(overlay, /newInstance\(\)/);
  assert.match(overlay, /invoke\(loadingType, state, "loadQuickTipList"\)/);
  assert.match(overlay, /invoke\(type, state, "renderProgressIndicator"\)/);
  assert.match(overlay, /invoke\(type, state, "doQuickTips"\)/);
  assert.match(overlay, /event=overlay-draw-issued frame=custom-intro-ui/);
  assert.doesNotMatch(overlay, /currentLoadingState/);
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
    const sourcePaths = [
      path.join(modRoot, 'Source/chilaseda/customintros/CustomIntrosAutoContinue.java'),
      path.join(modRoot, 'Source/chilaseda/customintros/CustomIntrosLoadingOverlay.java'),
    ];
    const classPath = [zombieBuddyJar, gameJar, customIntrosJar].join(';');
    execFileSync(path.join(jdkBin, 'javac.exe'), ['-classpath', classPath, '-d', tempDir, ...sourcePaths]);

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
    assert.match(archiveEntries, /chilaseda\/customintros\/CustomIntrosLoadingOverlay\.class/);
    execFileSync(jarTool, [
      'xf', packagedJar, 'chilaseda/customintros/CustomIntrosAutoContinue.class',
      'chilaseda/customintros/CustomIntrosLoadingOverlay.class',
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

    const workshop = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-c', '-classpath', customIntrosJar, 'pzcustomintros.GameCanvas',
    ], { encoding: 'utf8' });
    assert.match(workshop, /void end\(\);/);

    const boot = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-c', '-classpath', customIntrosJar, 'pzcustomintros.Boot',
    ], { encoding: 'utf8' });
    const frameStart = boot.indexOf('frame(pzcustomintros.Session, float)');
    const frameEnd = boot.indexOf('\n  private static', frameStart + 1);
    const frame = boot.slice(frameStart, frameEnd < 0 ? undefined : frameEnd);
    const customDraw = frame.indexOf('Session.draw');
    const canvasEnd = frame.indexOf('GameCanvas.end');
    const uiFrameEnd = frame.indexOf('Core.EndFrameUI');
    assert.ok(customDraw >= 0 && customDraw < canvasEnd, 'custom intro must draw before GameCanvas.end');
    assert.ok(canvasEnd >= 0 && canvasEnd < uiFrameEnd, 'GameCanvas.end must run before the UI frame closes');

    const overlayClass = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-classpath', tempDir, 'chilaseda.customintros.CustomIntrosLoadingOverlay',
    ], { encoding: 'utf8' });
    for (const method of [
      'drawVanillaLoadingDetails', 'getOverlayLoadingState', 'invoke', 'trace', 'setTraceEnabled',
    ]) {
      assert.match(overlayClass, new RegExp(`public static [^\\n]*\\b${method}\\(`),
        `${method} must be public because ZombieBuddy inserts its advice into GameCanvas`);
    }
    for (const field of [
      'TRACE_ENABLED', 'MAX_TRACE_LINES', 'TRACE_LINES', 'overlayReadyLogged', 'overlayLoadingState',
    ]) {
      assert.match(overlayClass, new RegExp(`public static [^\\n]*\\b${field};`),
        `${field} must be public for bytecode referenced from GameCanvas`);
    }

    const loading = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-classpath', gameJar, 'zombie.gameStates.GameLoadingState',
    ], { encoding: 'utf8' });
    for (const method of ['loadQuickTipList', 'renderProgressIndicator', 'doQuickTips']) {
      assert.match(loading, new RegExp(`private void ${method}\\(\\);`),
        `vanilla ${method} must exist for transparent rendering`);
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
