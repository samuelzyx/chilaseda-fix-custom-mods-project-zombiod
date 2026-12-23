import { resolveJdkBin, resolveModArtifact } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(modRoot, "Source/chilaseda/viewpointhalo/ViewpointRightClickCombatInputFix.java");
const contractPath = path.join(modRoot, "tests/ViewpointRightClickCombatInputContract.java");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const zombieBuddyJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/ZombieBuddy.jar";
const viewpointRoot = "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint";
const viewpointJar = path.join(viewpointRoot, "42/media/java/client/Viewpoint.jar");
const jdkBin = resolveJdkBin(modRoot);
const classpath = [gameJar, zombieBuddyJar, viewpointJar].join(";");

test("right-click combat fallback respects Viewpoint cursor capture and preserves its native input contract", () => {
  for (const dependency of [gameJar, zombieBuddyJar, viewpointJar]) {
    assert.ok(fs.existsSync(dependency), `required runtime archive not found: ${dependency}`);
  }
  assert.match(fs.readFileSync(path.join(viewpointRoot, "common/mod.info"), "utf8"), /^modversion=0\.1\.7\.2$/m);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-right-click-"));
  try {
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", classpath,
      "-d", tempDir,
      sourcePath,
      contractPath,
    ]);
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classpath};${tempDir}`,
      "chilaseda.viewpointhalo.ViewpointRightClickCombatInputContract",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /Viewpoint right-click combat contracts passed: 10/);

    const javap = path.join(jdkBin, "javap.exe");
    const patchBytecode = execFileSync(javap, [
      "-classpath", `${classpath};${tempDir}`,
      "-c", "-p", "-v", "chilaseda.viewpointhalo.ViewpointRightClickCombatInputFix",
    ], { encoding: "utf8" });
    assert.match(patchBytecode, /public static synchronized boolean preserveHeldRightClick\(boolean\)/);
    assert.match(patchBytecode, /invokestatic .*preserveHeldRightClick:\(Z\)Z/);
    assert.match(patchBytecode, /className="viewpoint\.input\.MouseButtons"/);
    assert.match(patchBytecode, /methodName="rightHeld"/);
    assert.match(patchBytecode, /getstatic .*viewpoint\/input\/Look\.captured:Z/);

    const viewpointInputBytecode = execFileSync(javap, [
      "-classpath", viewpointJar,
      "-c", "-p", "viewpoint.input.MouseButtons",
    ], { encoding: "utf8" });
    assert.match(viewpointInputBytecode,
      /public static boolean rightHeld\(boolean\);[\s\S]*?getstatic .*Look\.captured:Z[\s\S]*?ifne[\s\S]*?ireturn/);

    const mouseBytecode = execFileSync(javap, [
      "-classpath", gameJar,
      "-c", "-p", "zombie.input.Mouse",
    ], { encoding: "utf8" });
    assert.match(mouseBytecode, /isButtonDownUICheck\(int\)[\s\S]*?isRightDelay\(\)/);

    const jarLine = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
    assert.match(jarLine ?? "", /^media\/java\/client\/ChilaSedaViewpointHalo-\d+\.\d+\.\d+\.jar$/);
    const selectedJar = resolveModArtifact(modRoot, path.join("42", jarLine));
    assert.ok(fs.existsSync(selectedJar), `selected Viewpoint archive not found: ${selectedJar}`);
    const entries = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", selectedJar], { encoding: "utf8" });
    assert.ok(entries.split(/\r?\n/).includes(
      "chilaseda/viewpointhalo/ViewpointRightClickCombatInputFix.class",
    ));
    const packedClass = "chilaseda/viewpointhalo/ViewpointRightClickCombatInputFix.class";
    const packedDir = path.join(tempDir, "packed-class");
    fs.mkdirSync(packedDir);
    execFileSync(path.join(jdkBin, "jar.exe"), ["xf", selectedJar, packedClass], { cwd: packedDir });
    const packedBytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", packedDir,
      "-c", "-p", "-v", "chilaseda.viewpointhalo.ViewpointRightClickCombatInputFix",
    ], { encoding: "utf8" });
    assert.match(packedBytecode, /public static synchronized boolean preserveHeldRightClick\(boolean\)/);
    assert.match(packedBytecode, /className="viewpoint\.input\.MouseButtons"/);
    assert.match(packedBytecode, /methodName="rightHeld"/);
    const packagedResult = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classpath};${selectedJar};${tempDir}`,
      "chilaseda.viewpointhalo.ViewpointRightClickCombatInputContract",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(packagedResult, /Viewpoint right-click combat contracts passed: 10/);
  } finally {
    const tempRoot = `${path.resolve(os.tmpdir())}${path.sep}`;
    assert.ok(path.resolve(tempDir).startsWith(tempRoot), "contract cleanup must remain under the OS temp directory");
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
