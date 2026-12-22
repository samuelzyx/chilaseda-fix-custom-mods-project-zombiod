import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzz_ChilaSeda_DryMyselfFromSource_B42.lua",
);
const vanillaDryPath =
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/shared/TimedActions/ISDryMyself.lua";
const vanillaMenuPath =
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/ISUI/ISInventoryPaneContextMenu.lua";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("singleplayer drying uses the source container and multiplayer keeps vanilla transfer", () => {
  assert.ok(fs.existsSync(vanillaDryPath), `Vanilla ISDryMyself not found: ${vanillaDryPath}`);
  assert.ok(fs.existsSync(vanillaMenuPath), `Vanilla inventory menu not found: ${vanillaMenuPath}`);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const source = fs.readFileSync(sourcePath, "utf8");
  const vanillaDry = fs.readFileSync(vanillaDryPath, "utf8");
  const vanillaMenu = fs.readFileSync(vanillaMenuPath, "utf8");

  assert.match(vanillaDry, /function ISDryMyself:isValid\(\)/);
  assert.match(vanillaDry, /function ISDryMyself:start\(\)/);
  assert.match(vanillaDry, /function ISDryMyself:useAndDry\(isSyncNeeded\)/);
  assert.match(vanillaDry, /self\.item:Use\(\)/);
  assert.match(vanillaDry, /self\.item:UseAndSync\(\)/);
  assert.match(vanillaMenu, /ISInventoryPaneContextMenu\.dryMyself = function\(item, player\)/);
  assert.match(vanillaMenu, /ISInventoryPaneContextMenu\.transferIfNeeded\(playerObj, item\)/);
  assert.match(source, /event=menu result=queued-from-source/);
  assert.match(source, /event=installed singleplayer direct-source path; multiplayer keeps vanilla transfer/);
  assert.match(source, /MAX_TRACE_LINES = 20/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dry-myself-source-"));
  try {
    const fixture = String.raw`
local logs = {}
local traceCount = 0
print = function(message)
    logs[#logs + 1] = tostring(message)
    if tostring(message):find("[ChilaSeda_DryMyselfFromSource]", 1, true) then
        traceCount = traceCount + 1
    end
end
require = function() end
CharacterStat = { WETNESS = "wetness" }
local clientMode = false
local serverMode = false
isClient = function() return clientMode end
isServer = function() return serverMode end
local mainInventory = { name = "main" }
function mainInventory:contains(item) return item.container == self end
function mainInventory:containsID(id)
    return self.item and self.item.id == id and self.item.container == self
end
function mainInventory:getItemById(id)
    if self.item and self.item.id == id then return self.item end
end
local sourceContainer = { name = "backpack" }
function sourceContainer:contains(item) return item.container == self end
local wetness = 5
local stats = { get = function(_, stat)
    assert(stat == CharacterStat.WETNESS)
    return wetness
end }
local player = {
    getInventory = function() return mainInventory end,
    getStats = function() return stats end,
}
getSpecificPlayer = function(index) assert(index == 0); return player end
local queue = {}
ISTimedActionQueue = { add = function(action) queue[#queue + 1] = action end }
local vanillaMenuCalls = 0
local transferCalls = 0
ISInventoryPaneContextMenu = {
    transferIfNeeded = function(_, item)
        transferCalls = transferCalls + 1
        item.container = mainInventory
        mainInventory.item = item
    end,
    dryMyself = function(item, playerNum)
        vanillaMenuCalls = vanillaMenuCalls + 1
        local playerObj = getSpecificPlayer(playerNum)
        ISInventoryPaneContextMenu.transferIfNeeded(playerObj, item)
        ISTimedActionQueue.add(ISDryMyself:new(playerObj, item))
    end,
}
ISDryMyself = {
    isValid = function(action)
        return action.character:getInventory():contains(action.item)
            and action.character:getStats():get(CharacterStat.WETNESS) > 0
            and action.item:getCurrentUsesFloat() > 0
    end,
    start = function(action)
        if isClient() then
            action.item = action.character:getInventory():getItemById(action.item:getID())
        end
        action.started = true
    end,
    useAndDry = function(action)
        action.character:setDry()
        action.item:Use()
    end,
    update = function(action) action:useAndDry(false) end,
    perform = function(action) action.started = false; action.performed = true end,
    stop = function(action) action.stopped = true end,
    new = function(_, character, item)
        return setmetatable({ character = character, item = item }, { __index = ISDryMyself })
    end,
}
function player:setDry() wetness = 0 end
local function makeItem(container, id)
    local item = { container = container, uses = 10, id = id }
    function item:getContainer() return self.container end
    function item:getCurrentUsesFloat() return self.uses end
    function item:getID() return self.id end
    function item:getFullType() return "Base.BathTowel" end
    function item:Use() self.uses = self.uses - 1 end
    return item
end
`;
    const checks = String.raw`
local sourceTowel = makeItem(sourceContainer, 1)
local firstAction = ISInventoryPaneContextMenu.dryMyself(sourceTowel, 0)
firstAction = queue[#queue]
assert(firstAction.chilaSedaDirectDryingSource == sourceContainer,
    "the action keeps the exact source container")
assert(firstAction.item == sourceTowel and sourceTowel:getContainer() == sourceContainer,
    "singleplayer queues the same item without transferring it to main inventory")
assert(vanillaMenuCalls == 0 and transferCalls == 0,
    "direct-source singleplayer bypasses vanilla transferIfNeeded")
assert(firstAction:isValid(), "source-contained towel passes the wrapped validity check")
firstAction:start()
assert(sourceTowel:getContainer() == sourceContainer,
    "vanilla start retains the same source item in singleplayer")
firstAction:update()
firstAction:perform()
assert(firstAction.performed and sourceTowel:getContainer() == sourceContainer,
    "successful vanilla drying leaves the item in its source container")

wetness = 5
local interruptedTowel = makeItem(sourceContainer, 2)
ISInventoryPaneContextMenu.dryMyself(interruptedTowel, 0)
local interruptedAction = queue[#queue]
interruptedAction:start()
interruptedAction:stop()
assert(interruptedTowel:getContainer() == sourceContainer and interruptedTowel.uses == 10,
    "an interruption before progress leaves the original item and source unchanged")
assert(interruptedAction:isValid(), "the same action remains valid for resumption")
queue[#queue + 1] = interruptedAction
interruptedAction:start()
interruptedAction:update()
interruptedAction:perform()
assert(interruptedAction.performed and interruptedTowel:getContainer() == sourceContainer,
    "resuming the same action completes from the source container")

wetness = 7
local cancelledTowel = makeItem(sourceContainer, 3)
ISInventoryPaneContextMenu.dryMyself(cancelledTowel, 0)
local cancelledAction = queue[#queue]
cancelledAction:start()
cancelledAction:stop()
assert(cancelledTowel:getContainer() == sourceContainer and cancelledTowel.uses == 10,
    "cancelling before progress does not move or consume the towel")
assert(cancelledAction.stopped and not cancelledAction.performed,
    "cancelled action stays stopped and does not complete")

clientMode = true
wetness = 5
local multiplayerTowel = makeItem(sourceContainer, 4)
ISInventoryPaneContextMenu.dryMyself(multiplayerTowel, 0)
local multiplayerAction = queue[#queue]
assert(vanillaMenuCalls == 1 and transferCalls == 1,
    "multiplayer preserves the vanilla transfer path")
assert(multiplayerTowel:getContainer() == mainInventory
    and multiplayerAction.chilaSedaDirectDryingSource == nil,
    "the unverified network route does not use source-container drying")
assert(multiplayerAction:isValid(), "the multiplayer vanilla action keeps vanilla validity")

for index = 1, 40 do
    local item = makeItem(sourceContainer, index + 10)
    ISInventoryPaneContextMenu.dryMyself(item, 0)
end
assert(traceCount <= 20, "direct-source traces remain bounded")
`;
    const fixturePath = path.join(tempDir, "dry-myself-source.lua");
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
