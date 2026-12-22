import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/ChilaSeda_AccessibleConsumeFromSource.lua",
);
const vanillaRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua";
const menuPath = path.join(vanillaRoot, "client/ISUI/ISInventoryPaneContextMenu.lua");
const queuePath = path.join(vanillaRoot, "client/TimedActions/ISTimedActionQueue.lua");
const cancelPath = path.join(vanillaRoot, "client/OptionScreens/MainScreen.lua");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const harness = path.join(modRoot, "tests/LuaCompileContract.java");

test("mask flow survives queue resets at each stage and Escape restores without consuming", () => {
  const vanillaMenu = fs.readFileSync(menuPath, "utf8");
  const vanillaQueue = fs.readFileSync(queuePath, "utf8");
  const vanillaCancel = fs.readFileSync(cancelPath, "utf8");
  const source = fs.readFileSync(luaPath, "utf8");
  assert.match(vanillaMenu, /getEatingMask\(playerObj, true\)[\s\S]*?ISWearClothing:new\(playerObj, mask, 50\)/);
  assert.match(vanillaQueue, /function ISTimedActionQueue:resetQueue\(\)[\s\S]*?table\.wipe\(self\.queue\)/);
  assert.match(vanillaQueue, /relaunchWithDelta = true[\s\S]*?fromRelaunch = true/);
  assert.match(vanillaCancel, /if addPreviousToRetrigger then[\s\S]*?setTimedActionToRetrigger\(action\)/);
  assert.match(source, /event=mask-recovery result=queued/);
  assert.match(source, /event=flow-retrigger result=continued/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "consume-mask-flow-"));
  try {
    const fixturePath = path.join(tempDir, "ConsumeMaskFlowFixture.lua");
    const fixture = String.raw`
local traces = {}
print = function(value) traces[#traces + 1] = tostring(value) end
require = function() end
local boot, start, tickCallbacks = {}, {}, {}
local function event(add, remove)
  return {
    Add = function(callback) add(callback) end,
    Remove = function(callback) remove(callback) end,
  }
end
Events = {
  OnGameBoot = event(function(fn) boot[#boot + 1] = fn end, function() end),
  OnGameStart = event(function(fn) start[#start + 1] = fn end, function() end),
  OnTick = event(function(fn) tickCallbacks[#tickCallbacks + 1] = fn end,
    function(fn) for i = #tickCallbacks, 1, -1 do if tickCallbacks[i] == fn then table.remove(tickCallbacks, i) end end end),
}
local function runTick()
  local callbacks = tickCallbacks
  tickCallbacks = {}
  for _, callback in ipairs(callbacks) do callback() end
end
isClient = function() return false end
isServer = function() return false end
local player
local queue = { queue = {}, current = nil }
local function removeAction(action)
  for index, queued in ipairs(queue.queue) do
    if queued == action then table.remove(queue.queue, index); break end
  end
end
ISTimedActionQueue = {}
function ISTimedActionQueue.getTimedActionQueue() return queue end
function ISTimedActionQueue.add(action)
  queue.queue[#queue.queue + 1] = action
  if not queue.current then queue.current = action end
  return queue
end
function ISTimedActionQueue.addAfter(previous, action)
  for index, queued in ipairs(queue.queue) do
    if queued == previous then table.insert(queue.queue, index + 1, action); return queue, action end
  end
  return nil
end
function ISTimedActionQueue.resetQueue(self)
  self.queue = {}
  self.current = nil
end
function ISTimedActionQueue.onCompleted(self, action)
  if self.current and self.current.retriggerLastAction and player.retrigger then
    local retrigger = player.retrigger
    retrigger.relaunchWithDelta = true
    retrigger.fromRelaunch = true
    self.queue[#self.queue + 1] = retrigger
    player.retrigger = nil
  end
  removeAction(action)
  self.current = self.queue[1]
end
setmetatable(queue, { __index = ISTimedActionQueue })
local cancelTarget
CancelAction = function(_, preserve)
  if preserve then player.retrigger = cancelTarget end
  if cancelTarget then cancelTarget:stop() end
  return preserve and "retrigger" or "cancelled"
end

local rootInventory = { name = "player" }
local bag = { name = "bag" }
function bag:contains(item) return item.container == self end
function bag:isInCharacterInventory() return true end
function bag:getType() return "bag" end
local nearby = { name = "crate" }
function nearby:contains(item) return item.container == self end
function nearby:getType() return "crate" end
local mask = { name = "mask", bodyLocation = "MASK" }
function mask:getBodyLocation() return self.bodyLocation end
local wornMask = mask
player = { inventory = rootInventory, eatCount = 0, drinkRatios = {}, pillCount = 0, thirstUses = 0 }
queue.character = player
function player:getInventory() return self.inventory end
function player:getPlayerNum() return 0 end
function player:getWornItem() return wornMask end
function player:Eat(item, portion) self.eatCount = self.eatCount + 1; self.lastFood = { item, portion }; return true end
function player:DrinkFluid(item, fraction)
  self.drinkRatios[#self.drinkRatios + 1] = fraction
  item.fluid.ratio = item.fluid.ratio * (1 - fraction)
  return true
end
local stats = { thirst = 1 }
CharacterStat = { THIRST = "thirst", POISON = "poison" }
CharacterTrait = { IRON_GUT = "iron", WEAK_STOMACH = "weak" }
SyncPlayerStatsPacket = { Stat_Thirst = 1 }
Fluid = { TaintedWater = "tainted" }
syncPlayerStats = function() end
sendDamage = function() end
function stats:isAboveMinimum() return self.thirst > 0 end
function stats:remove(_, amount) self.thirst = math.max(0, self.thirst - amount); player.thirstUses = player.thirstUses + 1 end
function stats:get() return 0 end
function stats:getSickness() return 0 end
function stats:set() end
function player:getStats() return stats end
function player:getBodyDamage() return {} end
function player:hasTrait() return false end
player.wornMask = function() return wornMask end
local function item(container, fullType)
  local value = { container = container, fullType = fullType }
  function value:getContainer() return self.container end
  function value:getFullType() return self.fullType end
  function value:getRequireInHandOrInventory() return nil end
  function value:setJobDelta(delta) self.jobDelta = delta end
  function value:getFluidContainer() return self.fluid end
  function value:syncItemFields() self.synced = true end
  value.fluid = { ratio = 1, amount = 1 }
  function value.fluid:isEmpty() return self.ratio <= 0 end
  function value.fluid:getFilledRatio() return self.ratio end
  function value.fluid:getAmount() return self.amount end
  function value.fluid:adjustAmount(amount) self.amount = amount; self.ratio = amount end
  function value.fluid:contains() return false end
  return value
end
instanceof = function() return false end
getSpecificPlayer = function(index) assert(index == 0); return player end
ISInventoryPane = { getActualItems = function(items) return items end }
local fallbackEat, fallbackDrink, fallbackThirst, fallbackPill, transferCalls = 0, 0, 0, 0, 0
ISInventoryPaneContextMenu = {
  getContainers = function() return { nearby } end,
  getEatingMask = function(character, remove) assert(remove == false); return wornMask end,
  onEatItems = function() fallbackEat = fallbackEat + 1; return "vanilla-eat" end,
  onDrinkFluid = function() fallbackDrink = fallbackDrink + 1; return "vanilla-drink" end,
  onDrinkForThirst = function() fallbackThirst = fallbackThirst + 1; return "vanilla-thirst" end,
  takePill = function() fallbackPill = fallbackPill + 1; return "vanilla-pill" end,
  transferIfNeeded = function() transferCalls = transferCalls + 1 end,
}
local function makeAction(class, character, usedItem, portion)
  return setmetatable({ Type = class.Type, character = character, item = usedItem,
    percentage = portion, uses = portion or 1, stopOnWalk = true, stopOnRun = true }, { __index = class })
end
local function installAction(class, typeName, completeFn)
  class.Type = typeName
  class.new = function(self, character, usedItem, portion) return makeAction(self, character, usedItem, portion) end
  class.isValid = function() return true end
  class.complete = completeFn
  class.perform = function(self)
    self.performed = (self.performed or 0) + 1
    queue:onCompleted(self)
    return "performed"
  end
  class.stop = function(self) self.stopped = true; queue:resetQueue(); return "stopped" end
end
ISEatFoodAction = {}
installAction(ISEatFoodAction, "ISEatFoodAction", function(self) self.character:Eat(self.item, self.percentage); return true end)
ISDrinkFluidAction = {}
installAction(ISDrinkFluidAction, "ISDrinkFluidAction", function(self) self:updateEat(1); return true end)
function ISDrinkFluidAction:new(character, usedItem, portion)
  local action = makeAction(self, character, usedItem, portion)
  action.fluidContainer = usedItem:getFluidContainer()
  action.startRatio = action.fluidContainer:getFilledRatio()
  action.targetConsumedRatio = action.startRatio * portion
  return action
end
function ISDrinkFluidAction:updateEat() end
ISDrinkFromBottle = {}
installAction(ISDrinkFromBottle, "ISDrinkFromBottle", function(self) self:drink(self.item, 1); return true end)
function ISDrinkFromBottle:drink(_, portion)
  local uses = math.floor(self.uses * portion + 0.001)
  for _ = 1, uses do if self.character:getStats():isAboveMinimum("thirst") then self.character:getStats():remove("thirst", 0.1) end end
end
ISTakePillAction = {}
installAction(ISTakePillAction, "ISTakePillAction", function(self) self.character.pillCount = self.character.pillCount + 1; return true end)
ISUnequipAction = {}
ISUnequipAction.new = function(_, character, clothing) return setmetatable({ Type = "ISUnequipAction", character = character, item = clothing }, { __index = ISUnequipAction }) end
function ISUnequipAction:complete() wornMask = nil; return true end
function ISUnequipAction:perform() queue:onCompleted(self); return "unequipped" end
function ISUnequipAction:stop() queue:resetQueue(); return "unequip-stopped" end
ISWearClothing = {}
ISWearClothing.new = function(_, character, clothing) return setmetatable({ Type = "ISWearClothing", character = character, item = clothing }, { __index = ISWearClothing }) end
function ISWearClothing:complete() wornMask = self.item; return true end
function ISWearClothing:perform() queue:onCompleted(self); return "worn" end
function ISWearClothing:stop() queue:resetQueue(); return "wear-stopped" end
` + fs.readFileSync(luaPath, "utf8") + String.raw`
assert(#boot == 1); boot[1]()
local function queueFood()
  local food = item(bag, "Base.Apple")
  ISInventoryPaneContextMenu.onEatItems({ food }, 1, 0)
  assert(#queue.queue == 3, "masked food queues unequip, consume, wear")
  assert(queue.queue[1].Type == "ISUnequipAction" and queue.queue[2].Type == "ISEatFoodAction"
    and queue.queue[3].Type == "ISWearClothing", "mask action order is exact")
  return food
end
local function finish(action)
  assert(action:complete() ~= false)
  action:perform()
end
local function finishCurrentFlow()
  while #queue.queue > 0 do finish(queue.queue[1]) end
end

-- Reset at unequip: mask has not been removed; reconstruct the full ordered flow.
queueFood()
queue:resetQueue()
assert(#tickCallbacks == 1, "generic reset schedules one flow recovery")
runTick()
assert(#queue.queue == 3 and queue.queue[1].Type == "ISUnequipAction"
  and queue.queue[2].Type == "ISEatFoodAction" and queue.queue[3].Type == "ISWearClothing",
  "reset during unequip restores the complete order")
finishCurrentFlow()
assert(wornMask == mask and player.eatCount == 1, "unequip reset restores mask after one meal")

-- Reset at consume: mask is already off; recover consume and exactly one wear.
queueFood()
finish(queue.queue[1])
assert(wornMask == nil and queue.queue[1].Type == "ISEatFoodAction", "mask is off before eating")
queue:resetQueue()
runTick()
assert(#queue.queue == 2 and queue.queue[1].Type == "ISEatFoodAction"
  and queue.queue[2].Type == "ISWearClothing", "reset during eating does not repeat unequip")
finishCurrentFlow()
assert(wornMask == mask and player.eatCount == 2, "consume reset finishes once and restores mask")

-- Reset at wear: consumption is terminal; recovery must not consume a second item.
queueFood()
finish(queue.queue[1]); finish(queue.queue[1])
assert(queue.queue[1].Type == "ISWearClothing" and player.eatCount == 3, "meal is complete before wear")
queue:resetQueue(); runTick()
assert(#queue.queue == 1 and queue.queue[1].Type == "ISWearClothing", "wear reset queues only the mask")
finishCurrentFlow()
assert(wornMask == mask and player.eatCount == 3, "wear reset never repeats the meal")

-- Escape during consume cancels the meal but puts the removed mask back.
queueFood(); finish(queue.queue[1])
local escapedAction = queue.queue[1]
cancelTarget = escapedAction
assert(CancelAction(0) == "cancelled")
cancelTarget = nil
assert(player.eatCount == 3, "Escape does not consume food")
runTick()
assert(#queue.queue == 1 and queue.queue[1].Type == "ISWearClothing", "Escape cleanup queues one wear")
finishCurrentFlow()
assert(wornMask == mask and player.eatCount == 3, "Escape leaves mask restored and food untouched")

-- Vanilla retrigger retains the same consume action, then appends one mask wear.
queueFood(); finish(queue.queue[1])
local retriggerEat = queue.queue[1]
cancelTarget = retriggerEat
assert(CancelAction(0, true) == "retrigger")
cancelTarget = nil
local interruptor = { retriggerLastAction = true, character = player }
queue.queue = { interruptor }; queue.current = interruptor
queue:onCompleted(interruptor)
assert(#queue.queue == 2 and queue.queue[1] == retriggerEat and queue.queue[2].Type == "ISWearClothing",
  "retrigger resumes consumption and restores the one queued wear")
finishCurrentFlow()
assert(wornMask == mask and player.eatCount == 4, "retrigger consumes once and restores mask")

-- Smart Drink partial progress survives reset and consumes only the remaining ratio.
local bottle = item(nearby, "Base.WaterBottle")
ISInventoryPaneContextMenu.onDrinkFluid(bottle, 0.25, player, nil, bottle)
assert(queue.queue[1].Type == "ISUnequipAction" and queue.queue[2].Type == "ISDrinkFluidAction"
  and queue.queue[3].Type == "ISWearClothing", "Smart Drink uses the same mask sequence")
finish(queue.queue[1])
local sip = queue.queue[1]
sip:updateEat(0.5)
assert(math.abs(bottle.fluid.ratio - 0.875) < 0.0001, "first half of desired Smart Drink ratio applies")
queue:resetQueue(); runTick()
assert(#queue.queue == 2 and queue.queue[1].Type == "ISDrinkFluidAction"
  and queue.queue[2].Type == "ISWearClothing", "partial drink reset resumes sip then wear")
finishCurrentFlow()
assert(math.abs(bottle.fluid.ratio - 0.75) < 0.0001,
  "resumed Smart Drink reaches exact requested ratio without duplication")
assert(wornMask == mask, "Smart Drink mask is restored after resumed consumption")

-- Drink for thirst and pill use the same ordered SP flow.
local water = item(bag, "Base.WaterBottle")
ISInventoryPaneContextMenu.onDrinkForThirst(water, player, 2, nil)
assert(queue.queue[1].Type == "ISUnequipAction" and queue.queue[2].Type == "ISDrinkFromBottle"
  and queue.queue[3].Type == "ISWearClothing", "Drink for thirst uses the shared mask sequence")
finishCurrentFlow()
assert(wornMask == mask and player.thirstUses == 2, "Drink for thirst applies uses and restores mask")
local pill = item(bag, "Base.Pills")
ISInventoryPaneContextMenu.takePill(pill, 0)
assert(queue.queue[1].Type == "ISUnequipAction" and queue.queue[2].Type == "ISTakePillAction"
  and queue.queue[3].Type == "ISWearClothing", "pills use the shared mask sequence")
finishCurrentFlow()
assert(wornMask == mask and player.pillCount == 1, "pill effect applies once and mask returns")
assert(transferCalls == 0 and fallbackEat == 0 and fallbackDrink == 0
  and fallbackThirst == 0 and fallbackPill == 0, "eligible SP actions never transfer or use fallback")
local traceText = table.concat(traces, "\n")
assert(traceText:find("reason=explicit-cancel", 1, true), "Escape is traced as cancellation")
assert(traceText:find("event=mask-recovery result=queued reason=explicit-cancel", 1, true),
  "mask recovery is traced after Escape")
assert(traceText:find("event=flow-retrigger result=continued", 1, true), "vanilla retrigger is traced")
assert(#traces <= 32, "diagnostics remain bounded")
print("Accessible consume mask flow contract passed")
`;
    fs.writeFileSync(fixturePath, fixture, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath,
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
