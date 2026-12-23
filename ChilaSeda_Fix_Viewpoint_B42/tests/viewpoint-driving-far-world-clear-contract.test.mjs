import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointDrivingFarWorldClear.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const viewpointJar = "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/java/client/Viewpoint.jar";
const jdkBin = resolveJdkBin(modRoot);

test("Viewpoint clears its far world every 208 traveled tiles only while the local vehicle engine runs", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  assert.match(lua, /local DISTANCE_THRESHOLD = 208/);
  assert.match(lua, /vehicle:isEngineRunning\(\)/);
  assert.match(lua, /Viewpoint\.Loot\.viewOn/);
  assert.match(lua, /class\.clear\(\)/);
  assert.match(lua, /class\.reach\(\)/);
  assert.doesNotMatch(lua, /getDeclaredField|getDeclaredMethod|setAccessible/,
    "the clear path must not reach private Java members by reflection");
  assert.match(lua, /distanceSinceClear = distanceSinceClear % DISTANCE_THRESHOLD/);
  assert.match(lua, /local TRACE_ENABLED = true/);
  assert.match(lua, /local MAX_TRACE_LINES = 8/);
  assert.match(lua, /event=far-world-clear result=fallback/);

  const prelude = String.raw`
local logs, tickCallbacks = {}, {}
local viewActive = false
local clearCount = 0
print = function(message) logs[#logs + 1] = tostring(message) end
Events = { OnTick = { Add = function(callback) tickCallbacks[#tickCallbacks + 1] = callback end } }
Viewpoint = { Loot = { viewOn = function() return viewActive end } }
local farWorld = { reachValue = 8 }
function farWorld.reach() return farWorld.reachValue end
function farWorld.clear() clearCount = clearCount + 1 end
luajava = { bindClass = function(name)
    assert(name == "viewpoint.far.FarWorld")
    return farWorld
end }
local vehicle = { engineRunning = false }
function vehicle:isEngineRunning() return self.engineRunning end
local player = { x = 0, y = 0, vehicle = vehicle }
function player:getVehicle() return self.vehicle end
function player:getX() return self.x end
function player:getY() return self.y end
getSpecificPlayer = function(playerNum)
    assert(playerNum == 0)
    return player
end
local function moveTo(x, y)
    player.x, player.y = x, y
    tickCallbacks[1]()
end
`;
  const checks = String.raw`
assert(#tickCallbacks == 1, "one state callback is installed")
local tick = tickCallbacks[1]
vehicle.engineRunning = true
moveTo(500, 0)
assert(clearCount == 0, "no clear happens while Viewpoint is off")

viewActive = true
vehicle.engineRunning = false
tick()
assert(clearCount == 0, "no clear happens while the engine is off")

vehicle.engineRunning = true
player.x, player.y = 0, 0
farWorld.reachValue = 0
tick()
moveTo(100, 0)
moveTo(207, 0)
assert(clearCount == 0, "distance below 208 tiles does not clear")
moveTo(208, 0)
assert(clearCount == 0, "the clear is skipped while far-world generation is set to vanilla")

farWorld.reachValue = 8
moveTo(415, 0)
assert(clearCount == 0, "distance below the next 208-tile interval does not clear")
moveTo(416, 0)
assert(clearCount == 1, "an active far world clears at the next 208-tile boundary")

vehicle.engineRunning = false
moveTo(1000, 0)
assert(clearCount == 1, "turning off the engine stops distance clears")
vehicle.engineRunning = true
tick()
moveTo(1208, 0)
assert(clearCount == 2, "the counter restarts from the new ignition")

viewActive = false
moveTo(1600, 0)
assert(clearCount == 2, "leaving Viewpoint stops clear behavior")
local clearTrace, stopTrace = false, false
for _, line in ipairs(logs) do
    if string.find(line, "event=far-world-clear result=cleared", 1, true) then clearTrace = true end
    if string.find(line, "event=drive-stop reason=engine-off", 1, true) then stopTrace = true end
end
assert(clearTrace, "successful clears have a bounded result trace")
assert(stopTrace, "engine shutdown is visible in the bounded trace")
`;

  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  assert.ok(fs.existsSync(viewpointJar), `Installed Viewpoint archive not found: ${viewpointJar}`);
  const publicApi = execFileSync(path.join(jdkBin, "javap.exe"), [
    "-classpath", viewpointJar, "-public", "viewpoint.far.FarWorld",
  ], { encoding: "utf8" });
  assert.match(publicApi, /public final class viewpoint\.far\.FarWorld/);
  assert.match(publicApi, /public static float reach\(\);/);
  assert.match(publicApi, /public static void clear\(\);/,
    "Kahlua binds only Viewpoint's public FarWorld.clear API");
  const characterApi = execFileSync(path.join(jdkBin, "javap.exe"), [
    "-classpath", gameJar, "-public", "zombie.characters.IsoGameCharacter",
  ], { encoding: "utf8" });
  const positionApi = execFileSync(path.join(jdkBin, "javap.exe"), [
    "-classpath", gameJar, "-public", "zombie.iso.IsoMovingObject",
  ], { encoding: "utf8" });
  const vehicleApi = execFileSync(path.join(jdkBin, "javap.exe"), [
    "-classpath", gameJar, "-public", "zombie.vehicles.BaseVehicle",
  ], { encoding: "utf8" });
  assert.match(characterApi, /public zombie\.vehicles\.BaseVehicle getVehicle\(\);/);
  assert.match(positionApi, /public float getX\(\);/);
  assert.match(positionApi, /public float getY\(\);/);
  assert.match(vehicleApi, /public boolean isEngineRunning\(\);/);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-driving-far-clear-"));
  try {
    const contractPath = path.join(tempDir, "viewpoint-driving-far-clear.lua");
    fs.writeFileSync(contractPath, prelude + lua + checks, "utf8");
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
