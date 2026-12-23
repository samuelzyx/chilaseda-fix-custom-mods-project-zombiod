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
  "42/media/lua/client/zzzzzzzzzzzzzzzzzzzz_ChilaSeda_VehicleDashboardRecovery.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("driver-seat dashboard recovery waits for UI, then binds once and respects passenger state", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  const prelude = String.raw`
local logs, tickCallbacks = {}, {}
print = function(message) logs[#logs + 1] = tostring(message) end
Events = { OnTick = { Add = function(callback) tickCallbacks[#tickCallbacks + 1] = callback end } }
ISUIHandler = { allUIVisible = false }
local dashboard = { vehicle = nil, visible = false, setCalls = 0 }
function dashboard:setVehicle(vehicle)
    self.vehicle = vehicle
    self.visible = true
    self.setCalls = self.setCalls + 1
end
function dashboard:getIsVisible() return self.visible end
function getPlayerVehicleDashboard(playerNum)
    assert(playerNum == 0, "local player dashboard is requested")
    return dashboard
end
local vehicle = { scriptName = "VanSpiffo", driver = true }
function vehicle:getScriptName() return self.scriptName end
function vehicle:isDriver(player) return self.driver end
local player = {}
function player:getPlayerNum() return 0 end
function player:getVehicle() return vehicle end
getSpecificPlayer = function(playerNum) assert(playerNum == 0); return player end
ISVehicleDashboard = {
    setVehicle = dashboard.setVehicle,
    onEnterVehicle = function() end,
}
`;
  const checks = String.raw`
assert(#tickCallbacks == 1, "one bounded tick observer is installed")
local tick = tickCallbacks[1]
tick()
assert(dashboard.setCalls == 0 and dashboard.vehicle == nil,
    "the recovery does not show the dashboard while the global UI is hidden")
ISUIHandler.allUIVisible = true
tick()
assert(dashboard.setCalls == 1 and dashboard.vehicle == vehicle and dashboard.visible,
    "a local driver gets a visible dashboard when vanilla left it unbound")
tick()
assert(dashboard.setCalls == 1, "a ready dashboard is not rebound each tick")

local passengerVehicle = { scriptName = "VanSpiffoPassenger", driver = false }
function passengerVehicle:getScriptName() return self.scriptName end
function passengerVehicle:isDriver() return self.driver end
player.getVehicle = function() return passengerVehicle end
tick()
assert(dashboard.setCalls == 1,
    "passengers do not trigger the driver dashboard recovery")
assert(logs[1]:find("hook-waiting", 1, true) and logs[2]:find("hook-ready", 1, true),
    "startup and hook installation are traceable")
assert(logs[3]:find("driver-seated", 1, true)
    and logs[4]:find("recovery-waiting", 1, true)
    and logs[5]:find("rebind-attempt", 1, true)
    and logs[6]:find("rebind-result", 1, true)
    and logs[7]:find("dashboard-ready", 1, true),
    "the result and hidden-UI fallback are traceable")
`;

  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vehicle-dashboard-recovery-"));
  try {
    const contractPath = path.join(tempDir, "vehicle-dashboard-recovery.lua");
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
