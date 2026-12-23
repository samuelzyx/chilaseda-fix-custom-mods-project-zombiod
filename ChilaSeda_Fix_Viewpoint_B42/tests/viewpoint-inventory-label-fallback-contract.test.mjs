import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzz_ChilaSeda_ViewpointInventoryLabelFallback.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");

test("Viewpoint's stale Equip fallback is shown as Equipar", () => {
  assert.ok(lua.includes('key == "CtlEquip"'));
  assert.ok(lua.includes('return "Equipar"'));
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-inventory-labels-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const prelude = [
      "local logs = {}",
      "print = function(value) table.insert(logs, tostring(value)) end",
      "ChilaSedaViewpointInventoryLabelTrace = true",
      'ViewpointInvData = { words = function(key, fallback) if key == "CtlEquip" then return fallback end return "translated:" .. key end }',
      "local function makeEvent()",
      "    local event = { callbacks = {} }",
      "    function event.Add(callback) table.insert(event.callbacks, callback) end",
      "    function event.Remove(callback) end",
      "    return event",
      "end",
      "Events = { OnGameStart = makeEvent(), OnTick = makeEvent() }",
    ].join("\n");
    const assertions = [
      "assert(ViewpointInvData.chilaSedaEquipLabelFallbackInstalled == true)",
      'assert(ViewpointInvData.words("CtlEquip", "Equip") == "Equipar", "English fallback must be replaced")',
      'assert(ViewpointInvData.words("CtlActions", "Actions") == "translated:CtlActions", "other labels must pass through")',
      'assert(table.concat(logs, "\\n"):find("event=fallback-fixed key=CtlEquip result=Equipar", 1, true), "enabled trace must confirm the fallback")',
      "ChilaSedaViewpointInventoryLabelTrace = false",
      'assert(ViewpointInvData.words("CtlEquip", "Equip") == "Equipar", "disabled trace must not disable the correction")',
    ].join("\n");
    const fixture = [prelude, lua, assertions].join("\n");
    const fixturePath = path.join(tempDir, "viewpoint-inventory-label-fixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const java = path.join(jdkBin, "java.exe");
    const classpath = gameJar + ";" + tempDir;
    const compiled = execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath, "--compile-only"],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(compiled, /Viewpoint Lua compiled/);
    const output = execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
