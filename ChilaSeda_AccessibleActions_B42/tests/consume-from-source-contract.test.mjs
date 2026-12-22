import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(
  modRoot,
  "42/media/lua/client/ChilaSeda_AccessibleConsumeFromSource.lua",
);
const vanillaRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua";
const menuPath = path.join(vanillaRoot, "client/ISUI/ISInventoryPaneContextMenu.lua");
const eatPath = path.join(vanillaRoot, "shared/TimedActions/ISEatFoodAction.lua");
const drinkPath = path.join(vanillaRoot, "shared/TimedActions/ISDrinkFluidAction.lua");
const queuePath = path.join(vanillaRoot, "client/TimedActions/ISTimedActionQueue.lua");
const cancelPath = path.join(vanillaRoot, "client/OptionScreens/MainScreen.lua");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const harness = path.join(modRoot, "tests/LuaCompileContract.java");

test("direct eat and drink preserve source, Smart Drink portion, mask and interruption completion", () => {
  const source = fs.readFileSync(sourcePath, "utf8");
  const vanillaMenu = fs.readFileSync(menuPath, "utf8");
  const vanillaEat = fs.readFileSync(eatPath, "utf8");
  const vanillaDrink = fs.readFileSync(drinkPath, "utf8");
  const vanillaQueue = fs.readFileSync(queuePath, "utf8");
  const vanillaCancel = fs.readFileSync(cancelPath, "utf8");
  assert.match(vanillaMenu, /ISInventoryPaneContextMenu\.eatItem = function[\s\S]*?transferIfNeeded\(playerObj, item\)/);
  assert.match(vanillaMenu, /ISInventoryPaneContextMenu\.onDrinkFluid = function[\s\S]*?transferIfNeeded\(playerObj, item\)/);
  assert.match(vanillaEat, /function ISEatFoodAction:isValid\(\)[\s\S]*?getInventory\(\):contains\(self\.item\)/);
  assert.match(vanillaDrink, /function ISDrinkFluidAction:updateEat\(delta\)[\s\S]*?getInventory\(\):contains\(self\.item\)/);
  assert.match(vanillaQueue, /self\.current\.retriggerLastAction[\s\S]*?relaunchWithDelta = true[\s\S]*?fromRelaunch = true/);
  assert.match(vanillaCancel, /if addPreviousToRetrigger then[\s\S]*?setTimedActionToRetrigger\(action\)[\s\S]*?stopDoingActionThatCanBeCancelled/);
  assert.match(source, /opening-recipe-uses-vanilla/);
  assert.match(source, /network-fallback/);
  assert.match(source, /event=interruption result=committed/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "consume-from-source-"));
  try {
    const fixturePath = path.join(tempDir, "ConsumeFromSourceFixture.lua");
    const fixture = String.raw`
local traces = {}
print = function(value) traces[#traces + 1] = tostring(value) end
require = function() end
local boot, start = {}, {}
Events = {
  OnGameBoot = { Add = function(fn) boot[#boot + 1] = fn end },
  OnGameStart = { Add = function(fn) start[#start + 1] = fn end },
}
isClient = function() return false end
isServer = function() return false end
local queued = {}
ISTimedActionQueue = { add = function(action) queued[#queued + 1] = action; return action end }
local cancelTarget = nil
CancelAction = function(_, preserve)
  if cancelTarget then cancelTarget:stop() end
  return preserve and "retrigger" or "cancelled"
end
local rootInventory = { name = "player" }
local bag = { name = "worn-bag" }
function bag:contains(item) return item.container == self end
function bag:isInCharacterInventory(player) return true end
function bag:getType() return "bag" end
local nearby = { name = "nearby-crate" }
function nearby:contains(item) return item.container == self end
function nearby:getType() return "crate" end
local player = { eatCalls = 0, drinkCalls = {}, inventory = rootInventory }
function player:getInventory() return self.inventory end
function player:Eat(item, percentage, utensil)
  self.eatCalls = self.eatCalls + 1
  self.lastEat = { item = item, percentage = percentage, utensil = utensil }
  return true
end
function player:DrinkFluid(item, portion, utensil)
  self.drinkCalls[#self.drinkCalls + 1] = portion
  item.fluid.ratio = item.fluid.ratio * (1 - portion)
  return true
end
local item = { container = bag, ratio = 1, fullType = "Base.CannedSoup" }
function item:getContainer() return self.container end
function item:getFullType() return self.fullType end
function item:getRequireInHandOrInventory() return nil end
function item:setJobDelta(value) self.jobDelta = value end
function item:getFluidContainer() return self.fluid end
function item:syncItemFields() self.synced = true end
local fluid = { ratio = 1 }
function fluid:isEmpty() return self.ratio <= 0 end
function fluid:getFilledRatio() return self.ratio end
item.fluid = fluid
local worldObject = nil
instanceof = function(value, className)
  return className == "IsoWorldInventoryObject" and value == worldObject
end
local menuEatCalls, menuDrinkCalls, transferCalls = 0, 0, 0
ISInventoryPane = { getActualItems = function(items) return items end }
ISInventoryPaneContextMenu = {
  getContainers = function() return { nearby } end,
  getEatingMask = function(_, remove)
    local mask = { name = "mask" }
    if remove then ISTimedActionQueue.add({ Type = "ISUnequipAction" }) end
    return mask
  end,
  onEatItems = function() menuEatCalls = menuEatCalls + 1; return "vanilla-eat" end,
  onDrinkFluid = function() menuDrinkCalls = menuDrinkCalls + 1; return "vanilla-drink" end,
  transferIfNeeded = function() transferCalls = transferCalls + 1 end,
}
getSpecificPlayer = function(index) assert(index == 0); return player end
ISEatFoodAction = { Type = "ISEatFoodAction" }
function ISEatFoodAction:new(character, food, portion)
  return setmetatable({ Type = self.Type, character = character, item = food,
    percentage = portion, stopOnWalk = true, stopOnRun = true }, { __index = self })
end
function ISEatFoodAction:isValid() return rootInventory:contains(self.item) end
function ISEatFoodAction:complete()
  self.character:Eat(self.item, self.percentage, false)
  return true
end
function ISEatFoodAction:perform() self.performed = (self.performed or 0) + 1; return "performed" end
function ISEatFoodAction:stop() self.vanillaStopped = true; return "vanilla-stop" end
ISDrinkFluidAction = { Type = "ISDrinkFluidAction" }
function ISDrinkFluidAction:new(character, drinkItem, portion)
  local action = { Type = self.Type, character = character, item = drinkItem,
    fluidContainer = drinkItem:getFluidContainer(), percentage = portion,
    startRatio = drinkItem:getFluidContainer():getFilledRatio(),
    stopOnWalk = true, stopOnRun = true, useUtensil = false }
  action.targetConsumedRatio = action.startRatio * portion
  return setmetatable(action, { __index = self })
end
function ISDrinkFluidAction:isValid() return rootInventory:contains(self.item) end
function ISDrinkFluidAction:updateEat() error("direct wrapper should replace vanilla inventory gate") end
function ISDrinkFluidAction:complete() self:updateEat(1); return true end
function ISDrinkFluidAction:perform() self.performed = (self.performed or 0) + 1; return "performed" end
function ISDrinkFluidAction:stop() self.vanillaStopped = true; return "vanilla-stop" end
ISWearClothing = { new = function(_, character, mask) return { Type = "ISWearClothing", character = character, item = mask } end }
` + source + String.raw`
assert(#boot == 1 and #start == 1, "one installer is registered per lifecycle")
boot[1]()
local q0 = #queued
ISInventoryPaneContextMenu.onEatItems({ item }, 0.4, 0, nil, 40)
assert(menuEatCalls == 0 and transferCalls == 0, "eligible food never calls vanilla transfer")
assert(#queued == q0 + 3, "mask unequip, eat action and mask wear remain queued in order")
local eat = queued[q0 + 2]
assert(eat.chilaSedaConsumeDirect and eat:isValid(), "nested bag food passes source validation")
assert(eat.stopOnWalk == false and eat.stopOnRun == false, "movement does not stop eating")
eat:stop()
eat:stop()
eat:complete()
assert(player.eatCalls == 1 and eat.performed == 1, "an interruption commits food exactly once")
assert(player.lastEat.item == item and player.lastEat.percentage == 0.4, "vanilla portion is preserved")
assert(queued[#queued].Type == "ISWearClothing", "the removed mask is still restored after eating")

local escapeFood = { container = bag, fullType = "Base.Apple" }
function escapeFood:getContainer() return self.container end
function escapeFood:getFullType() return self.fullType end
function escapeFood:getRequireInHandOrInventory() return nil end
function escapeFood:setJobDelta(value) self.jobDelta = value end
ISInventoryPaneContextMenu.onEatItems({ escapeFood }, 1, 0)
local escapeAction = queued[#queued - 1]
cancelTarget = escapeAction
assert(CancelAction(0) == "cancelled", "vanilla Escape cancel returns normally")
cancelTarget = nil
assert(escapeAction.vanillaStopped and player.eatCalls == 1,
  "explicit Escape cancels without consuming")

local stale = { container = nearby, fullType = "Base.Fruit" }
function stale:getContainer() return self.container end
function stale:getFullType() return self.fullType end
function stale:getRequireInHandOrInventory() return nil end
function stale:setJobDelta(value) self.jobDelta = value end
ISInventoryPaneContextMenu.onEatItems({ stale }, 1, 0)
local cancelled = queued[#queued - 1]
stale.container = nil
assert(not cancelled:isValid(), "a source removed before completion is cancelled")
cancelled:stop()
assert(cancelled.vanillaStopped and player.eatCalls == 1,
  "an inaccessible source is never consumed during fallback cancellation")

local drink = { container = nearby, ratio = 1, fullType = "Base.WaterBottle" }
drink.fluid = { ratio = 1 }
function drink:getContainer() return self.container end
function drink:getFullType() return self.fullType end
function drink:getRequireInHandOrInventory() return nil end
function drink:getFluidContainer() return self.fluid end
function drink:setJobDelta(value) self.jobDelta = value end
function drink:syncItemFields() self.synced = true end
function drink.fluid:isEmpty() return self.ratio <= 0 end
function drink.fluid:getFilledRatio() return self.ratio end
ISInventoryPaneContextMenu.onDrinkFluid(drink, 0.25, player, nil, drink)
assert(menuDrinkCalls == 0 and transferCalls == 0, "Smart Drink callback stays on source path")
local sip = queued[#queued - 1]
assert(sip.chilaSedaConsumeDirect and sip:isValid(), "nearby open container source validates")
assert(math.abs(sip.targetConsumedRatio - 0.25) < 0.0001, "Smart Drink portion is retained")
sip:updateEat(0.5)
assert(math.abs(drink.fluid.ratio - 0.875) < 0.0001, "partial drink progress consumes the expected half")
cancelTarget = sip
assert(CancelAction(0, true) == "retrigger", "vanilla interaction requests action retrigger")
cancelTarget = nil
assert(sip.vanillaStopped and not sip.chilaSedaConsumeTerminal,
  "retrigger interruption defers instead of completing early")
-- Vanilla's retrigger path resumes the same action with its previous delta.
-- updateEat is ratio based, so only the remaining fluid is consumed.
-- Normal completion below calls updateEat(1), matching the resumed full action.
assert(sip:updateEat(1) == nil, "resumed drink update completes without a transfer")
local finalRatio = drink.fluid.ratio
assert(sip:complete() == true, "retriggered action can complete normally")
assert(math.abs(drink.fluid.ratio - 0.75) < 0.0001, "interruption completes only the remaining drink ratio")
assert(math.abs(finalRatio - drink.fluid.ratio) < 0.0001, "retriggered completion does not consume twice")
assert(sip:perform() == "performed", "normal retrigger completion advances the action queue")
assert(#player.drinkCalls == 2 and sip.performed == 1, "drink completion does not repeat consumed volume")

isClient = function() return true end
local fallback = ISInventoryPaneContextMenu.onEatItems({ item }, 1, 0)
assert(fallback == "vanilla-eat" and menuEatCalls == 1, "network sessions retain vanilla server-safe path")
isClient = function() return false end
ISInventoryPaneContextMenu.onEatItems({ item }, 1, 0, { recipe = true })
assert(menuEatCalls == 2, "opening recipes retain vanilla crafting behavior")
local traceText = table.concat(traces, "\n")
assert(traceText:find("result=committed kind=eat", 1, true), "eat interruption trace is emitted")
assert(traceText:find("result=deferred kind=drink", 1, true), "drink retrigger trace is emitted")
assert(traceText:find("result=cancelled kind=eat reason=explicit-cancel", 1, true),
  "Escape cancel is explicitly traced without completion")
assert(traceText:find("result=deferred kind=drink reason=vanilla-retrigger", 1, true),
  "vanilla retrigger is explicitly traced")
assert(#traces <= 32, "diagnostics stay within the session cap")
print("Accessible consume source contract passed")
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
