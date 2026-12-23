import { resolveJdkBin } from "./contract-paths.mjs";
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
const jdkBin = resolveJdkBin(modRoot);

test("no-fuel Halo translation exists once in each supported locale and mod version is current", () => {
  const locales = ["EN", "ES", "ES_MX"];
  const key = "UI_ChilaSeda_ViewpointHalo_VehicleNoFuel";
  for (const locale of locales) {
    const file = path.join(modRoot, `42/media/lua/shared/Translate/${locale}/UI.json`);
    const source = fs.readFileSync(file, "utf8");
    const parsed = JSON.parse(source);
    const keys = [...source.matchAll(/"((?:\\.|[^"\\])*)"\s*:/g)].map((match) => JSON.parse(`"${match[1]}"`));
    assert.equal(new Set(keys).size, keys.length, `${locale} UI.json must not contain duplicate keys`);
    assert.equal(typeof parsed[key], "string", `${locale} must translate the no-fuel Halo`);
    assert.ok(parsed[key].length > 0, `${locale} no-fuel translation must not be blank`);
  }
  const info = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(info, /^modversion=2\.0\.289$/m);
});

test("fuel guard blocks stale siphon actions and explains confirmed no-fuel starts", () => {
  assert.match(lua, /doSiphonFuelMenu/);
  assert.match(lua, /onTakeGasoline/);
  assert.match(lua, /MAX_TRACE_LINES = 8/);
  assert.match(lua, /MAX_START_TRACE_LINES = 8/);
  assert.match(lua, /ChilaSedaViewpointVehicleNoFuelHaloTraceEnabled/);
  assert.match(lua, /hasEnoughGasToRun/);
  assert.match(lua, /batteryCharge\(vehicle\).*charge >= 0\.1/s);
  assert.match(lua, /StartingFailed/);
  assert.match(lua, /VehicleNoFuel/);
  const fixture = String.raw`
function require(name) if name == "Viewpoint_Loot" then ViewpointLoot = {} end return true end
local menuCalls, actionCalls, notices = 0, 0, {}
local ticks = {}
Events = { OnTick = { Add = function(callback) ticks[#ticks + 1] = callback end } }
function getSpecificPlayer(num) if num == 0 then return localCharacter end end
function getText(key) return key == "UI_ChilaSeda_ViewpointHalo_VehicleNoFuel" and "The vehicle has no fuel." or key end
function getTimestampMs() return 100 end
ChilaSeda_ViewpointHaloNotifications = {
  showFixed = function(text, color, icon, duration, source)
    notices[#notices + 1] = { text = text, color = color, icon = icon, duration = duration, source = source }
    return true
  end,
}
ISVehiclePartMenu = {
  doSiphonFuelMenu = function() menuCalls = menuCalls + 1 return "menu" end,
  onTakeGasoline = function() actionCalls = actionCalls + 1 return "action" end,
}
ISStartVehicleEngine = {
  complete = function(action)
    action.character.vehicle.state = action.character.vehicle.nextState or "Starting"
    return true
  end,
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

local function makeVehicle(gas, charge)
  return {
    state = "Idle",
    getEngineState = function(self) return self.state end,
    hasEnoughGasToRun = function() return gas end,
    getBatteryCharge = function() return charge end,
  }
end
localCharacter = {
  vehicle = makeVehicle(false, 0.5),
  getVehicle = function(self) return self.vehicle end,
  getPlayerNum = function() return 0 end,
}
assert(ISStartVehicleEngine.complete({ character = localCharacter }) == true,
  "vanilla start action return must be preserved")
localCharacter.vehicle.state = "StartingFailed"
for _, callback in ipairs(ticks) do callback() end
assert(#notices == 1 and notices[1].source == "VehicleNoFuel",
  "failed start with no gas and adequate battery must show one Halo note")
assert(notices[1].icon == "media/ui/vehicles/vehicle_add_gas.png",
  "no-fuel notice must use an installed vanilla gas icon")

localCharacter.vehicle = makeVehicle(false, 0.05)
ISStartVehicleEngine.complete({ character = localCharacter })
localCharacter.vehicle.state = "StartingFailed"
for _, callback in ipairs(ticks) do callback() end
assert(#notices == 1, "low battery failure must not be mislabeled as no fuel")

localCharacter.vehicle = makeVehicle(true, 0.5)
ISStartVehicleEngine.complete({ character = localCharacter })
localCharacter.vehicle.state = "StartingFailed"
for _, callback in ipairs(ticks) do callback() end
assert(#notices == 1, "failure with fuel available must not show the no-fuel note")

localCharacter.vehicle = makeVehicle(false, 0.5)
localCharacter.vehicle.nextState = "Idle"
ISStartVehicleEngine.complete({ character = localCharacter })
for _, callback in ipairs(ticks) do callback() end
assert(#notices == 1, "rejected start before engine cranking must not show the no-fuel note")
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
