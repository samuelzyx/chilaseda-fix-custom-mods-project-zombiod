import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/shared/ChilaSeda_VanillaWeightFix.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("saved-weight pass waits for accessible inventory and loot containers", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const lua = fs.readFileSync(luaPath, "utf8");
  const onPlayerUpdate = lua.slice(lua.indexOf("local function onPlayerUpdate"), lua.indexOf("local function onSleepingTick"));
  assert.match(lua, /local nestedChanged, nestedScanned = rebalanceContainer\(nested, visited, keyStats\)/);
  assert.match(lua, /local containerChanged, containerScanned = rebalanceContainer\(containers:get\(i\), visited, keyStats\)/);
  assert.match(onPlayerUpdate, /local ok, changed, scanned, keyStats = pcall\(rebalanceAccessiblePlayer/);
  assert.match(onPlayerUpdate, /result=waiting accessible_items=0/);
  assert.match(onPlayerUpdate, /retry_ticks=/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "weight-rebalance-syntax-"));
  try {
    const harness = path.join(modRoot, "..", "ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", luaPath, "--compile-only"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Kahlua syntax compile passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("keeps key targets aligned with ZeroWeightKeys and Weight Monitor", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  const targetStart = lua.indexOf("local TARGET_WEIGHTS = {");
  const targetEnd = lua.indexOf("local FULL_TYPE_TARGETS = {");
  assert.ok(targetStart >= 0 && targetEnd > targetStart, "weight target table bounds found");
  const targetTable = lua.slice(targetStart, targetEnd);
  assert.match(targetTable, /Key1\s*=\s*0\.0\b/);
  assert.match(targetTable, /CarKey\s*=\s*0\.0\b/);
  assert.match(lua, /key_instances=\"\s*\.\.\s*keyRebalanceSummary\(keyStats\)/);

  const monitorPath = path.resolve(
    modRoot,
    "../ChilaSeda_AuditSuite_B42/42/media/lua/client/ChilaSeda_WeightMonitor.lua",
  );
  const monitor = fs.readFileSync(monitorPath, "utf8");
  assert.match(monitor, /Key1\s*=\s*0\.0,\s*CarKey\s*=\s*0\.0/);
});

test("keeps tallow and hand-axe targets aligned with the Weight Monitor", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  const vanillaStart = lua.indexOf("local TARGET_WEIGHTS = {");
  const fullTypeStart = lua.indexOf("local FULL_TYPE_TARGETS = {");
  assert.ok(vanillaStart >= 0 && fullTypeStart > vanillaStart);
  const vanillaTargets = lua.slice(vanillaStart, fullTypeStart);
  const fullTypeTargets = lua.slice(fullTypeStart, lua.indexOf("local function targetFor", fullTypeStart));
  for (const item of ["HandAxe", "HandAxeForged", "HandAxe_Old"]) {
    assert.match(vanillaTargets, new RegExp(`${item}\\s*=\\s*0\\.75\\b`));
  }
  assert.match(fullTypeTargets, /\["Base\.Tallow"\]\s*=\s*0\.20\b/);
  assert.match(lua, /ChilaSedaDynamicFatWeight\s*==\s*true/);

  const monitorPath = path.resolve(
    modRoot,
    "../ChilaSeda_AuditSuite_B42/42/media/lua/client/ChilaSeda_WeightMonitor.lua",
  );
  const monitor = fs.readFileSync(monitorPath, "utf8");
  const monitorVanillaStart = monitor.indexOf("local vanillaTargets = {");
  const monitorFullStart = monitor.indexOf("local fullTypeTargets = {");
  const monitorTargetStart = monitor.indexOf("local function targetFor", monitorFullStart);
  assert.ok(monitorVanillaStart >= 0 && monitorFullStart > monitorVanillaStart && monitorTargetStart > monitorFullStart);
  const monitorVanilla = monitor.slice(monitorVanillaStart, monitorFullStart);
  const monitorFull = monitor.slice(monitorFullStart, monitorTargetStart);
  for (const item of ["HandAxe", "HandAxeForged", "HandAxe_Old"]) {
    assert.match(monitorVanilla, new RegExp(`${item}\\s*=\\s*0\\.75\\b`));
  }
  assert.match(monitorFull, /\["Base\.Tallow"\]\s*=\s*0\.20\b/);
  assert.match(monitor, /ChilaSedaDynamicFatWeight\s*==\s*true/);

  const manifest = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(manifest, /modversion=2\.1\.11\b/);
  assert.match(manifest, /loadModAfter=[^\r\n]*LongTermPreservationExtended/);
  const manual = fs.readFileSync(path.resolve(modRoot, "../docs/Manual_Pesos_B42_y_Monitor.md"), "utf8");
  for (const id of ["Base.Tallow", "Base.HandAxe", "Base.HandAxeForged", "Base.HandAxe_Old"]) {
    assert.ok(manual.includes(`\`${id}\``), `manual includes ${id}`);
  }
});

test("keeps a realistic PetrolCan tare separate from fluid weight in the game and monitor", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  const monitorPath = path.resolve(
    modRoot,
    "../ChilaSeda_AuditSuite_B42/42/media/lua/client/ChilaSeda_WeightMonitor.lua",
  );
  const monitor = fs.readFileSync(monitorPath, "utf8");
  for (const source of [lua, monitor]) {
    const start = source.indexOf('if fullType == "Base.PetrolCan" and item then');
    assert.ok(start >= 0, "PetrolCan dynamic target branch exists");
    const end = source.indexOf("\n    end", start);
    assert.ok(end > start, "PetrolCan target branch is bounded");
    const branch = source.slice(start, end);
    assert.match(branch, /return 0\.80\b/);
    assert.doesNotMatch(branch, /getFluidContainer|getAmount|0\.75/);
  }
  assert.match(lua, /PetrolCan\s*=\s*0\.80\b/);
  assert.match(monitor, /PetrolCan\s*=\s*0\.80\b/);
  assert.match(lua, /getContentsWeight already adds fluid liters/);
  assert.match(monitor, /game adds FluidContainer liters in getContentsWeight/);
  assert.match(fs.readFileSync(path.resolve(modRoot, "../docs/Manual_Pesos_B42_y_Monitor.md"), "utf8"), /`Base\.PetrolCan`[^\n]*0\.80 kg/);
  assert.match(lua, /\[ChilaSeda_PetrolCanWeight\] result=/);
  assert.match(lua, /PETROL_CAN_WEIGHT_TRACE_ENABLED\s*=\s*true/);
});

test("gives every vanilla T-shirt an explicit physical target and monitor meta", () => {
  const clothingPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/scripts/generated/items/clothing.txt";
  assert.ok(fs.existsSync(clothingPath), `B42.23 clothing scripts not found: ${clothingPath}`);
  const clothing = fs.readFileSync(clothingPath, "utf8");
  const ids = [...clothing.matchAll(/^\s*item\s+(Tshirt_[A-Za-z0-9_]+)\s*$/gm)]
    .map((match) => `Base.${match[1]}`);
  assert.ok(ids.length > 0, "vanilla T-shirt definitions found");

  const fix = fs.readFileSync(luaPath, "utf8");
  assert.match(fix, /VANILLA_TSHIRT_TRACE_ENABLED\s*=\s*true/);
  assert.match(fix, /event=tshirt-definitions result=/);
  assert.match(fix, /logVanillaTshirtTrace\("fallback"/);
  assert.match(fix, /logVanillaTshirtTrace\("applied", tshirtCounts\)/);
  const monitorPath = path.resolve(modRoot, "../ChilaSeda_AuditSuite_B42/42/media/lua/client/ChilaSeda_WeightMonitor.lua");
  const monitor = fs.readFileSync(monitorPath, "utf8");
  const manual = fs.readFileSync(path.resolve(modRoot, "../docs/Manual_Pesos_B42_y_Monitor.md"), "utf8");
  for (const id of ids) {
    const target = id.includes("LongSleeve") ? 0.20 : id === "Base.Tshirt_Tuxedo" ? 0.25 : id.includes("Polo") ? 0.20 : 0.15;
    for (const source of [fix, monitor]) {
      assert.match(source, /string\.match\(fullType, "\^Base%\.Tshirt_"\)/, `${id} covered by T-shirt target rule`);
      assert.ok(source.includes(`return ${target.toFixed(2)}`), `${id} target ${target} exists`);
    }
    assert.ok(manual.includes(`\`${id}\``), `manual has a technical-ID row for ${id}`);
  }
});

test("targets both vanilla cotton tank tops at 0.15 kg in fix and monitor", () => {
  const fix = fs.readFileSync(luaPath, "utf8");
  const monitorPath = path.resolve(modRoot, "../ChilaSeda_AuditSuite_B42/42/media/lua/client/ChilaSeda_WeightMonitor.lua");
  const monitor = fs.readFileSync(monitorPath, "utf8");
  const manual = fs.readFileSync(path.resolve(modRoot, "../docs/Manual_Pesos_B42_y_Monitor.md"), "utf8");
  const tankBranch = /if fullType == "Base\.Vest_DefaultTEXTURE" or fullType == "Base\.Vest_DefaultTEXTURE_TINT" then\s+return 0\.15\s+end/;
  assert.match(fix, tankBranch);
  assert.match(monitor, tankBranch);
  assert.match(fix, /tank_top=/);
  for (const id of ["Base.Vest_DefaultTEXTURE", "Base.Vest_DefaultTEXTURE_TINT"]) {
    assert.ok(manual.includes(`\`${id}\``), `manual has a technical-ID row for ${id}`);
  }
});

test("Weight Monitor Lua syntax compiles with the game's Kahlua parser", () => {
  const monitorPath = path.resolve(
    modRoot,
    "../ChilaSeda_AuditSuite_B42/42/media/lua/client/ChilaSeda_WeightMonitor.lua",
  );
  assert.ok(fs.existsSync(monitorPath), `Weight Monitor Lua not found: ${monitorPath}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "weight-monitor-kahlua-"));
  try {
    const harness = path.join(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", monitorPath, "--compile-only"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Kahlua syntax compile passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
