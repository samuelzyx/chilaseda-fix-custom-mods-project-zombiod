import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot,
  "42/media/lua/client/zzzzzzzz_ChilaSeda_ApplyBandageFromSource_B42.lua");
const vanillaMenuPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/ISUI/ISInventoryPaneContextMenu.lua";
const vanillaActionPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/shared/TimedActions/ISApplyBandage.lua";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("bandage direct-source SP contract preserves vanilla completion and confines fallback", () => {
  assert.ok(fs.existsSync(vanillaMenuPath), `Vanilla menu not found: ${vanillaMenuPath}`);
  assert.ok(fs.existsSync(vanillaActionPath), `Vanilla ISApplyBandage not found: ${vanillaActionPath}`);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const menu = fs.readFileSync(vanillaMenuPath, "utf8");
  const vanilla = fs.readFileSync(vanillaActionPath, "utf8");
  const source = fs.readFileSync(luaPath, "utf8");
  assert.match(menu, /ISInventoryPaneContextMenu\.applyBandage = function\(item, bodyPart, player\)/);
  assert.match(menu, /transferIfNeeded\(playerObj, item\)[\s\S]*?ISApplyBandage:new\(playerObj, playerObj, item, bodyPart, true\)/);
  assert.match(vanilla, /function ISApplyBandage:isValid\(\)[\s\S]*?self\.character:getInventory\(\):contains\(self\.item\)/);
  assert.match(vanilla, /self\.character:getInventory\(\):Remove\(self\.item\)/);
  assert.match(menu, /haveDamagePart = function\(playerId\)[\s\S]*?bodyPart:scratched\(\)[\s\S]*?bodyPart:isBurnt\(\) and not bodyPart:bandaged\(\)/);
  assert.match(vanilla, /function ISApplyBandage:complete\(\)[\s\S]*?addXp[\s\S]*?SetBandaged[\s\S]*?SetInfected[\s\S]*?syncBodyPart/);
  assert.match(source, /local results = \{ originalComplete\(action, \.\.\.\) \}/);
  assert.match(source, /source:Remove\(item\)/);
  assert.match(source, /cancelledByEscape\[player\] = true/);
  assert.match(source, /event=installed scope=singleplayer-self-container floor-and-mp-vanilla/);
  assert.match(source, /TRACE_LIMIT = 24/);

  const fixture = String.raw`
local logs, traceCount = {}, 0
print = function(message)
  logs[#logs + 1] = tostring(message)
  if tostring(message):find("[ChilaSeda_ApplyBandageFromSource]", 1, true) then traceCount = traceCount + 1 end
end
require = function() end
Keyboard = { KEY_ESCAPE = 27 }
local clientMode, serverMode = false, false
isClient = function() return clientMode end
isServer = function() return serverMode end
local events = { tick = {}, key = {} }
Events = {
  OnTick = { Add = function(fn) events.tick[#events.tick + 1] = fn end },
  OnKeyStartPressed = { Add = function(fn) events.key[#events.key + 1] = fn end },
}
local function fire(list, ...)
  for _, callback in ipairs(list) do callback(...) end
end
local root = { items = {} }
function root:contains(item) return item.container == self end
function root:Remove(item)
  if not self:contains(item) then return false end
  self.items[item] = nil; item.container = nil; return true
end
local bag = { items = {}, parented = true, removeCalls = 0 }
function bag:contains(item) return item.container == self and self.items[item] == true end
function bag:isInCharacterInventory() return self.parented end
function bag:Remove(item)
  self.removeCalls = self.removeCalls + 1
  if not self:contains(item) then return false end
  self.items[item] = nil; item.container = nil; return true
end
local character = { walking = false, running = false, attacking = false, dead = false,
  getInventory = function() return root end,
  isWalking = function(self) return self.walking end,
  isRunning = function(self) return self.running end,
  isAttacking = function(self) return self.attacking end,
  isDead = function(self) return self.dead end,
}
local queue = { character = character, queue = {} }
local vanillaMenuCalls, transferCalls, vanillaCompleteCalls = 0, 0, 0
local effectCalls = 0
getSpecificPlayer = function(index) assert(index == 0); return character end
ISHealthPanel = { DidPatientMove = function() return false end }
ISInventoryPaneContextMenu = {
  getContainers = function() return {} end,
  transferIfNeeded = function(_, item)
    transferCalls = transferCalls + 1
    item.container = root; root.items[item] = true
  end,
  applyBandage = function(item, bodyPart, playerNum)
    vanillaMenuCalls = vanillaMenuCalls + 1
    local player = getSpecificPlayer(playerNum)
    ISInventoryPaneContextMenu.transferIfNeeded(player, item)
    ISTimedActionQueue.add(ISApplyBandage:new(player, player, item, bodyPart, true))
  end,
}
ISTimedActionQueue = {
  add = function(action) queue.queue[#queue.queue + 1] = action end,
  resetQueue = function(target) target.queue = {} end,
  getTimedActionQueue = function() return queue end,
}
ISApplyBandage = {
  new = function(_, player, other, item, bodyPart, doIt)
    return setmetatable({ character = player, otherPlayer = other, item = item,
      bodyPart = bodyPart, doIt = doIt, bandagedPlayerX = 0, bandagedPlayerY = 0 },
      { __index = ISApplyBandage })
  end,
  isValid = function(action)
    return ISHealthPanel.DidPatientMove(action.character, action.otherPlayer,
      action.bandagedPlayerX, action.bandagedPlayerY) == false
      and action.character:getInventory():contains(action.item)
  end,
  complete = function(action)
    vanillaCompleteCalls = vanillaCompleteCalls + 1
    effectCalls = effectCalls + 1 -- stand-in for vanilla wound/XP/infection/sync effects
    action.character:getInventory():Remove(action.item)
    return true
  end,
}
local function makeItem(source, id)
  local item = { container = source, id = id, fullType = "Base.Bandage" }
  if source then source.items[item] = true end
  function item:getContainer() return self.container end
  function item:getFullType() return self.fullType end
  return item
end
local function makeBodyPart()
  return {
    scratched = function(self) return self.injured == true end,
    deepWounded = function() return false end,
    bitten = function() return false end,
    stitched = function() return false end,
    bleeding = function() return false end,
    isBurnt = function() return false end,
    bandaged = function(self) return self.isBandaged == true end,
    injured = true,
    isBandaged = false,
  }
end
`;

  const checks = String.raw`
local selected = makeItem(bag, 1)
local bodyPart = makeBodyPart()
ISInventoryPaneContextMenu.applyBandage(selected, bodyPart, 0)
local action = queue.queue[1]
assert(action.chilaSedaBandageSource == bag and action.item == selected,
  "SP queues the original bandage and exact source container")
assert(selected.container == bag and transferCalls == 0 and vanillaMenuCalls == 0,
  "accessible carried source is not transferred to main inventory")
assert(action:isValid(), "source-backed action validates the exact item and patient state")

character.running = true
ISTimedActionQueue.resetQueue(queue)
assert(#queue.queue == 0, "interruption clears the current queue")
fire(events.tick)
assert(#queue.queue == 0, "running delays requeue until the interruption ends")
character.running = false
character.attacking = true
fire(events.tick)
assert(#queue.queue == 0, "an attack delays requeue")
character.attacking = false
fire(events.tick)
assert(queue.queue[1] == action, "the same action resumes after interruption")
assert(action:isValid(), "resume revalidates source and body-part movement guard")

assert(action:complete() == true, "vanilla complete reports success")
assert(vanillaCompleteCalls == 1 and effectCalls == 1,
  "vanilla completion effects run exactly once")
assert(bag.removeCalls == 1 and not bag:contains(selected),
  "the exact source item is removed once after successful vanilla completion")
action:complete()
assert(vanillaCompleteCalls == 1 and bag.removeCalls == 1,
  "repeated complete cannot duplicate effects or source removal")

local cancelled = makeItem(bag, 2)
ISInventoryPaneContextMenu.applyBandage(cancelled, makeBodyPart(), 0)
local cancelAction = queue.queue[2]
ISTimedActionQueue.resetQueue(queue)
fire(events.key, Keyboard.KEY_ESCAPE)
fire(events.tick)
assert(#queue.queue == 0, "Escape cancels the captured action without resuming")
assert(cancelled.container == bag and not cancelAction.chilaSedaBandageTerminal,
  "Escape leaves the wound effect and source item untouched")

local invalid = makeItem(bag, 3)
ISInventoryPaneContextMenu.applyBandage(invalid, makeBodyPart(), 0)
local invalidAction = queue.queue[1]
ISTimedActionQueue.resetQueue(queue)
bag.items[invalid] = nil; invalid.container = nil
fire(events.tick)
assert(#queue.queue == 0, "a removed source item is not resumed")

local healed = makeItem(bag, 6)
local healedPart = makeBodyPart()
ISInventoryPaneContextMenu.applyBandage(healed, healedPart, 0)
local healedAction = queue.queue[1]
ISTimedActionQueue.resetQueue(queue)
healedPart.injured = false
fire(events.tick)
assert(#queue.queue == 0, "a healed body part is not resumed")

local floorSource = { items = {} }
function floorSource:contains(item) return item.container == self end
local floorItem = makeItem(floorSource, 4)
ISInventoryPaneContextMenu.applyBandage(floorItem, {}, 0)
assert(vanillaMenuCalls == 1 and transferCalls == 1,
  "floor or unrecognized source keeps vanilla menu transfer")
assert(queue.queue[#queue.queue].chilaSedaBandageSource == nil,
  "floor fallback is not marked direct-source")

clientMode = true
local netItem = makeItem(bag, 5)
ISInventoryPaneContextMenu.applyBandage(netItem, {}, 0)
assert(vanillaMenuCalls == 2 and transferCalls == 2,
  "network mode keeps vanilla transfer and queue path")
assert(queue.queue[#queue.queue].chilaSedaBandageSource == nil,
  "MP fallback is not marked direct-source")
for index = 1, 50 do
  trace("bounded")
end
assert(traceCount <= 24, "diagnostic output is capped")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "bandage-source-contract-"));
  try {
    const fixturePath = path.join(tempDir, "contract.lua");
    fs.writeFileSync(fixturePath, `${fixture}\n${source}\n${checks}`, "utf8");
    const java = path.join(jdkBin, "java.exe");
    const javac = path.join(jdkBin, "javac.exe");
    execFileSync(javac, ["-classpath", gameJar, "-d", tempDir,
      path.join(modRoot, "tests/LuaCompileContract.java")]);
    const output = execFileSync(java,
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
