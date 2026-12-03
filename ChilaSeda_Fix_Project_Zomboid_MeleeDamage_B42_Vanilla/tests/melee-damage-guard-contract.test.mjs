import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(
  modRoot,
  "Source/chilaseda/pzfix/meleedamage/ShoesWornItemReadGuard.java",
);
const contractPath = path.join(modRoot, "tests/ShoesWornItemReadGuardContract.java");
const source = fs.readFileSync(sourcePath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const jarLine = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const buddyJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
const packagedJar = path.join(modRoot, "42", jarLine ?? "");

test("invalid Shoes entries fall back to Vanilla no-shoes combat behavior", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  assert.ok(fs.existsSync(buddyJar), `ZombieBuddy Java archive not found: ${buddyJar}`);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "melee-damage-guard-"));
  try {
    const classpath = `${gameJar};${buddyJar}`;
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", classpath, "-d", tempDir, sourcePath, contractPath,
    ]);
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classpath};${tempDir}`,
      "chilaseda.pzfix.meleedamage.ShoesWornItemReadGuardContract",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /Shoes worn-item read guard contract passed/);

    const bytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", `${tempDir};${classpath}`, "-v",
      "chilaseda.pzfix.meleedamage.ShoesWornItemReadGuard",
    ], { encoding: "utf8" });
    assert.match(bytecode, /getWornItem/);
    assert.match(bytecode, /zombie\.characters\.IsoGameCharacter/);
    assert.match(bytecode, /Lme\/zed_0xff\/zombie_buddy\/Patch\$OnExit;/);
    assert.match(bytecode, /Lme\/zed_0xff\/zombie_buddy\/Patch\$Return;/);
    assert.match(bytecode, /Lme\/zed_0xff\/zombie_buddy\/Patch\$Argument;/);
    assert.match(bytecode, /fallback=vanilla-no-shoes/);

    assert.ok(fs.existsSync(packagedJar), `selected Java archive not found: ${packagedJar}`);
    const listing = execFileSync(path.join(jdkBin, "jar.exe"), [
      "tf", packagedJar,
    ], { encoding: "utf8" });
    assert.ok(listing.split(/\r?\n/).includes(
      "chilaseda/pzfix/meleedamage/ShoesWornItemReadGuard.class",
    ));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("the patch is bounded, documented, and ordered after ZombieBuddy", () => {
  assert.match(source, /location == ItemBodyLocation\.SHOES/);
  assert.match(source, /Clothing\.class\.isAssignableFrom\(itemClass\)/);
  assert.match(source, /return null;/);
  assert.match(source, /MAX_TRACE_LINES = 32/);
  assert.match(source, /TRACE_ENABLED = true/);
  assert.match(source, /public static void setTraceEnabled\(boolean enabled\)/);
  assert.match(source, /event=invalid-worn-item/);
  assert.match(modInfo, /^require=ZombieBuddy$/m);
  assert.match(modInfo, /^loadModAfter=ZombieBuddy$/m);
  assert.match(modInfo, /^versionMin=42\.22\.2$/m);
  assert.equal(jarLine, "media/java/client/ChilaSedaMeleeDamageGuard.jar");
  assert.match(fs.readFileSync(path.join(modRoot, "README.md"), "utf8"), /no-shoes fallback/i);
});
