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
  "Source/chilaseda/viewpointhalo/NullSpriteContextFetchGuard.java",
);
const source = fs.readFileSync(sourcePath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const jarRelativePath = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
assert.ok(jarRelativePath, "mod.info must select the active Java archive");
const modJar = resolveModArtifact(modRoot, path.join("42", jarRelativePath));
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const zombieBuddyJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
const jdkBin = resolveJdkBin(modRoot);

test("freshly placed sprite-less chargers still reach native context-menu fetch", () => {
  assert.match(source, /IsoCarBatteryCharger\.class\.isAssignableFrom\(objectClass\)/);
  assert.match(source, /Allowed sprite-less IsoCarBatteryCharger through context fetch/);
  const harness = String.raw`
import chilaseda.viewpointhalo.NullSpriteContextFetchGuard;
import zombie.iso.IsoObject;
import zombie.iso.objects.IsoCarBatteryCharger;

public final class NullSpriteContextFetchContract {
    public static void main(String[] args) {
        check(NullSpriteContextFetchGuard.shouldSkipObjectWithoutSpriteName(null, false), "null object");
        check(NullSpriteContextFetchGuard.shouldSkipObjectWithoutSpriteName(IsoObject.class, false), "ordinary sprite-less object");
        check(!NullSpriteContextFetchGuard.shouldSkipObjectWithoutSpriteName(IsoObject.class, true), "ordinary named-sprite object");
        check(!NullSpriteContextFetchGuard.shouldSkipObjectWithoutSpriteName(IsoCarBatteryCharger.class, false), "fresh charger without sprite");
        check(!NullSpriteContextFetchGuard.shouldSkipObjectWithoutSpriteName(IsoCarBatteryCharger.class, true), "charger with sprite");
        System.out.println("Null-sprite context-fetch contract passed");
    }

    private static void check(boolean condition, String description) {
        if (!condition) throw new AssertionError(description);
    }
}
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "null-sprite-context-fetch-"));
  try {
    assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);
    assert.ok(fs.existsSync(zombieBuddyJar), `ZombieBuddy API archive not found: ${zombieBuddyJar}`);
    const harnessPath = path.join(tempDir, "NullSpriteContextFetchContract.java");
    fs.writeFileSync(harnessPath, harness, "utf8");
    execFileSync(
      path.join(jdkBin, "javac.exe"),
      ["-classpath", `${gameJar};${zombieBuddyJar}`, "-d", tempDir, sourcePath, harnessPath],
    );
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${zombieBuddyJar};${tempDir}`, "NullSpriteContextFetchContract"],
      { encoding: "utf8" },
    );
    assert.match(output, /Null-sprite context-fetch contract passed/);

    assert.ok(fs.existsSync(modJar), `active Viewpoint patch archive not found: ${modJar}`);
    const apiDir = path.join(tempDir, "jar-api");
    fs.mkdirSync(apiDir);
    const classEntry = "chilaseda/viewpointhalo/NullSpriteContextFetchGuard.class";
    execFileSync(path.join(jdkBin, "jar.exe"), ["xf", modJar, classEntry], { cwd: apiDir });
    const apiClass = "chilaseda.viewpointhalo.NullSpriteContextFetchGuard";
    const api = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", apiDir, "-public", apiClass,
    ], { encoding: "utf8" });
    assert.match(api, /public static boolean skipObjectWithoutSpriteNameBridge\(zombie\.iso\.IsoObject\);/);
    const bytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", apiDir, "-p", "-c", apiClass,
    ], { encoding: "utf8" });
    assertInjectedBooleanCallbackDelegatesPublicly(
      bytecode,
      "skipObjectWithoutSpriteName",
      "skipObjectWithoutSpriteNameBridge",
    );

    const externalCallerPath = path.join(tempDir, "external", "contract", "BridgeCaller.java");
    fs.mkdirSync(path.dirname(externalCallerPath), { recursive: true });
    fs.writeFileSync(externalCallerPath, String.raw`
package contract;
import chilaseda.viewpointhalo.NullSpriteContextFetchGuard;
import zombie.iso.IsoObject;
public final class BridgeCaller {
    public static boolean call(IsoObject object) {
        return NullSpriteContextFetchGuard.skipObjectWithoutSpriteNameBridge(object);
    }
}
`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", `${gameJar};${modJar}`,
      "-d", tempDir,
      externalCallerPath,
    ]);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
