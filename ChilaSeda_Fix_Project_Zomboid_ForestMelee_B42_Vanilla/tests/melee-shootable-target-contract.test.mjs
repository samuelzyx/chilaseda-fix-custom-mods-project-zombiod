import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const contextPath = path.join(modRoot, "Source/chilaseda/viewpointfixes/MeleeTargetContext.java");
const patchPath = path.join(modRoot, "Source/chilaseda/viewpointfixes/MeleeShootableTargetPatch.java");
const contractPath = path.join(modRoot, "tests/MeleeShootableTargetContract.java");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const jarPath = path.join(modRoot, "42/media/java/client/ChilaSedaForestMeleeFix_1_0_3.jar");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const buddyJar = "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("only a living zombie selected for local melee bypasses temporary unshootable state", () => {
  assert.match(fs.readFileSync(contextPath, "utf8"), /isActiveMeleeTarget\(IsoMovingObject candidate\)/);
  assert.match(fs.readFileSync(patchPath, "utf8"), /@Patch\(className = "zombie\.characters\.IsoGameCharacter", methodName = "isShootable"/);
  assert.match(fs.readFileSync(patchPath, "utf8"), /candidate instanceof IsoZombie/);
  assert.match(fs.readFileSync(patchPath, "utf8"), /MeleeTargetContext\.isActiveMeleeTarget\(candidate\)/);
  assert.match(modInfo, /^modversion=1\.0\.3$/m);
  assert.match(modInfo, /^javaJarFile=media\/java\/client\/ChilaSedaForestMeleeFix_1_0_3\.jar$/m);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "forest-melee-shootable-"));
  try {
    const classpath = `${gameJar};${buddyJar}`;
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-source", "17", "-target", "17", "-classpath", classpath, "-d", tempDir,
      contextPath, patchPath, contractPath,
    ]);
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classpath};${tempDir}`,
      "chilaseda.viewpointfixes.MeleeShootableTargetContract",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /Forest melee shootable-target contract passed/);

    const bytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", `${tempDir};${classpath}`, "-p", "-v",
      "chilaseda.viewpointfixes.MeleeShootableTargetPatch",
    ], { encoding: "utf8" });
    assert.match(bytecode, /methodName="isShootable"/);
    assert.match(bytecode, /Patch\$Return/);

    const listing = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", jarPath], { encoding: "utf8" });
    assert.ok(listing.split(/\r?\n/).includes("chilaseda/viewpointfixes/MeleeShootableTargetPatch.class"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
