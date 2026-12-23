import { resolveJdkBin, resolveModArtifact } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointFridgeCompartmentPower.lua",
);
const patchPath = path.join(
  modRoot,
  "Source/chilaseda/viewpointhalo/FridgeCompartmentPowerPatch.java",
);
const contractPath = path.join(modRoot, "tests/FridgeCompartmentPowerContract.java");
const kahluaContractPath = path.join(modRoot, "tests/FridgeCompartmentKahluaContract.java");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const javaJarRelativePath = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
assert.ok(javaJarRelativePath, "mod.info must select the active Java archive");
const lua = fs.readFileSync(luaPath, "utf8");
const javaPatch = fs.readFileSync(patchPath, "utf8");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const buddyJar = "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
const packagedJar = resolveModArtifact(modRoot, path.join("42", javaJarRelativePath));
const jdkBin = resolveJdkBin(modRoot);

test("combined fridge appliances expose and persist independent compartment power", () => {
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(javaJarRelativePath, /^media\/java\/client\/ChilaSedaViewpointHalo-\d+\.\d+\.\d+\.jar$/);
  assert.match(javaPatch, /methodName = "isPowered"/);
  assert.match(javaPatch, /ChilaSeda_ViewpointFridgePower_fridge/);
  assert.match(javaPatch, /ChilaSeda_ViewpointFridgePower_freezer/);
  assert.match(javaPatch, /tracedStates\.add\(key\)/);
  assert.match(lua, /ContextMenu_PlugIn/);
  assert.match(lua, /IGUI_ContainerTitle_fridge/);
  assert.match(lua, /IGUI_ContainerTitle_freezer/);
  assert.match(lua, /transmitModData/);
  assert.match(lua, /event=sync result=fallback reason=transmitModData-unavailable/);
  assert.match(lua, /native-toggle result=blocked reason=dual-compartment/);

  const fixture = String.raw`
function require() return true end
local logs = {}
print = function(line) logs[#logs + 1] = tostring(line) end
local fillEvent = { callbacks = {} }
fillEvent.Add = function(fn) fillEvent.callbacks[#fillEvent.callbacks + 1] = fn end
Events = { OnFillWorldObjectContextMenu = fillEvent }
ISBaseTimedAction = {}
function ISBaseTimedAction:derive(name)
  local action = { Type = name }
  action.__index = action
  setmetatable(action, { __index = self })
  return action
end
function ISBaseTimedAction.new(class, character)
  return setmetatable({ character = character }, class)
end
function ISBaseTimedAction.stop() end
function ISBaseTimedAction.perform() end
local nativeToggleCalls = 0
ISWorldObjectContextMenu = {
  onPlugUnplug = function() nativeToggleCalls = nativeToggleCalls + 1 end,
}
local queued = {}
ISTimedActionQueue = { add = function(action) queued[#queued + 1] = action end }
luautils = { walkAdj = function() return true end }
local character = {
  isTimedActionInstant = function() return false end,
  faceThisObject = function() end,
  SetVariable = function() end,
}
getSpecificPlayer = function() return character end
getText = function(key)
  local values = {
    ContextMenu_Unplug = "Unplug",
    ContextMenu_PlugIn = "Plug in",
    IGUI_ContainerTitle_fridge = "Refrigerator",
    IGUI_ContainerTitle_freezer = "Freezer",
  }
  return values[key] or key
end
triggerEvent = function() end
`;
  const assertions = String.raw`
local function runContract()
local object = {
  data = {}, transmitted = 0,
  getContainerByType = function(_, kind) if kind == "fridge" or kind == "freezer" then return { type = kind } end end,
  getModData = function(self) return self.data end,
  isUnplugged = function() return false end,
  getObjectIndex = function() return 2 end,
  getSquare = function() return {} end,
  transmitModData = function(self) self.transmitted = self.transmitted + 1 end,
}
local vanillaOption = { name = "Unplug", onSelect = ISWorldObjectContextMenu.onPlugUnplug,
  param1 = object, notAvailable = false }
local context = {
  options = { vanillaOption },
  addOption = function(self, name, target, onSelect, param1, param2, param3)
    local option = { name = name, target = target, onSelect = onSelect,
      param1 = param1, param2 = param2, param3 = param3 }
    self.options[#self.options + 1] = option
    return option
  end,
}
local fill = Events.OnFillWorldObjectContextMenu.callbacks[1]
assert(type(fill) == "function", "menu hook must install")
fill(0, context, { object }, false)
assert(vanillaOption.notAvailable, "the global toggle must be disabled on dual-compartment appliances")
assert(#context.options == 3, "the two separate controls must be added")
assert(context.options[2].name == "Unplug: Refrigerator", "the fridge control should identify its compartment")
assert(context.options[3].name == "Unplug: Freezer", "the freezer control should identify its compartment")
assert(ISWorldObjectContextMenu.onPlugUnplug({ object }, object, 0) == false and nativeToggleCalls == 0,
  "calling the vanilla whole-appliance action must be blocked for combined appliances")

context.options[2].onSelect(context.options[2].target, context.options[2].param1,
  context.options[2].param2, context.options[2].param3)
assert(#queued == 1 and queued[1].containerType == "fridge", "fridge control queues only the fridge compartment")
assert(queued[1]:complete() == true, "fridge toggle should complete")
assert(object.data.ChilaSeda_ViewpointFridgePower_fridge == true,
  "fridge disconnect state should be stored independently")
assert(object.data.ChilaSeda_ViewpointFridgePower_freezer == nil,
  "fridge toggle must leave freezer state untouched")

local nextContext = { options = {}, addOption = context.addOption }
fill(0, nextContext, { object }, false)
assert(nextContext.options[1].name == "Plug in: Refrigerator", "fridge label should reflect its own disconnected state")
assert(nextContext.options[2].name == "Unplug: Freezer", "freezer label should remain connected independently")
nextContext.options[2].onSelect(nextContext.options[2].target, nextContext.options[2].param1,
  nextContext.options[2].param2, nextContext.options[2].param3)
assert(queued[2].containerType == "freezer" and queued[2]:complete(), "freezer control should toggle its own compartment")
assert(object.data.ChilaSeda_ViewpointFridgePower_freezer == true and object.transmitted == 2,
  "freezer state should sync without overwriting the fridge state")
local singleCompartment = {
  getContainerByType = function(_, kind) if kind == "fridge" then return {} end end,
}
ISWorldObjectContextMenu.onPlugUnplug({}, singleCompartment, 0)
assert(nativeToggleCalls == 1, "the vanilla toggle must remain available for single-compartment objects")
local nearbyContext = { options = {}, addOption = context.addOption }
ViewpointInteract = { target = { object = singleCompartment } }
fill(0, nearbyContext, { object }, false)
assert(#nearbyContext.options == 0,
  "a nearby dual appliance must not be offered when Viewpoint points at a different object")

ViewpointInteract = nil
local fallbackObject = {
  data = {},
  getContainerByType = object.getContainerByType,
  getModData = function(self) return self.data end,
  isUnplugged = function() return false end,
  getObjectIndex = function() return 2 end,
  getSquare = function() return {} end,
}
local fallbackContext = { options = {}, addOption = context.addOption }
fill(0, fallbackContext, { fallbackObject }, false)
fallbackContext.options[1].onSelect(fallbackContext.options[1].target,
  fallbackContext.options[1].param1, fallbackContext.options[1].param2,
  fallbackContext.options[1].param3)
assert(queued[3]:complete() == true and fallbackObject.data.ChilaSeda_ViewpointFridgePower_fridge == true,
  "a missing sync API should retain the local disconnected state")
local sawSyncFallback = false
for _, line in ipairs(logs) do
  if string.find(line, "event=sync result=fallback reason=transmitModData-unavailable", 1, true) then
    sawSyncFallback = true
  end
end
assert(sawSyncFallback, "missing ModData sync should be visible in the bounded fallback trace")
assert(#logs <= 24, "diagnostic lines must remain bounded")
end
local ok, err = pcall(runContract)
if not ok then
  ChilaFridgeContractPassed = false
  ChilaFridgeContractError = tostring(err)
  print("CONTRACT_FAIL=" .. tostring(err))
else
  ChilaFridgeContractPassed = true
  print("Fridge compartment menu Kahlua contract passed")
end
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-fridge-power-"));
  try {
    const fixturePath = path.join(tempDir, "fridge-power-contract.lua");
    fs.writeFileSync(fixturePath, fixture + lua + assertions, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir,
      kahluaContractPath]);
    const result = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`,
      "FridgeCompartmentKahluaContract", fixturePath], { cwd: gameRoot, encoding: "utf8" });
    assert.match(result, /Fridge compartment menu Kahlua contract passed/);

    const classpath = `${gameJar};${buddyJar}`;
    execFileSync(path.join(jdkBin, "javac.exe"), ["-source", "17", "-target", "17", "-classpath", classpath,
      "-d", tempDir, patchPath, contractPath]);
    const javaResult = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${classpath};${tempDir}`,
      "chilaseda.viewpointhalo.FridgeCompartmentPowerContract"], { cwd: gameRoot, encoding: "utf8" });
    assert.match(javaResult, /Fridge compartment power contract passed/);

    const bytecode = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", `${tempDir};${classpath}`,
      "-p", "-v", "chilaseda.viewpointhalo.FridgeCompartmentPowerPatch"], { encoding: "utf8" });
    assert.match(bytecode, /methodName="isPowered"/);
    assert.match(bytecode, /Patch\$Return/);
    const listing = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", packagedJar], { encoding: "utf8" });
    assert.ok(listing.split(/\r?\n/).includes(
      "chilaseda/viewpointhalo/FridgeCompartmentPowerPatch.class",
    ));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
