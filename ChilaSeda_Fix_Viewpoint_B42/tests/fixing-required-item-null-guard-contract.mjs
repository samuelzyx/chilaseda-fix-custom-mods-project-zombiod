import { resolveJdkBin, resolveModArtifact } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(modRoot, "Source/chilaseda/viewpointhalo/FixingRequiredItemNullGuard.java");
const source = fs.readFileSync(sourcePath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const javaJarRelativePath = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
assert.ok(javaJarRelativePath, "mod.info must select the active Java archive");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const buddyJar = path.join(gameRoot, "ZombieBuddy.jar");
const modJar = resolveModArtifact(modRoot, path.join("42", javaJarRelativePath));
const jdkBin = resolveJdkBin(modRoot);

test("null Fixing requirements become empty while valid repair entries remain intact", () => {
  assert.match(source, /className = "zombie\.scripting\.objects\.Fixing", methodName = "getRequiredItem"/);
  assert.match(source, /@Patch\.Return\(readOnly = false\) ArrayList<String> requiredItems/);
  assert.match(source, /fallback=empty-list/);
  assert.match(source, /MAX_TRACE_LINES = 16/);
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(javaJarRelativePath, /^media\/java\/client\/ChilaSedaViewpointHalo-\d+\.\d+\.\d+\.jar$/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);
  assert.ok(fs.existsSync(buddyJar), `ZombieBuddy archive not found: ${buddyJar}`);
  assert.ok(fs.existsSync(modJar), `Local Viewpoint patch archive not found: ${modJar}`);

  const entries = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", modJar], { encoding: "utf8" });
  assert.match(entries, /chilaseda\/viewpointhalo\/FixingRequiredItemNullGuard\.class/);
  const apiDir = fs.mkdtempSync(path.join(os.tmpdir(), "fixing-required-item-api-"));
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "fixing-required-item-contract-"));
  try {
    execFileSync(path.join(jdkBin, "jar.exe"), [
      "xf", modJar, "chilaseda/viewpointhalo/FixingRequiredItemNullGuard.class",
    ], { cwd: apiDir });
    const publicApi = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", apiDir, "-public", "chilaseda.viewpointhalo.FixingRequiredItemNullGuard",
    ], { encoding: "utf8" });
    assert.match(publicApi, /public static java\.util\.ArrayList<java\.lang\.String> safeRequiredItems/);

    const harnessPath = path.join(workDir, "FixingRequiredItemContract.java");
    fs.writeFileSync(harnessPath, String.raw`
import java.util.ArrayList;
import chilaseda.viewpointhalo.FixingRequiredItemNullGuard;
public final class FixingRequiredItemContract {
  public static void main(String[] args) {
    ArrayList<String> missing = FixingRequiredItemNullGuard.safeRequiredItems(null, "broken-fixing");
    if (missing == null || !missing.isEmpty() || missing.contains("Base.Pistol")) {
      throw new AssertionError("missing requirements must fail closed as an empty list");
    }
    ArrayList<String> valid = new ArrayList<>();
    valid.add("Base.Pistol");
    ArrayList<String> preserved = FixingRequiredItemNullGuard.safeRequiredItems(valid, "valid-fixing");
    if (preserved != valid || !preserved.contains("Base.Pistol")) {
      throw new AssertionError("valid required items must remain unchanged");
    }
    System.out.println("fixing required item contract passed 2/2");
  }
}
`, "utf8");
    const classPath = `${gameJar};${buddyJar}`;
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", classPath, "-d", workDir, sourcePath, harnessPath,
    ], { encoding: "utf8" });
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classPath};${workDir}`, "FixingRequiredItemContract",
    ], { encoding: "utf8" });
    assert.match(result, /passed 2\/2/);
  } finally {
    fs.rmSync(apiDir, { recursive: true, force: true });
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});
