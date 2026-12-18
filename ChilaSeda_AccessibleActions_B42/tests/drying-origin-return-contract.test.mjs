import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(
  modRoot,
  "42/media/lua/client/zzzzz_ChilaSeda_ResumeInventoryWork_B42.lua",
);
const vanillaDryPath =
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/shared/TimedActions/ISDryMyself.lua";
const vanillaMenuPath =
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/ISUI/ISInventoryPaneContextMenu.lua";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("drying returns a reusable towel to its captured source container after completion", () => {
  assert.ok(fs.existsSync(vanillaDryPath), `Vanilla ISDryMyself not found: ${vanillaDryPath}`);
  assert.ok(fs.existsSync(vanillaMenuPath), `Vanilla inventory menu not found: ${vanillaMenuPath}`);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const source = fs.readFileSync(sourcePath, "utf8");
  const vanillaDry = fs.readFileSync(vanillaDryPath, "utf8");
  const vanillaMenu = fs.readFileSync(vanillaMenuPath, "utf8");
  assert.match(vanillaDry, /function ISDryMyself:perform\(\)/);
  assert.match(vanillaDry, /function ISDryMyself:stop\(\)/);
  assert.match(vanillaDry, /get\(CharacterStat\.WETNESS\) > 0/);
  assert.match(vanillaMenu, /ISInventoryPaneContextMenu\.dryMyself = function\(item, player\)/);
  assert.match(vanillaMenu, /ISInventoryPaneContextMenu\.transferIfNeeded\(playerObj, item\)/);
  assert.match(source, /event=return result=returned/);
  assert.match(source, /event=stop result=return-attempt reason=fully-dry/);
  assert.match(source, /MAX_DRYING_TRACE_LINES = 24/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "drying-origin-return-"));
  try {
    const fixture = String.raw`
local logs = {}
local dryingTraceCount = 0
print = function(message)
    logs[#logs + 1] = tostring(message)
    if tostring(message):find("[ChilaSeda_InventoryWorkResume] drying", 1, true) then
        dryingTraceCount = dryingTraceCount + 1
    end
end
require = function() end
Keyboard = { KEY_ESCAPE = 27 }
local function event()
    return { Add = function() end }
end
Events = { OnTick = event(), OnKeyStartPressed = event() }
CharacterStat = { WETNESS = "wetness" }
local mainInventory = { name = "player-inventory" }
local sourceContainer = { name = "nearby-bag" }
local currentWetness = 5
local function makeItem(container)
    local item = { container = container, uses = 10 }
    function item:getContainer() return self.container end
    function item:getCurrentUsesFloat() return self.uses end
    function item:getFullType() return "Base.BathTowel" end
    return item
end
local stats = {
    get = function(_, stat)
        assert(stat == CharacterStat.WETNESS, "dry completion checks the vanilla wetness stat")
        return currentWetness
    end,
}
local player = {
    getInventory = function() return mainInventory end,
    getStats = function() return stats end,
}
getSpecificPlayer = function(index) assert(index == 0); return player end
ISInventoryPaneContextMenu = {
    transferIfNeeded = function(_, item) item.container = mainInventory end,
    dryMyself = function(item, index)
        local playerObj = getSpecificPlayer(index)
        ISInventoryPaneContextMenu.transferIfNeeded(playerObj, item)
        local action = ISDryMyself:new(playerObj, item)
        actionQueued = action
        return "menu-result", 9
    end,
}
ISDryMyself = {
    new = function(_, character, item)
        return setmetatable({ character = character, item = item }, { __index = ISDryMyself })
    end,
    perform = function(action)
        action.basePerformCalls = (action.basePerformCalls or 0) + 1
        return "perform-result", 17
    end,
    stop = function(action)
        action.baseStopCalls = (action.baseStopCalls or 0) + 1
        return "stop-result", 23
    end,
}
ISHandcraftAction = { new = function() return {} end }
ISTimedActionQueue = {
    add = function(action) return action end,
    resetQueue = function() return "reset-result" end,
}
ISInventoryTransferAction = {
    new = function(_, character, item, source, destination)
        assert(character == player and source == mainInventory and destination == sourceContainer,
            "transfer uses the captured source and current player inventory")
        return {
            isValid = function() return true end,
            transferItem = function(_, movedItem)
                movedItem.container = destination
                return "transfer-result"
            end,
        }
    end,
}
`;
    const checks = String.raw`
local towel = makeItem(sourceContainer)
local menuResult, menuExtra = ISInventoryPaneContextMenu.dryMyself(towel, 0)
assert(menuResult == "menu-result" and menuExtra == 9, "menu return values are preserved")
assert(actionQueued.chilaSedaDryingOrigin == sourceContainer,
    "action remembers the container from before vanilla transfers the towel")
assert(towel:getContainer() == mainInventory, "vanilla transfers the towel to the player inventory")
local actionResult, actionExtra = actionQueued:perform()
assert(actionResult == "perform-result" and actionExtra == 17,
    "vanilla perform return values are preserved")
assert(actionQueued.basePerformCalls == 1, "vanilla perform executes once")
assert(towel:getContainer() == sourceContainer, "completed drying returns a reusable towel")
assert(logs[#logs]:find("event=return result=returned", 1, true), "success trace confirms returned item")

local driedEarly = makeItem(sourceContainer)
ISInventoryPaneContextMenu.dryMyself(driedEarly, 0)
local dryStopAction = actionQueued
currentWetness = 0
local stopResult, stopExtra = dryStopAction:stop()
assert(stopResult == "stop-result" and stopExtra == 23, "vanilla stop return values are preserved")
assert(dryStopAction.baseStopCalls == 1, "vanilla stop executes exactly once")
assert(driedEarly:getContainer() == sourceContainer,
    "a reusable towel returns when vanilla stops the action because wetness reached zero")

local interruptedWet = makeItem(sourceContainer)
ISInventoryPaneContextMenu.dryMyself(interruptedWet, 0)
currentWetness = 1
local wetStopAction = actionQueued
wetStopAction:stop()
assert(interruptedWet:getContainer() == mainInventory,
    "an interrupted action does not return the towel while the character is still wet")

local exhaustedAtDry = makeItem(sourceContainer)
exhaustedAtDry.uses = 0
ISInventoryPaneContextMenu.dryMyself(exhaustedAtDry, 0)
currentWetness = 0
local depletedStopAction = actionQueued
depletedStopAction:stop()
assert(exhaustedAtDry:getContainer() == mainInventory,
    "a depleted towel is not returned to its source container")

local carried = makeItem(mainInventory)
ISInventoryPaneContextMenu.dryMyself(carried, 0)
local carriedAction = actionQueued
carriedAction:perform()
assert(carried:getContainer() == mainInventory, "items already in main inventory stay there")

local consumed = makeItem(sourceContainer)
ISInventoryPaneContextMenu.dryMyself(consumed, 0)
local consumedAction = actionQueued
consumed.container = nil
consumedAction:perform()
assert(consumed:getContainer() == nil, "consumed or removed items are not resurrected")

for index = 1, 80 do
    local nextItem = makeItem(sourceContainer)
    ISInventoryPaneContextMenu.dryMyself(nextItem, 0)
    actionQueued:perform()
end
assert(dryingTraceCount <= 24, "drying origin trace remains bounded")
`;
    const fixturePath = path.join(tempDir, "drying-origin-return.lua");
    fs.writeFileSync(fixturePath, fixture + source + checks, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath",
      gameJar,
      "-d",
      tempDir,
      path.join(modRoot, "tests/LuaCompileContract.java"),
    ]);
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
