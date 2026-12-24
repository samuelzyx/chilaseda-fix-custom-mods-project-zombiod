import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { resolveJdkBin } from '../../ChilaSeda_Fix_Viewpoint_B42/tests/contract-paths.mjs';

const modRoot = path.resolve(import.meta.dirname, '..');
const sourcePath = path.join(modRoot, 'Source/chilaseda/animalbalance/ZombieLungeNullMoodlesGuard.java');
const contractPath = path.join(modRoot, 'tests/ZombieLungeNullMoodlesGuardContract.java');
const source = fs.readFileSync(sourcePath, 'utf8');
const modInfo = fs.readFileSync(path.join(modRoot, '42/mod.info'), 'utf8');
const gameJar = 'J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar';
const zombieBuddyJar = 'J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar';
const jdkBin = resolveJdkBin(modRoot);

test('skip only the unsafe lunge callback and package public ZombieBuddy helpers', () => {
  assert.match(source, /@Patch\(className = "zombie\.characters\.IsoGameCharacter", methodName = "attackFromWindowsLunge"/);
  assert.match(source, /@Patch\.OnEnter\(skipOn = true\)/);
  assert.match(source, /@Patch\.This IsoGameCharacter character/);
  assert.match(source, /character\.getMoodles\(\) != null/);
  assert.match(source, /return true;/);
  assert.match(modInfo, /^modversion=2\.3\.19$/m);
  assert.match(modInfo, /^require=.*ZombieBuddy$/m);
  assert.match(modInfo, /^loadModAfter=ZombieBuddy,/m);

  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);
  assert.ok(fs.existsSync(zombieBuddyJar), `ZombieBuddy archive not found: ${zombieBuddyJar}`);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zombie-lunge-moodles-'));
  try {
    const classPath = [gameJar, zombieBuddyJar].join(';');
    execFileSync(path.join(jdkBin, 'javac.exe'), [
      '-classpath', classPath,
      '-d', tempDir,
      sourcePath,
      contractPath,
    ]);
    const executed = execFileSync(path.join(jdkBin, 'java.exe'), [
      '-classpath', `${classPath};${tempDir}`,
      'chilaseda.animalbalance.ZombieLungeNullMoodlesGuardContract',
    ], { encoding: 'utf8' });
    assert.match(executed, /Zombie lunge null-Moodles contract passed/);

    const compiled = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-classpath', tempDir, 'chilaseda.animalbalance.ZombieLungeNullMoodlesGuard',
    ], { encoding: 'utf8' });
    for (const method of ['skipIfReceiverHasNoMoodles', 'shouldSkip', 'trace', 'setTraceEnabled']) {
      assert.match(compiled, new RegExp(`public static [^\\n]*\\b${method}\\(`),
        `${method} must be public for the injected advice and test contract`);
    }
    for (const field of ['TRACE_ENABLED', 'MAX_TRACE_LINES', 'TRACE_LINES']) {
      assert.match(compiled, new RegExp(`public static [^\\n]*\\b${field};`),
        `${field} must remain public for injected access`);
    }

    const target = execFileSync(path.join(jdkBin, 'javap.exe'), [
      '-p', '-s', '-classpath', gameJar, 'zombie.characters.IsoGameCharacter',
    ], { encoding: 'utf8' });
    assert.match(target, /public void attackFromWindowsLunge\(zombie\.characters\.IsoZombie\);/);
    assert.match(target, /descriptor: \(Lzombie\/characters\/IsoZombie;\)V/);

    const javaJarFile = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
    assert.equal(javaJarFile, 'media/java/client/ChilaSedaAnimalBalanceFix_2_3_12.jar');
    const packagedJar = path.join(modRoot, '42', javaJarFile.replaceAll('/', path.sep));
    const archiveEntries = execFileSync(path.join(jdkBin, 'jar.exe'), ['tf', packagedJar], { encoding: 'utf8' });
    assert.match(archiveEntries, /chilaseda\/animalbalance\/ZombieLungeNullMoodlesGuard\.class/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
