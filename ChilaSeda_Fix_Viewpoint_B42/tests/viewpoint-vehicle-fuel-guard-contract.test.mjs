import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const script = path.join(modRoot, "42/media/lua/client/zzzzzzzzzzzzz_ChilaSeda_ViewpointVehicleFuelGuard.lua");
const lua = fs.readFileSync(script, "utf8");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("empty vehicle tanks hide siphon menus and block stale siphon actions", () => {
  assert.match(lua, /doSiphonFuelMenu/);
  assert.match(lua, /onTakeGasoline/);
  assert.match(lua, /MAX_TRACE_LINES = 8/);
  const fixture = String.raw`
function require(name) if name == "Viewpoint_Loot" then ViewpointLoot = {} end return true end
local menuCalls, actionCalls = 0, 0
ISVehiclePartMenu = {
  doSiphonFuelMenu = function() menuCalls = menuCalls + 1 return "menu" end,
  onTakeGasoline = function() actionCalls = actionCalls + 1 return "action" end,
}
local empty = { getContainerContentAmount = function() return 0 end }
local fueled = { getContainerContentAmount = function() return 2.5 end }
local unknown = {}
` + lua + String.raw`
assert(ISVehiclePartMenu.doSiphonFuelMenu({}, empty, {}) == nil, "empty tank must not create siphon option")
assert(menuCalls == 0, "empty tank must bypass vanilla menu construction")
assert(ISVehiclePartMenu.doSiphonFuelMenu({}, fueled, {}) == "menu" and menuCalls == 1,
  "fuel remains available for siphoning")
assert(ISVehiclePartMenu.onTakeGasoline({}, empty) == false and actionCalls == 0,
  "stale empty-tank action must not queue")
assert(ISVehiclePartMenu.onTakeGasoline({}, fueled) == "action" and actionCalls == 1,
  "fuel action must preserve vanilla route when fuel exists")
assert(ISVehiclePartMenu.doSiphonFuelMenu({}, unknown, {}) == "menu" and menuCalls == 2,
  "missing amount API must use vanilla fallback")
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-vehicle-fuel-"));
  try {
    const harness = path.join(modRoot, "tests/TraitHaloSemanticsKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "fuel.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "TraitHaloSemanticsKahluaContract", fixturePath,
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(result, /Trait Halo Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
