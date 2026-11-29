import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_AutoEquipBrokenWeapon.lua");
const luaSource = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const harnessSource = path.join(modRoot, "tests/LuaCompileContract.java");

test("two weapon shortcuts share a configurable modifier and compile", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(readme, /^# ChilaSeda - Reemplazo rapido de armas \(Build 42\) \d+\.\d+\.\d+$/m);
  assert.match(readme, /Ctrl\+S abre un selector nativo organizado primero por contenedor/);
  assert.match(readme, /ambos atajos comparten un unico modificador/);
  assert.match(readme, /cola protegida de Viewpoint Fix/);
  assert.match(luaSource, /viewpointHalo\.showProtected/);
  assert.match(luaSource, /fallback protected-halo route=HaloTextHelper\.addText/);
  assert.match(luaSource, /load result=ready version=\d+\.\d+\.\d+/);
  assert.match(luaSource, /page\.addComboBox/);
  assert.match(luaSource, /settings fallback=duplicate-chord/);
  assert.match(luaSource, /getMouseX/);
  assert.match(luaSource, /getMouseY/);
  assert.match(readme, /Eliminar el arma melee rota al cambiar/);
  assert.match(luaSource, /DELETE_BROKEN_OPTION_ID = "deleteBrokenWeapon"/);
  assert.match(luaSource, /local deleteBrokenWeapon = true/);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "broken-weapon-kahlua-"));
  try {
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harnessSource]);
    execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", luaPath, "--compile-only"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );

    const contractPath = path.join(tempDir, "broken-weapon-contract.lua");
    const contract = `
local output, traces, eaten, queued, protectedNotices = {}, {}, {}, {}, {}
unpack = function(values, first) first = first or 1; return values[first], values[first + 1], values[first + 2], values[first + 3] end
print = function(value) traces[#traces + 1] = value end
local keyState = {}
getText = function(value) return value end
Keyboard = {
  KEY_A = 30, KEY_S = 31, KEY_B = 48, KEY_V = 47, KEY_Q = 16, KEY_D = 32, KEY_F = 33, KEY_G = 34,
  KEY_LCONTROL = 29, KEY_RCONTROL = 157,
  KEY_LMENU = 56, KEY_RMENU = 184, KEY_LSHIFT = 42, KEY_RSHIFT = 54,
  isKeyDown = function(key) return keyState[key] == true end,
  getKeyName = function(key) return ({ [30] = "A", [31] = "S", [48] = "B", [47] = "V" })[key] or tostring(key) end,
}
getMouseX = function() return 420 end
getMouseY = function() return 240 end
GameKeyboard = { eatKeyPress = function(key) eaten[#eaten + 1] = key end }
HaloTextHelper = { addText = function(player, message) output[#output + 1] = message end }
ChilaSeda_ViewpointHaloNotifications = {
  showProtected = function(text, color, icon, duration, source)
    protectedNotices[#protectedNotices + 1] = {
      text = text, color = color, icon = icon, duration = duration, source = source,
    }
    return true
  end,
}
local function event()
  local result = { handlers = {} }
  result.Add = function(callback) result.handlers[#result.handlers + 1] = callback end
  return result
end
local function makeContext(parent)
  local context = { options = {}, parent = parent }
  function context:addOption(name, target, onSelect, param1, param2, param3)
    local option = { name = name, target = target, onSelect = onSelect,
      param1 = param1, param2 = param2, param3 = param3 }
    self.options[#self.options + 1] = option
    return option
  end
  function context:addSubMenu(option, submenu) option.submenu = submenu end
  return context
end
local currentContext
ISContextMenu = {
  get = function(player, x, y)
    currentContext = makeContext(nil)
    currentContext.player, currentContext.x, currentContext.y = player, x, y
    return currentContext
  end,
  getNew = function(self, parent) return makeContext(parent) end,
}
Events = {
  OnWeaponHitXp = event(), OnWeaponHitTree = event(), OnPlayerUpdate = event(),
  OnKeyStartPressed = event(), OnGameBoot = event(), OnGameStart = event(), OnTick = event(),
}
local options = {}
PZAPI = { ModOptions = { create = function(self, id, name)
  local page = {}
  function page:addTitle() end
  function page:addDescription() end
    function page:addTickBox(id, label, default, tooltip)
      local option = { key = default, label = label, tooltip = tooltip }
      function option:getValue() return self.key end
      options[id] = option
      return option
    end
  function page:addKeyBind(id, label, key)
    local option = { key = key }
    function option:getValue() return self.key end
    function option:setValue(value) self.key = value end
    options[id] = option
    return option
  end
  function page:addComboBox(id, label, tooltip)
    local option = { selected = 1, values = {} }
    function option:addItem(name, selected)
      self.values[#self.values + 1] = name
      if selected then self.selected = #self.values end
    end
    function option:getValue() return self.selected end
    function option:setValue(value) self.selected = value end
    options[id] = option
    return option
  end
  return page
end } }
local function list(values)
  return {
    values = values,
    size = function(self) return #self.values end,
    get = function(self, index) return self.values[index + 1] end,
    getItemByIndex = function(self, index) return self.values[index + 1] end,
  }
end
local function container(values)
  local result = { items = values or {} }
  for _, item in ipairs(result.items) do item.parent = result end
  function result:getItems() return list(self.items) end
  function result:contains(item)
    for _, candidate in ipairs(self.items) do if candidate == item then return true end end
    return false
  end
  function result:AddItem(item)
    self.items[#self.items + 1] = item
    item.parent = self
    return item
  end
  function result:Remove(item)
    for index = #self.items, 1, -1 do
      if self.items[index] == item then
        table.remove(self.items, index)
        item.parent = nil
      end
    end
  end
  return result
end
local nextWeaponId = 0
local function weapon(fullType, perk, condition, ranged)
  nextWeaponId = nextWeaponId + 1
  local result = {
    fullType = fullType, perk = perk, condition = condition,
    id = nextWeaponId, isWeapon = true, ranged = ranged == true,
  }
  function result:getFullType() return self.fullType end
  function result:getPerk() return self.perk end
  function result:getCondition() return self.condition end
  function result:isBroken() return self.condition <= 0 end
  function result:isRanged() return self.ranged end
  function result:getDisplayName() return self.fullType end
  function result:getID() return self.id end
  function result:getContainer() return self.parent end
  function result:isTwoHandWeapon() return false end
  function result:isRequiresEquippedBothHands() return false end
  return result
end
local function bag(values, name)
  local result = { isContainer = true, inventory = container(values), name = name or "Mochila" }
  function result:getInventory() return self.inventory end
  function result:getDisplayName() return self.name end
  return result
end
local broken = weapon("Base.KitchenKnife", "SmallBlade", 0)
local sameInBag = weapon("Base.KitchenKnife", "SmallBlade", 10)
local otherClassInWornBag = weapon("Base.HandAxe", "Axe", 10)
local ranged = weapon("Base.Pistol", "Aiming", 10, true)
local nestedBag = bag({ sameInBag }, "Mochila de campo")
local carriedRoot = container({ broken, nestedBag, ranged })
nestedBag.parent = carriedRoot
sameInBag.parent = nestedBag.inventory
local wornBag = bag({ otherClassInWornBag }, "Mochila equipada")
otherClassInWornBag.parent = wornBag.inventory
local worn = list({ wornBag })
local player = {
  inventory = carriedRoot, worn = worn, primary = broken, playerNum = 0,
}
function player:getInventory() return self.inventory end
function player:getWornItems() return self.worn end
function player:getPrimaryHandItem() return self.primary end
function player:getSecondaryHandItem() return nil end
function player:getPlayerNum() return self.playerNum end
function player:isDead() return false end
function player:isAttacking() return false end
getSpecificPlayer = function(number) return number == 0 and player or nil end
instanceof = function(item, class)
  if class == "HandWeapon" then return item.isWeapon == true end
  if class == "InventoryContainer" then return item.isContainer == true end
  return false
end
local queues = {}
ISTimedActionQueue = {
  add = function(action)
    local queue = queues[action.character]
    if not queue then queue = { character = action.character, queue = {} }; queues[action.character] = queue end
    queue.queue[#queue.queue + 1] = action
    queued[#queued + 1] = action
  end,
  resetQueue = function(queue) queue.queue = {} end,
  getTimedActionQueue = function(character) return queues[character] end,
}
require = function(name)
  if name == "TimedActions/ISTimedActionQueue" then return ISTimedActionQueue end
  return {}
end
ISInventoryPaneContextMenu = {
  equipWeapon = function(item, primary, bothHands, playerNumber)
    local action = {
      character = player, item = item, primary = primary,
      bothHands = bothHands, playerNumber = playerNumber,
      stopOnWalk = false, stopOnRun = true, stopOnAim = false,
    }
    ISTimedActionQueue.add(action)
  end,
}

${luaSource}

local api = ChilaSedaAutoEquipBrokenWeapon
assert(api and api.findReplacement and api.onWeaponHit and api.onKeyStartPressed)
assert(options.sameWeaponKey and options.otherClassKey, "only replacement and container-selector keys should be registered")
assert(options.weaponShortcutModifier and options.weaponShortcutModifier:getValue() == 1, "one shared Ctrl modifier should be the default")
assert(#options.weaponShortcutModifier.values == 7, "the shared modifier should offer the existing modifier choices")
assert(options.otherClassModifier == nil and options.switchWeaponKey == nil and options.sameTypeWeaponKey == nil, "extra action bindings should not be registered")
local beforeRetiredHotkeys = #eaten
keyState[Keyboard.KEY_LMENU] = true
api.onKeyStartPressed(Keyboard.KEY_A)
api.onKeyStartPressed(Keyboard.KEY_S)
keyState[Keyboard.KEY_LMENU] = false
assert(#eaten == beforeRetiredHotkeys, "retired Alt+A and Alt+S actions must not consume keys")
local beforeForeignKeySequence = #eaten
api.onKeyStartPressed(Keyboard.KEY_Q)
api.onKeyStartPressed(Keyboard.KEY_A)
api.onKeyStartPressed(Keyboard.KEY_S)
assert(#eaten == beforeForeignKeySequence and #queued == 0,
  "an unrelated key followed by A/S without Ctrl must not activate or consume either shortcut")
keyState[Keyboard.KEY_LCONTROL] = true
local eatenBeforeNoContext = #eaten
api.onKeyStartPressed(Keyboard.KEY_A)
assert(#eaten == eatenBeforeNoContext and #queued == 0,
  "Ctrl+A without an eligible broken weapon must neither consume the key nor start replacement")
keyState[Keyboard.KEY_LCONTROL] = false
local brokenInsideBag = weapon("Base.Axe", "Axe", 0)
nestedBag.inventory:AddItem(brokenInsideBag)
api.onWeaponHit(player, brokenInsideBag)
keyState[Keyboard.KEY_LCONTROL] = true
api.onKeyStartPressed(Keyboard.KEY_A)
assert(#eaten == eatenBeforeNoContext and #queued == 0,
  "an unheld broken weapon inside a nested bag must not start automatic replacement")
keyState[Keyboard.KEY_LCONTROL] = false
assert(options.deleteBrokenWeapon and options.deleteBrokenWeapon:getValue() == true,
  "broken melee deletion should be enabled in Mod Options by default")
assert(options.weaponSelectionTrace and options.weaponSelectionTrace:getValue() == true,
  "weapon selection diagnostics should be available as a Mod Options checkbox")
options.weaponSelectionTrace.key = false
api.applyOptions()
local selectionTraceStart = #traces
assert(api.openWeaponSelector(player, nil), "the selector should remain available when diagnostics are off")
local sawDisabledSelectionTrace = false
for index = selectionTraceStart + 1, #traces do
  if traces[index]:find("] selection ", 1, true) then sawDisabledSelectionTrace = true end
end
assert(not sawDisabledSelectionTrace,
  "disabling the Mod Options checkbox must silence selector-specific diagnostics")
options.weaponSelectionTrace.key = true
api.applyOptions()
selectionTraceStart = #traces
assert(api.openWeaponSelector(player, nil), "the selector should remain available when diagnostics are on")
local sawEnabledSelectionTrace = false
for index = selectionTraceStart + 1, #traces do
  if traces[index]:find("] selection selector result=opened", 1, true) then sawEnabledSelectionTrace = true end
end
assert(sawEnabledSelectionTrace,
  "enabling the Mod Options checkbox must restore selector-specific diagnostics")
local pendingWeapon = weapon("Base.HuntingKnife", "SmallBlade", 8)
Events.OnWeaponHitXp.handlers[1](player, pendingWeapon)
Events.OnPlayerUpdate.handlers[1](player)
Events.OnPlayerUpdate.handlers[1](player)
assert(#output == 0 and #protectedNotices == 0, "a healthy weapon must not create a broken notice")

Events.OnWeaponHitXp.handlers[1](player, broken)
Events.OnPlayerUpdate.handlers[1](player)
assert(#protectedNotices == 1 and #output == 0
    and protectedNotices[1].text:find("Ctrl+A", 1, true)
    and protectedNotices[1].text:find("Ctrl+S", 1, true),
  "a broken melee weapon must show the two configured choices")
assert(protectedNotices[1].source == "AutoEquipBrokenWeapon"
    and protectedNotices[1].color.r == 1
    and protectedNotices[1].color.g > 0.85 and protectedNotices[1].color.g < 0.88,
  "the broken-weapon prompt must use the protected Viewpoint Halo route and keep its color")

keyState[Keyboard.KEY_LCONTROL] = true
api.onKeyStartPressed(Keyboard.KEY_A)
assert(eaten[#eaten] == Keyboard.KEY_A, "Ctrl+A must consume the base key press")
assert(queued[#queued] and queued[#queued].item == sameInBag, "same-type search must reach a carried backpack")
assert(queued[#queued].primary == true and queued[#queued].playerNumber == 0,
  "replacement must use vanilla primary-hand equip flow")
assert(queued[#queued].stopOnRun == false,
  "running must not cancel the queued replacement equip action")
assert(carriedRoot:contains(broken) and broken.parent == carriedRoot,
  "the broken weapon must stay in inventory until the replacement is equipped")
local firstQueue = queues[player]
local queuedBeforeRepeat = #queued
api.onKeyStartPressed(Keyboard.KEY_A)
assert(#queued == queuedBeforeRepeat,
  "repeated Ctrl+A must not enqueue duplicate replacement actions")
ISTimedActionQueue.resetQueue(firstQueue)
Events.OnTick.handlers[1]()
assert(#queued == queuedBeforeRepeat,
  "the queue reset must wait one tick before resuming")
Events.OnTick.handlers[1]()
assert(#queued == queuedBeforeRepeat + 1 and queued[#queued].item == sameInBag,
  "an interrupted same-type replacement must be automatically re-queued")
player.primary = sameInBag
firstQueue.queue = {}
Events.OnTick.handlers[1]()
assert(not carriedRoot:contains(broken) and broken.parent == nil,
  "the broken weapon should only be removed after the replacement reaches a hand")
assert(api.pendingEquipRequests[player] == nil,
  "successful completion must clear the pending replacement request")
assert(table.concat(traces, "\\n"):find("broken-weapon result=removed", 1, true),
  "successful deletion should be logged")

local anotherBroken = weapon("Base.KitchenKnife", "SmallBlade", 0)
carriedRoot:AddItem(anotherBroken)
player.primary = anotherBroken
options.deleteBrokenWeapon.key = false
api.applyOptions()
assert(options.deleteBrokenWeapon:getValue() == false,
  "the Mod Options value should remain false when settings are reapplied")
Events.OnGameStart.handlers[1]()
assert(options.deleteBrokenWeapon:getValue() == false,
  "a game-start settings reload should preserve the saved false tickbox")
Events.OnWeaponHitXp.handlers[1](player, anotherBroken)
Events.OnPlayerUpdate.handlers[1](player)
local queuedBeforeSelector = #queued
api.onKeyStartPressed(Keyboard.KEY_S)
assert(#queued == queuedBeforeSelector and currentContext and currentContext.player == 0
    and currentContext.x == 420 and currentContext.y == 240,
  "Ctrl+S must open a native selector at the cursor instead of choosing by array order")
local function optionNamed(menu, fragment)
  for _, option in ipairs(menu and menu.options or {}) do
    if option.name:find(fragment, 1, true) then return option end
  end
end
local bagOption = optionNamed(currentContext, "Mochila de campo")
assert(bagOption and bagOption.submenu,
  "the selector must ask for a container before listing its weapons")
local selectedSameType = optionNamed(bagOption.submenu, "Base.KitchenKnife")
assert(selectedSameType and selectedSameType.onSelect,
  "the nested backpack submenu must expose its same-type melee weapon")
selectedSameType.onSelect(selectedSameType.target, selectedSameType.param1,
  selectedSameType.param2, selectedSameType.param3)
assert(queued[#queued].item == sameInBag,
  "choosing a weapon from a backpack must queue that exact weapon")
assert(carriedRoot:contains(anotherBroken),
  "the disabled option must keep the broken melee item while Ctrl+S selection is pending")
player.primary = sameInBag
queues[player].queue = {}
Events.OnTick.handlers[1]()
assert(carriedRoot:contains(anotherBroken),
  "the disabled option must preserve the broken weapon after manual equip completion")
assert(table.concat(traces, "\\n"):find("broken-weapon result=retained reason=option-disabled", 1, true),
  "retaining the broken item should be logged after the selected replacement equips")

keyState[Keyboard.KEY_LMENU] = false

options.sameWeaponKey.key = Keyboard.KEY_B
options.otherClassKey.key = Keyboard.KEY_V
options.deleteBrokenWeapon.key = true
api.applyOptions()
keyState[Keyboard.KEY_LCONTROL] = false
local countBeforeUnmodified = #queued
api.onKeyStartPressed(Keyboard.KEY_B)
assert(#queued == countBeforeUnmodified and eaten[#eaten] == Keyboard.KEY_S,
  "an unmodified configured key must not activate or be consumed")
player.primary = anotherBroken
local thirdBroken = weapon("Base.HuntingKnife", "SmallBlade", 0)
carriedRoot:AddItem(thirdBroken)
Events.OnWeaponHitXp.handlers[1](player, thirdBroken)
Events.OnPlayerUpdate.handlers[1](player)
keyState[Keyboard.KEY_LCONTROL] = true
api.onKeyStartPressed(Keyboard.KEY_V)
assert(eaten[#eaten] == Keyboard.KEY_V and currentContext,
  "reconfigured Ctrl+V must be consumed and open the weapon selector")
local wornOption = optionNamed(currentContext, "Mochila equipada")
assert(wornOption and wornOption.submenu,
  "the selector must include weapons in worn backpacks")
local wornWeaponOption = optionNamed(wornOption.submenu, "Base.HandAxe")
assert(wornWeaponOption and wornWeaponOption.onSelect,
  "the worn-backpack submenu must expose its melee weapon")
wornWeaponOption.onSelect(wornWeaponOption.target, wornWeaponOption.param1,
  wornWeaponOption.param2, wornWeaponOption.param3)
assert(queued[#queued].item == otherClassInWornBag,
  "selecting from a worn backpack must queue the chosen weapon")
assert(carriedRoot:contains(thirdBroken),
  "the broken weapon must stay in inventory while the reconfigured manual selection is pending")
player.primary = otherClassInWornBag
queues[player].queue = {}
Events.OnTick.handlers[1]()
assert(not carriedRoot:contains(thirdBroken),
  "re-enabling the delete option must remove the next broken weapon after equip completion")

keyState[Keyboard.KEY_LSHIFT] = true
local countBeforeExtraModifier = #queued
api.onKeyStartPressed(Keyboard.KEY_B)
assert(#queued == countBeforeExtraModifier, "Ctrl+Shift must not masquerade as the exact Ctrl chord")

keyState[Keyboard.KEY_LSHIFT] = false
keyState[Keyboard.KEY_LCONTROL] = false
options.weaponShortcutModifier.selected = 3
api.applyOptions()
local configurableBroken = weapon("Base.KitchenKnife", "SmallBlade", 0)
carriedRoot:AddItem(configurableBroken)
Events.OnWeaponHitXp.handlers[1](player, configurableBroken)
Events.OnPlayerUpdate.handlers[1](player)
assert(protectedNotices[#protectedNotices].text:find("Shift+B", 1, true),
  "the broken-weapon notice must show the configured modifier and key")
local countBeforeConfiguredChord = #queued
keyState[Keyboard.KEY_LSHIFT] = true
api.onKeyStartPressed(Keyboard.KEY_B)
assert(#queued == countBeforeConfiguredChord + 1 and eaten[#eaten] == Keyboard.KEY_B,
  "a customized Shift+B binding must activate and consume its base key")
keyState[Keyboard.KEY_LSHIFT] = false
player.primary = queued[#queued].item
queues[player].queue = {}
Events.OnTick.handlers[1]()

options.otherClassKey.key = Keyboard.KEY_B
options.weaponShortcutModifier.selected = 3
api.applyOptions()
assert(options.otherClassKey:getValue() ~= Keyboard.KEY_B,
  "a duplicate configured chord must be moved to a free default binding")
assert(table.concat(traces, "\\n"):find("settings fallback=duplicate-chord", 1, true),
  "duplicate shortcut fallback must be logged")
options.otherClassKey.key = Keyboard.KEY_V
options.weaponShortcutModifier.selected = 1
api.applyOptions()

assert(traces[1]:find("settings result=ready", 1, true), "settings load must be traced")
assert(table.concat(traces, "\\n"):find("inventory-scan root=true worn=true", 1, true),
  "inventory search source and outcome must be traced")

ChilaSeda_ViewpointHaloNotifications = nil
local fallbackBroken = weapon("Base.Axe", "Axe", 0)
carriedRoot:AddItem(fallbackBroken)
player.primary = fallbackBroken
Events.OnWeaponHitXp.handlers[1](player, fallbackBroken)
assert(output[#output] and output[#output]:find("Ctrl+B", 1, true),
  "the broken-weapon prompt must fall back to native Halo when Viewpoint is unavailable")
assert(table.concat(traces, "\\n"):find(
    "fallback protected-halo route=HaloTextHelper.addText reason=viewpoint-api-unavailable", 1, true),
  "the optional Viewpoint integration fallback must be traced")
`;
    fs.writeFileSync(contractPath, contract, "utf8");
    execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
