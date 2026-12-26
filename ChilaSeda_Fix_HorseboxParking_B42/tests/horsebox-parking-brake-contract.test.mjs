import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_HorseboxParkingBrake.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const configuredJdk = process.env.PZ_JDK_HOME;
const configuredJdkCandidates = configuredJdk ? [path.join(configuredJdk, "bin"), configuredJdk] : [];
const jdkCandidates = [...configuredJdkCandidates, "../.tools/jdk-25.0.5/bin", "../../.tools/jdk-25.0.5/bin",
  "../../../.tools/jdk-25.0.5/bin"].map((candidate) => path.resolve(modRoot, candidate));
const jdkBin = jdkCandidates.find((candidate) => fs.existsSync(path.join(candidate, "javap.exe")))
  ?? jdkCandidates[0];
const harness = path.resolve(modRoot, "../ChilaSeda_Fix_Viewpoint_B42/tests/ForageCalibrationKahluaContract.java");

function runLua(source) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "horsebox-parking-contract-"));
  try {
    const script = path.join(tempDir, "contract.lua");
    fs.writeFileSync(script, source, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const out = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", gameJar + ";" + tempDir,
      "ForageCalibrationKahluaContract", script], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(out, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("parks only an idle Horsebox and preserves ordinary towing", () => {
  assert.match(lua, /scriptName ~= "Base\.Trailer_Horsebox"/);
  assert.match(lua, /call\(vehicle, "setForceBrake"\)/);
  assert.match(lua, /tickCount % 4 ~= 0/);
  const javap = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", gameJar, "-p",
    "zombie.vehicles.BaseVehicle"], { encoding: "utf8" });
  assert.match(javap, /public void setForceBrake\(\)/);
  assert.match(javap, /public float getBrakingForce\(\)/);
  assert.match(javap, /public void setBrakingForce\(float\)/);
  assert.match(javap, /public zombie\.core\.physics\.CarController getController\(\)/);
  const controller = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", gameJar, "-p",
    "zombie.core.physics.CarController"], { encoding: "utf8" });
  assert.match(controller, /public void park\(\)/);
  const checks = [
    "local handlers, logs = {}, {}",
    "print = function(message) logs[#logs + 1] = tostring(message) end",
    "Events = { OnTick = { Add = function(fn) handlers[#handlers + 1] = fn end } }",
    lua,
    "assert(#handlers == 1, 'parking callback registered')",
    "local function vehicle(name, partner)",
    "  local controller = { parks = 0 }",
    "  function controller:park() self.parks = self.parks + 1 end",
    "  local v = { script = name, brakes = 0, partner = partner, brakingForce = 1, controller = controller }",
    "  function v:getScriptName() return self.script end",
    "  function v:getTowingPartner() return self.partner end",
    "  function v:getBrakingForce() return self.brakingForce end",
    "  function v:setBrakingForce(value) self.brakingForce = value end",
    "  function v:getController() return self.controller end",
    "  function v:setForceBrake() self.brakes = self.brakes + 1 end",
    "  return v",
    "end",
    "local function partner(running) return { running = running, isEngineRunning = function(self) return self.running end } end",
    "local loose = vehicle('Base.Trailer_Horsebox', nil)",
    "local stopped = vehicle('Base.Trailer_Horsebox', partner(false))",
    "local moving = vehicle('Base.Trailer_Horsebox', partner(true))",
    "local other = vehicle('Base.Trailer_Livestock', nil)",
    "local all = { loose, stopped, moving, other }",
    "local i = 0",
    "local iterator = { hasNext = function() return i < #all end, next = function() i = i + 1; return all[i] end }",
    "local set = { iterator = function() return iterator end }",
    "getCell = function() return { getVehicles = function() return set end } end",
    "for _ = 1, 3 do handlers[1]() end",
    "assert(loose.brakes == 0, 'scan is throttled to every fourth tick')",
    "assert(loose.brakingForce == 1, 'unparked force is unchanged before the first scan')",
    "handlers[1]()",
    "assert(loose.controller.parks == 1 and loose.brakes == 0 and loose.brakingForce == 25, 'unattached Horsebox uses direct controller parking brake')",
    "assert(stopped.brakes == 1 and stopped.brakingForce == 25, 'engine-off tow Horsebox gets a stronger parking brake')",
    "assert(stopped.controller.parks == 0, 'attached Horsebox does not park recursively through the towing partner')",
    "assert(moving.brakes == 0 and moving.brakingForce == 1, 'running tow vehicle keeps normal trailer physics')",
    "assert(moving.controller.parks == 0, 'running tow vehicle does not call controller park')",
    "assert(other.brakes == 0, 'other trailer scripts are untouched')",
    "stopped.partner.running = true",
    "local brakeAgain, runningReason = HorseboxParkingBrake.updateVehicle(stopped)",
    "assert(brakeAgain == false and runningReason == 'tow-engine-running' and stopped.brakes == 1 and stopped.brakingForce == 1, 'starting the tow vehicle restores the original brake force')",
    "stopped.partner.running = false",
    "local brakeAgain, stoppedReason = HorseboxParkingBrake.updateVehicle(stopped)",
    "assert(brakeAgain == true and stoppedReason == 'tow-engine-off' and stopped.brakes == 2 and stopped.brakingForce == 25, 'parking brake strength is restored when the tow engine stops')",
    "local inaccessibleController = setmetatable({}, { __index = function(_, key) if key == 'park' then error('attempted index: park of non-table: CarController') end end })",
    "local inaccessible = vehicle('Base.Trailer_Horsebox', nil)",
    "inaccessible.getController = function() return inaccessibleController end",
    "local protectedFallback, protectedReason = HorseboxParkingBrake.updateVehicle(inaccessible)",
    "assert(protectedFallback == true and protectedReason == 'unattached-force-brake-fallback' and inaccessible.brakes == 1 and inaccessible.brakingForce == 25, 'an unavailable Kahlua controller method falls back to the vehicle brake')",    "assert(logs[#logs]:find('result=applied reason=unattached-force-brake-fallback', 1, true), 'fallback result trace is emitted')",
    "local noController = vehicle('Base.Trailer_Horsebox', nil)",
    "noController.getController = function() return nil end",
    "local fallbackBrake, fallbackReason = HorseboxParkingBrake.updateVehicle(noController)",
    "assert(fallbackBrake == true and fallbackReason == 'unattached-force-brake-fallback' and noController.brakes == 1, 'missing controller falls back to vanilla force brake')",
    "local externallyChanged = vehicle('Base.Trailer_Horsebox', partner(false))",
    "HorseboxParkingBrake.updateVehicle(externallyChanged)",
    "externallyChanged.brakingForce = 12",
    "externallyChanged.partner.running = true",
    "HorseboxParkingBrake.updateVehicle(externallyChanged)",
    "assert(externallyChanged.brakingForce == 12, 'a newer external braking-force change is preserved')",
    "local failedEngine = vehicle('Base.Trailer_Horsebox', { isEngineRunning = function() error('unavailable') end })",
    "local apply, reason = HorseboxParkingBrake.updateVehicle(failedEngine)",
    "assert(apply == false and reason == 'partner-engine-unavailable' and failedEngine.brakes == 0 and failedEngine.brakingForce == 1, 'unknown tow state fails open without changing brake force')",
  ].join("\n");
  runLua(checks);
});
