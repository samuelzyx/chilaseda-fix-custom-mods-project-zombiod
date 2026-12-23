import { resolveJdkBin, resolveModArtifact } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { assertInjectedCallbackDelegatesPublicly, assertPublicBridge } from "./patch-injected-public-bridge-contract.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(
  modRoot,
  "Source/chilaseda/viewpointhalo/VehicleKeyboardSteeringSensitivity.java",
);
const source = fs.readFileSync(sourcePath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const javaJarRelativePath = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
assert.ok(javaJarRelativePath, "mod.info must select the active Java archive");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const buddyJar = path.join(gameRoot, "ZombieBuddy.jar");
const modJar = resolveModArtifact(modRoot, path.join("42", javaJarRelativePath));
const jdkBin = resolveJdkBin(modRoot);

test("keyboard steering patch compiles against B42 and halves only keyboard steering", () => {
  assert.match(source, /methodName = "updateControls"/);
  assert.match(source, /@Patch\.OnExit/);
  const hookBody = source.match(/@Patch\.OnExit\s+public static void scaleKeyboardSteering\([^)]*\)\s*\{([\s\S]*?)\n    \}/)?.[1];
  assert.ok(hookBody, "injected callback body must be discoverable");
  assert.match(hookBody, /applyKeyboardSteering\(controller\);/);
  assert.doesNotMatch(hookBody, /lastTracedDirection|trace\(/,
    "injected bytecode must not access private helper state");
  assert.match(source, /isKeyboardControlled\(\)/);
  assert.match(source, /getJoypad\(\)/);
  assert.match(source, /TRACE_ENABLED = true/);
  assert.match(source, /MAX_TRACE_LINES = 16/);
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(javaJarRelativePath, /^media\/java\/client\/ChilaSedaViewpointHalo-\d+\.\d+\.\d+\.jar$/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);
  assert.ok(fs.existsSync(buddyJar), `ZombieBuddy archive not found: ${buddyJar}`);
  assert.ok(fs.existsSync(modJar), `Local Viewpoint patch archive not found: ${modJar}`);
  const archiveEntries = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", modJar], { encoding: "utf8" });
  assert.match(archiveEntries, /chilaseda\/viewpointhalo\/VehicleKeyboardSteeringSensitivity\.class/);
  const apiDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-keyboard-steering-api-"));
  try {
    execFileSync(path.join(jdkBin, "jar.exe"), [
      "xf", modJar, "chilaseda/viewpointhalo/VehicleKeyboardSteeringSensitivity.class",
    ], { cwd: apiDir, encoding: "utf8" });
    const apiClass = "chilaseda.viewpointhalo.VehicleKeyboardSteeringSensitivity";
    const publicApi = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", apiDir, "-public", apiClass,
    ], { encoding: "utf8" });
    assert.match(publicApi, /public static float scaleKeyboardInput\(float, boolean, int\);/);
    assertPublicBridge(publicApi, "applyKeyboardSteering", "zombie\\.core\\.physics\\.CarController");
    const bytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", apiDir, "-p", "-c", apiClass,
    ], { encoding: "utf8" });
    assertInjectedCallbackDelegatesPublicly(bytecode, "scaleKeyboardSteering", "applyKeyboardSteering");
  } finally {
    fs.rmSync(apiDir, { recursive: true, force: true });
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-keyboard-steering-"));
  try {
    const classPath = `${gameJar};${buddyJar}`;
    const contractPath = path.join(tempDir, "SteeringContract.java");
    fs.writeFileSync(contractPath, String.raw`
    package contract;
import chilaseda.viewpointhalo.VehicleKeyboardSteeringSensitivity;
public final class SteeringContract {
  public static void main(String[] args) {
    VehicleKeyboardSteeringSensitivity.applyKeyboardSteering(null);
    check(-1.0f, true, -1, -0.5f);
    check(1.0f, true, -1, 0.5f);
    check(0.0f, true, -1, 0.0f);
    check(1.0f, false, -1, 1.0f);
    check(-1.0f, true, 0, -1.0f);
    System.out.println("keyboard steering contract passed 5/5");
  }
  private static void check(float input, boolean keyboard, int joypad, float expected) {
    float actual = VehicleKeyboardSteeringSensitivity.scaleKeyboardInput(input, keyboard, joypad);
    if (Math.abs(actual - expected) > 0.00001f) {
      throw new AssertionError("input=" + input + " keyboard=" + keyboard
          + " joypad=" + joypad + " actual=" + actual + " expected=" + expected);
    }
  }
}
`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", classPath,
      "-d", tempDir,
      sourcePath,
      contractPath,
    ], { encoding: "utf8", stdio: "pipe" });
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classPath};${tempDir}`,
      "contract.SteeringContract",
    ], { encoding: "utf8", stdio: "pipe" });
    assert.match(result, /passed 5\/5/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
