import { resolveJdkBin, resolveModArtifact, resolveSiblingMod } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourceRoot = path.join(modRoot, "Source/chilaseda/viewpointhalo");
const pausePatch = fs.readFileSync(path.join(sourceRoot, "ViewpointPausedInventory.java"), "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const tabPatch = fs.readFileSync(path.join(sourceRoot, "ViewpointSettingsTabs.java"), "utf8");
const translationPatch = fs.readFileSync(path.join(sourceRoot, "ViewpointSettingsPageScope.java"), "utf8");
const gate = path.join(sourceRoot, "ViewpointInventoryPauseGate.java");
const layout = path.join(sourceRoot, "ViewpointSettingsTabLayout.java");
const harness = path.join(modRoot, "tests/ViewpointNativePauseAndTabsContract.java");
const jdkBin = resolveJdkBin(modRoot);
const viewpointRoot = process.env.PZ_VIEWPOINT_ROOT
  ?? "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint";
const viewpointJar = path.join(viewpointRoot, "42/media/java/client/Viewpoint.jar");
const carrierRoot = resolveSiblingMod(modRoot, "ChilaSeda_ViewpointJava_B42_23");
const carrierJar = path.join(carrierRoot, "42/media/java/client/Viewpoint.jar");
const carrierInfo = fs.readFileSync(path.join(carrierRoot, "42/mod.info"), "utf8");
const workshopInfo = fs.readFileSync(path.join(viewpointRoot, "common/mod.info"), "utf8");

test("local Viewpoint Java carrier mirrors the installed Workshop API", () => {
  const workshopBytes = fs.readFileSync(viewpointJar);
  const carrierBytes = fs.readFileSync(carrierJar);
  const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex").toUpperCase();
  assert.match(workshopInfo, /^modversion=0\.1\.7\.2$/m);
  assert.match(carrierInfo, /^modversion=0\.1\.7\.2-local$/m);
  assert.match(carrierInfo, /^loadModAfter=Viewpoint$/m);
  assert.equal(sha256(carrierBytes), sha256(workshopBytes),
    "the later-loading local carrier must not shadow Workshop classes with an older API");

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-carrier-api-"));
  try {
    const classPath = "viewpoint/InventoryLua.class";
    execFileSync(path.join(jdkBin, "jar.exe"), ["xf", carrierJar, classPath], { cwd: tempDir });
    const classFile = path.join(tempDir, classPath);
    const signature = execFileSync(path.join(jdkBin, "javap.exe"), ["-p", classFile], {
      encoding: "utf8",
    });
    assert.match(signature, /public static void catchUp\(zombie\.inventory\.ItemContainer\);/);
  } finally {
    assert.equal(path.dirname(tempDir), os.tmpdir(), "carrier class extraction stays in system temp");
    assert.ok(path.basename(tempDir).startsWith("viewpoint-carrier-api-"));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("paused inventory injected trace helper is public in the selected mod bytecode", () => {
  assert.match(pausePatch, /public static void trace\(String message\)/);
  const javaArchiveLine = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
  assert.ok(javaArchiveLine, "missing selected Java archive in mod.info");
  const archivePath = resolveModArtifact(modRoot, path.join("42", javaArchiveLine));
  assert.ok(fs.existsSync(archivePath), `missing selected Java archive: ${archivePath}`);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-paused-bytecode-"));
  try {
    const classPath = "chilaseda/viewpointhalo/ViewpointPausedInventory.class";
    execFileSync(path.join(jdkBin, "jar.exe"), ["xf", archivePath, classPath], { cwd: tempDir });
    const classFile = path.join(tempDir, classPath);
    const signature = execFileSync(path.join(jdkBin, "javap.exe"), ["-p", classFile], {
      encoding: "utf8",
    });
    assert.match(signature, /public static void trace\(java\.lang\.String\);/);
  } finally {
    assert.equal(path.dirname(tempDir), os.tmpdir(), "bytecode extraction stays in system temp");
    assert.ok(path.basename(tempDir).startsWith("viewpoint-paused-bytecode-"));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("paused key and sidebar routes share Viewpoint's native serves gate", () => {
  const inventoryLua = fs.readFileSync(path.join(
    viewpointRoot,
    "42/media/lua/client/Viewpoint_Inventory.lua",
  ), "utf8");
  assert.match(inventoryLua, /loot\.openScreen\(tab\)/);
  assert.match(pausePatch, /methodName = "serves"/);
  assert.match(pausePatch, /GameTime\.isGamePaused\(\)/);
  assert.match(pausePatch, /ViewpointInventoryPauseGate\.shouldServe/);

  const javap = path.join(jdkBin, "javap.exe");
  const inventoryScreen = execFileSync(javap, [
    "-p", "-c", "-classpath", viewpointJar, "viewpoint.interact.InventoryScreen",
  ], { encoding: "utf8" });
  const lootLua = execFileSync(javap, [
    "-p", "-c", "-classpath", viewpointJar, "viewpoint.LootLua",
  ], { encoding: "utf8" });
  assert.match(inventoryScreen, /private static boolean serves\(zombie\.characters\.IsoPlayer\)/);
  assert.match(inventoryScreen, /GameTime\.isGamePaused/);
  assert.match(inventoryScreen, /public static boolean ask\(java\.lang\.String\)/);
  assert.match(lootLua, /InventoryScreen\.ask/);
});

test("paused routing guards and width-based tab centering pass their Java contract", () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-paused-tabs-"));
  try {
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-encoding", "UTF-8", "-d", tempDir, gate, layout, harness,
    ]);
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-cp", tempDir, "chilaseda.viewpointhalo.ViewpointNativePauseAndTabsContract",
    ], { encoding: "utf8" });
    assert.match(result, /contract passed/);
  } finally {
    assert.equal(path.dirname(tempDir), os.tmpdir(), "contract cleanup stays in the system temp directory");
    assert.ok(path.basename(tempDir).startsWith("viewpoint-paused-tabs-"), "contract cleanup targets its own directory");
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("Viewpoint tabs are localized before measuring and centering", () => {
  assert.match(tabPatch, /ViewpointSettingsPageScope\.translate\(labels\[i\]\)/);
  assert.match(tabPatch, /centerVisibleTabs\(labels\)/);
  assert.match(tabPatch, /18f \* scale/);
  assert.match(tabPatch, /ImGui\.setCursorScreenPos\(centeredX, y\)/);
  assert.match(tabPatch, /MAX_TRACE_LINES = 24/);
  assert.match(translationPatch, /MAX_TRANSLATION_TRACE_LINES = 48/);
  assert.match(translationPatch, /ChilaSeda_ViewpointSettingsTranslation/);
  assert.match(translationPatch, /TRACE_ENABLED = false/);
});
