import { resolveJdkBin, resolveModArtifact } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { assertInjectedBooleanCallbackDelegatesPublicly } from "./patch-injected-public-bridge-contract.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(
  modRoot,
  "Source/chilaseda/viewpointhalo/AnimalVisualDefinitionGuard.java",
);
const source = fs.readFileSync(sourcePath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const jarRelativePath = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
assert.ok(jarRelativePath, "mod.info must select the active Java archive");
const modJar = resolveModArtifact(modRoot, path.join("42", jarRelativePath));
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const buddyJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
const jdkBin = resolveJdkBin(modRoot);

test("AnimalVisual skips only model-script lookups with no B42 animal definition", () => {
  assert.match(source, /@Patch\(className = "zombie\.core\.skinnedmodel\.visual\.AnimalVisual", methodName = "getModelScript"/);
  assert.match(source, /@Patch\.OnEnter\(skipOn = true\)/);
  assert.match(source, /skipMissingDefinition\(@Patch\.This AnimalVisual visual\)/);
  assert.match(source, /shouldSkipModelScriptBridge\(visual\)/);
  assert.match(source, /AnimalDefinitions\.getDef\(animalType\)/);
  assert.match(source, /fallback=skip-model-script/);
  assert.match(source, /event=definition-found/);
  assert.match(source, /MAX_TRACE_LINES = 16/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);
  assert.ok(fs.existsSync(buddyJar), `ZombieBuddy archive not found: ${buddyJar}`);
  assert.ok(fs.existsSync(modJar), `selected mod archive not found: ${modJar}`);

  const entries = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", modJar], { encoding: "utf8" });
  const className = "chilaseda.viewpointhalo.AnimalVisualDefinitionGuard";
  assert.match(entries, /chilaseda\/viewpointhalo\/AnimalVisualDefinitionGuard\.class/);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "animal-visual-guard-contract-"));
  try {
    const stagedJar = path.join(workDir, "selected-mod.jar");
    fs.copyFileSync(modJar, stagedJar);
    execFileSync(path.join(jdkBin, "jar.exe"), [
      "xf", stagedJar, "chilaseda/viewpointhalo/AnimalVisualDefinitionGuard.class",
    ], { cwd: workDir });
    const bytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", workDir, "-p", "-c", className,
    ], { encoding: "utf8" });
    assertInjectedBooleanCallbackDelegatesPublicly(
      bytecode,
      "skipMissingDefinition",
      "shouldSkipModelScriptBridge",
    );
    const api = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", workDir, "-public", className,
    ], { encoding: "utf8" });
    assert.match(api, /public static boolean shouldSkipModelScriptBridge\(zombie\.core\.skinnedmodel\.visual\.AnimalVisual\)/);
    assert.match(api, /public static boolean shouldSkipDefinition\(zombie\.characters\.animals\.AnimalDefinitions\)/);

    const harness = path.join(workDir, "AnimalVisualDefinitionContract.java");
    fs.writeFileSync(harness, String.raw`
package zombie.core.skinnedmodel.visual;
import chilaseda.viewpointhalo.AnimalVisualDefinitionGuard;
import zombie.characters.animals.AnimalDefinitions;
public final class AnimalVisualDefinitionContract {
  public static void main(String[] args) {
    if (AnimalVisualDefinitionGuard.shouldSkipModelScriptBridge(null)) {
      throw new AssertionError("a null test receiver must not request a skip");
    }
    if (!AnimalVisualDefinitionGuard.shouldSkipDefinition(null)) {
      throw new AssertionError("missing AnimalDef must skip the unsafe vanilla method");
    }
    if (AnimalVisualDefinitionGuard.shouldSkipDefinition(new AnimalDefinitions())) {
      throw new AssertionError("present AnimalDef must preserve the vanilla method");
    }
    System.out.println("animal visual definition contract passed 3/3");
  }
}
`, "utf8");
    const classpath = `${gameJar};${buddyJar};${stagedJar}`;
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", classpath, "-d", workDir, harness,
    ], { encoding: "utf8" });
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classpath};${workDir}`,
      "zombie.core.skinnedmodel.visual.AnimalVisualDefinitionContract",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /passed 3\/3/);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});
