import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const pickupPath = path.join(
  modRoot,
  "42/media/lua/client/zzz_ChilaSeda_ViewpointNativeForagePickup.lua",
);
const pickup = fs.readFileSync(pickupPath, "utf8");
const optionsPath = path.join(
  modRoot,
  "42/media/lua/client/zzz_ChilaSeda_ViewpointNativeFogOptions.lua",
);
const options = fs.readFileSync(optionsPath, "utf8");
const translationPaths = ["EN", "ES", "ES_MX"].map((locale) =>
  path.join(modRoot, `42/media/lua/shared/Translate/${locale}/UI.json`),
);
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const vanillaForageIcon = fs.readFileSync(
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/Foraging/ISForageIcon.lua",
  "utf8",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("Alt+G uses vanilla walkAdj for close and farther forage pins", () => {
  assert.doesNotMatch(pickup, /directCloseForagePickup/);
  assert.match(pickup, /local oldWalkAdj = utilities and utilities\.walkAdj/);
  assert.match(pickup, /walkAdjCalls=/);
  assert.match(pickup, /event=isValid result=/);
  assert.match(pickup, /forageActionAlreadyQueued\(icon\)/);
  assert.match(pickup, /for _, timedQueue in pairs\(queues\) do/);
  assert.match(pickup, /MAX_PICKUP_LIFECYCLE_TRACE_LINES = 16/);
  assert.match(pickup, /event=complete-result/);
  assert.match(pickup, /action\.character ~= nil[\s\S]*?reason=character-null mode=vanilla fallback=queue-guard[\s\S]*?return nil/);
  assert.match(vanillaForageIcon, /function ISForageIcon:doForage[\s\S]*?luautils\.walkAdj\(self\.character, targetSquare\)[\s\S]*?ISTimedActionQueue\.add\(ISForageAction:new/);
  assert.match(pickup, /reason=already-queued/);
  assert.match(pickup, /target\.closeFallback and "proximity" or "crosshair"/);
  assert.match(pickup, /mode=vanilla/);
  assert.match(pickup, /MAX_PICKUP_TRACE_LINES = 128/);
  assert.match(pickup, /MAX_PICKUP_INPUT_TRACE_LINES = 64/);
  assert.match(pickup, /result=modifier-rejected keyCode=/);
  assert.match(pickup, /local function pickupShortcutEnabled\(\)[\s\S]*?~= false/);
  assert.match(pickup, /result=disabled fallback=passthrough/);
  assert.match(pickup, /if not pickupShortcutEnabled\(\) then return nil end/);
  assert.match(options, /local PICKUP_ENABLED_OPTION_ID = "nativeForagePickupEnabled"/);
  assert.match(options, /ChilaSedaViewpointNativeForagePickupEnabled = true/);
  assert.match(options, /page\.addTickBox, page, PICKUP_ENABLED_OPTION_ID[\s\S]*?true/);
  assert.match(options, /ChilaSedaViewpointNativeForagePickupEnabled = pickupEnabled/);
  assert.match(options, /pickupEnabledOption = option/);
  assert.match(pickup, /rejectedProjection=/);
  assert.match(pickup, /rejectedScreenError=/);
  assert.match(modInfo, /modversion=\d+\.\d+\.\d+/);
  assert.match(modInfo, /javaJarFile=media\/java\/client\/ChilaSedaViewpointHalo-\d+\.\d+\.\d+\.jar/);

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-forage-close-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);

    const prelude = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
local function makeEvent()
    local event = { callbacks = {} }
    event.Add = function(callback) event.callbacks[#event.callbacks + 1] = callback end
    return event
end
Events = { OnKeyStartPressed = makeEvent(), OnGameStart = makeEvent(), OnGameBoot = makeEvent() }
ISUIElement = {}
function ISUIElement:derive(name)
    local class = { Type = name }
    class.__index = class
    setmetatable(class, { __index = ISUIElement })
    return class
end
function ISUIElement.new(self)
    return setmetatable({}, self)
end
function ISUIElement:initialise() end
function ISUIElement:addToUIManager() end
function ISUIElement:removeFromUIManager() end
function ISUIElement:backMost() end
local calls = { doubleClick = 0, walkAdj = 0, queued = {}, actionData = nil, eaten = 0 }
local pages = {}
local function makeOption(value)
    return {
        value = value,
        getValue = function(self) return self.value end,
        addItem = function() end,
    }
end
local function storeOption(page, id, value)
    local option = makeOption(value)
    page.options[id] = option
    return option
end
PZAPI = { ModOptions = { create = function(_, id)
    local page = { options = {} }
    page.addTitle = function() end
    page.addSeparator = function() end
    page.addTickBox = function(self, optionId, _, defaultValue)
        return storeOption(self, optionId, defaultValue)
    end
    page.addComboBox = function(self, optionId)
        return storeOption(self, optionId, nil)
    end
    page.addSlider = function(self, optionId, _, _, _, _, defaultValue)
        return storeOption(self, optionId, defaultValue)
    end
    page.addKeyBind = function(self, optionId, _, defaultValue)
        return storeOption(self, optionId, defaultValue)
    end
    pages[id] = page
    return page
end } }
getTextOrNull = function() return nil end
getText = function(key) return key end
local liveQueue = { queue = {} }
local item = {
    getFullType = function() return "Base.Twig" end,
    getPoisonPower = function() return 0 end,
    getPoisonDetectionLevel = function() return 0 end,
}
local itemList = {
    size = function() return 1 end,
    get = function(_, index) assert(index == 0); return item end,
}
local container = { isItemAllowed = function() return true end }
local character = { getInventory = function() return container end, getSquare = function() return {} end }
local player = {
    getVehicle = function() return nil end,
    getInventory = function() return container end,
    getX = function() return 100 end,
    getY = function() return 100 end,
    getZ = function() return 0 end,
}
getSpecificPlayer = function() return player end
getPlayerInventory = function() return { inventory = container } end
isGamePaused = function() return false end
isCtrlKeyDown = function() return true end
getTexture = function(name) return name end
ChilaSedaViewpointNativeForagePickupKey = 34
TestModifierMatches = true
ChilaSedaViewpointNativeActionModifierMatches = function() return TestModifierMatches end
GameKeyboard = { eatKeyPress = function() calls.eaten = calls.eaten + 1 end }
ViewpointForage = { found = function()
    return { "vanilla-forage-pin", 10, 20, 0, "vanilla-texture", false, false, true, false }
end }
local icon = {
    iconClass = "forageIcon", iconID = 42, itemType = "Twig", itemObj = item,
    player = 0, character = character, itemList = itemList, square = {},
    xCoord = 100, yCoord = 100, zCoord = 0, distanceToPlayer = 1,
    identified = true, x = 0, y = 0,
    getIsSeen = function() return true end,
    getAlpha = function() return 1 end,
    getX = function(self) return self.x end,
    getY = function(self) return self.y end,
    getWidth = function() return 24 end,
    getHeight = function() return 24 end,
    setX = function(self, value) self.x = value end,
    setY = function(self, value) self.y = value end,
}
luautils = { walkAdj = function(actionCharacter, square)
    calls.walkAdj = calls.walkAdj + 1
    assert(actionCharacter == character and square == icon.square,
        "vanilla walkAdj should receive the selected character and forage square")
    if icon.distanceToPlayer > 1.6 then
        ISTimedActionQueue.add({ Type = "ISWalkToTimedAction", character = character })
    end
    return icon.walkAdjResult ~= false
end }
icon.onMouseDoubleClick = function(self)
    calls.doubleClick = calls.doubleClick + 1
    if not container:isItemAllowed(self.itemObj) then return end
    if luautils.walkAdj(self.character, self.square) then
        local data = { { type = self.itemObj:getFullType(), poisonPower = 0,
            poisonDetectionLevel = 0 } }
        calls.actionData = data
        ISTimedActionQueue.add(ISForageAction:new(self.character, self.iconID, data,
            container, self.itemType))
    end
end
local ratIcon = {
    iconID = "rat-world-pin", itemType = "Base.Dung_Rat", itemTexture = {},
    identified = true, renderItemTexture = true, texture = "rat-pin-texture",
    xCoord = 100, yCoord = 100, zCoord = 0,
    getIsSeen = function() return true end,
}
local unrelatedWorldIcon = {
    iconID = "unrelated-world-item", itemType = "Base.Twig", xCoord = 100, yCoord = 100, zCoord = 0,
    getIsSeen = function() return true end,
}
local ratIconOnOtherFloor = {
    iconID = "rat-on-other-floor", itemType = "Base.Dung_Rat", xCoord = 100, yCoord = 100, zCoord = 1,
    getIsSeen = function() return true end,
}
local manager = {
    isSearchMode = true,
    iconCategories = { forageIcon = true, worldObjectIcons = true },
    forageIcon = { icon },
    activeIcons = { [42] = icon },
    worldObjectIcons = { ratIcon, unrelatedWorldIcon, ratIconOnOtherFloor },
}
ISSearchManager = { getManager = function() return manager end }
local bridge = {
    active = function() return true end,
    prepareNativeForagePins = function() return true end,
    projectNativeForagePin = function() return true end,
    nativeForagePinScreenWidth = function() return 1600 end,
    nativeForagePinScreenHeight = function() return 900 end,
    nativeForagePinScreenX = function() return 800 end,
    nativeForagePinScreenY = function() return 450 end,
}
ChilaSedaViewpointFogJ = bridge
ISTimedActionQueue = {
    queues = {},
    add = function(action)
        calls.queued[#calls.queued + 1] = action
        liveQueue.queue[#liveQueue.queue + 1] = action
    end,
}
liveQueue.character = character
ISTimedActionQueue.queues[{}] = liveQueue
ISForageAction = {
    new = function(_, actionCharacter, _, itemData, targetContainer, _)
        calls.actionData = itemData
        assert(targetContainer == container, "selected inventory container should be used")
        return {
            Type = "ISForageAction", iconID = 42, character = actionCharacter,
            isValid = function() return true end,
            start = function() return true end,
            complete = function() return true end,
            perform = function() return true end,
            stop = function() return true end,
        }
    end,
}
instanceof = function(value, typeName) return value == item and typeName == "Food" end
require = function() return {} end
UIFont = { Small = "small" }
Keyboard = { KEY_G = 34, KEY_F6 = 64, KEY_LMENU = 56, isKeyDown = function(key) return key == 56 end }
`;
    const assertions = String.raw`
assert(#Events.OnGameBoot.callbacks == 1, "Viewpoint Mod Options should register at game boot")
Events.OnGameBoot.callbacks[1]()
ChilaSedaViewpointNativeActionModifierMatches = function() return TestModifierMatches end
local optionsPage = pages["ChilaSeda_Fix_Viewpoint_B42"]
assert(optionsPage ~= nil, "the Viewpoint options page should be created")
local pickupEnabledOption = optionsPage.options.nativeForagePickupEnabled
assert(pickupEnabledOption and pickupEnabledOption.value == true,
    "Alt+G pickup should remain enabled by default for existing players")
assert(ViewpointForage.chilaSedaRatDroppingsPinsWrapped == true,
    "the local patch should wrap Viewpoint's native pin provider")
local nativePins = ViewpointForage.found(player, 8)
assert(#nativePins == 18 and nativePins[1] == "vanilla-forage-pin",
    "native forage results must remain intact while the rat-dropping pin is appended")
assert(nativePins[10] == "rat-world-pin" and nativePins[11] == 100
        and nativePins[12] == 100 and nativePins[13] == 0,
    "seen Base.Dung_Rat world objects should enter Viewpoint's nine-field pin rows")
assert(nativePins[14] == "rat-pin-texture" and nativePins[17] == true
        and nativePins[18] == false,
    "the rat pin should retain its known texture and same-floor visible state")
for index = 1, #nativePins, 9 do
    assert(nativePins[index] ~= "unrelated-world-item",
        "unrelated world objects must not be added to Viewpoint's native pins")
    assert(nativePins[index] ~= "rat-on-other-floor",
        "unpointed rat droppings outside the visible floor and reach must stay hidden")
end
local keyHandler = Events.OnKeyStartPressed.callbacks[1]
assert(type(keyHandler) == "function", "Alt+G key handler should register")
keyHandler(34)
local sawAcceptedInput = false
for _, line in ipairs(logs) do
    if string.find(line, "result=accepted keyCode=34", 1, true) then sawAcceptedInput = true end
end
assert(sawAcceptedInput, "accepted Alt+G input should be recorded before pin selection: " .. table.concat(logs, " | "))
assert(calls.doubleClick == 1 and calls.walkAdj == 1,
    "close pin should use the vanilla callback and walkAdj check")
assert(#calls.queued == 1 and calls.queued[1].Type == "ISForageAction",
    "close pin should queue the forage action through vanilla walkAdj")
assert(calls.actionData[1].type == "Base.Twig", "vanilla item data should be preserved")
assert(calls.actionData[1].poisonPower == 0 and calls.actionData[1].poisonDetectionLevel == 0,
    "food poison metadata should be preserved")
assert(calls.eaten == 1,
    "default-on Alt+G should retain the existing key-consumption behavior")
assert(string.find(logs[#logs], "result=queued mode=vanilla", 1, true)
        and string.find(logs[#logs], "walkAdjCalls=1 walkAdj=true", 1, true),
    "close pickup should log the vanilla adjacency result")
local firstCloseAction = liveQueue.queue[1]
firstCloseAction.isValid(firstCloseAction)
firstCloseAction.start(firstCloseAction)
assert(firstCloseAction.complete(firstCloseAction) == true,
    "the instrumented vanilla completion method should preserve its return value")
local sawValid, sawCloseStart, sawCloseCompletion = false, false, false
for _, line in ipairs(logs) do
    if string.find(line, "event=isValid result=true mode=vanilla", 1, true) then sawValid = true end
    if string.find(line, "event=start mode=vanilla", 1, true) then sawCloseStart = true end
    if string.find(line, "event=complete-result result=true mode=vanilla", 1, true) then
        sawCloseCompletion = true
    end
end
assert(sawValid and sawCloseStart and sawCloseCompletion,
    "the bounded trace should distinguish validity, start, and successful completion")
local queuedBeforeDisabled = #calls.queued
local doubleClicksBeforeDisabled = calls.doubleClick
local eatenBeforeDisabled = calls.eaten
pickupEnabledOption.value = false
optionsPage.apply()
assert(ChilaSedaViewpointNativeForagePickupEnabled == false,
    "applying Mod Options should update the live pickup toggle")
keyHandler(34)
assert(#calls.queued == queuedBeforeDisabled and calls.doubleClick == doubleClicksBeforeDisabled,
    "disabled Alt+G must not select or queue a forage action")
assert(calls.eaten == eatenBeforeDisabled,
    "disabled Alt+G must pass the key through without consuming it")
assert(string.find(logs[#logs], "result=disabled fallback=passthrough", 1, true),
    "the disabled fallback should be visible in the bounded trace")
pickupEnabledOption.value = true
optionsPage.apply()
assert(ChilaSedaViewpointNativeForagePickupEnabled == true,
    "re-enabling the Mod Options switch should restore the pickup action")
keyHandler(34)
assert(calls.doubleClick == 1 and #calls.queued == 1,
    "repeating Alt+G must not enqueue the same close pin while its forage action is active")
assert(liveQueue.queue[1] == firstCloseAction,
    "the active close forage action must remain in the timed-action queue")
assert(string.find(logs[#logs], "result=suppressed reason=already-queued", 1, true),
    "a repeated close-pin shortcut should report the active-action guard")

icon.distanceToPlayer = 4
liveQueue.queue = {}
keyHandler(34)
assert(calls.doubleClick == 2 and calls.walkAdj == 2,
    "far pin should use the vanilla walkAdj callback")
assert(#calls.queued == 3 and calls.queued[3].Type == "ISForageAction"
        and calls.queued[2].Type == "ISWalkToTimedAction",
    "far pin should queue its vanilla walk action before ISForageAction")
assert(string.find(logs[#logs], "result=queued mode=vanilla", 1, true),
    "vanilla pickup outcome should be visible in bounded trace")
local firstVanillaAction = liveQueue.queue[2]
keyHandler(34)
assert(calls.doubleClick == 2 and #calls.queued == 3,
    "repeating Alt+G must not enqueue the same far pin while its forage action is active")
assert(liveQueue.queue[2] == firstVanillaAction,
    "the active vanilla forage action must remain in the timed-action queue")

icon.distanceToPlayer = 1
liveQueue.queue = {}
bridge.projectNativeForagePin = function() return false end
keyHandler(34)
assert(calls.doubleClick == 3 and calls.walkAdj == 3,
    "very close pin under Jill should not require a forward projection")
assert(#calls.queued == 4 and calls.queued[4].Type == "ISForageAction",
    "close pin outside the view should still pass through vanilla walkAdj")
assert(string.find(logs[#logs], "targeting=proximity", 1, true),
    "close fallback should log proximity target selection")

icon.walkAdjResult = false
liveQueue.queue = {}
local queueBeforeBlockedPath = #calls.queued
keyHandler(34)
assert(calls.doubleClick == 4 and calls.walkAdj == 4,
    "a close pin that vanilla cannot reach should still be checked by walkAdj")
assert(#calls.queued == queueBeforeBlockedPath,
    "an unreachable pin must not queue ISForageAction")
assert(string.find(logs[#logs], "result=not-queued mode=vanilla", 1, true)
        and string.find(logs[#logs], "walkAdj=false", 1, true),
    "an unreachable pin should record vanilla's failed adjacency result")
icon.walkAdjResult = nil

icon.distanceToPlayer = 4
liveQueue.queue = {}
bridge.projectNativeForagePin = function() return false end
keyHandler(34)
assert(string.find(logs[#logs], "result=no-target mode=aimed reason=no-pin-passed-target-filters", 1, true),
    "a pin rejected by projection should report a no-target result")
assert(string.find(logs[#logs], "rejectedProjection=1", 1, true),
    "the no-target summary should include projection rejection counts")
icon.distanceToPlayer = 1

for index = 1, 40 do keyHandler(34) end
local queuedBeforeRejectedModifier = #calls.queued
TestModifierMatches = false
keyHandler(34)
assert(#calls.queued == queuedBeforeRejectedModifier,
    "a mismatched modifier must not dispatch a forage action")
local sawModifierReject = false
for _, line in ipairs(logs) do
    if string.find(line, "result=modifier-rejected keyCode=34", 1, true) then
        sawModifierReject = true
    end
end
assert(sawModifierReject, "a rejected Alt+G chord should be recorded")
TestModifierMatches = true
manager.isSearchMode = false
keyHandler(34)
assert(string.find(logs[#logs], "result=no-target mode=aimed reason=search-mode-inactive", 1, true),
    "a valid shortcut outside search mode should report why it had no target")
assert(#logs <= 230, "input, attempt, world-pin and lifecycle diagnostics must stay bounded")
`;
    const luaPath = path.join(tempDir, "native-forage-close-contract.lua");
    fs.writeFileSync(luaPath, `${prelude}\n${pickup}\n${options}\n${assertions}`, "utf8");
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "ForageCalibrationKahluaContract", luaPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("forage prompt scanning is throttled while pickup input stays immediate", () => {
  assert.match(pickup, /local PROMPT_REFRESH_MS = 100/);
  assert.match(pickup, /self\.nextTargetUpdate = now \+ PROMPT_REFRESH_MS/);
  assert.match(pickup, /self\.target = pickupKeyName\(\) and aimedFindForPickup\(\) or nil/);
  assert.match(pickup, /local function pickupAimedFind\(\)[\s\S]*?local selected, diagnostic = aimedFindForPickup\(\)/);
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
});

test("forage pickup Mod Options labels are valid and have no duplicate keys", () => {
  const expected = {
    EN: [
      "Pick up pointed search finds with shortcut",
      "Enable Alt+G to pick up the pointed find. When disabled, the shortcut passes through to Viewpoint without picking it up.",
    ],
    ES: [
      "Recoger hallazgos apuntados con atajo",
      "Activa Alt+G para recoger el hallazgo apuntado. Si se desactiva, el atajo pasa a Viewpoint sin recogerlo.",
    ],
    ES_MX: [
      "Recoger hallazgos apuntados con atajo",
      "Activa Alt+G para recoger el hallazgo apuntado. Si se desactiva, el atajo pasa a Viewpoint sin recogerlo.",
    ],
  };
  for (const [index, filePath] of translationPaths.entries()) {
    const locale = ["EN", "ES", "ES_MX"][index];
    const source = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(source);
    const keys = [...source.matchAll(/"((?:\\.|[^"\\])*)"\s*:/g)].map((match) => match[1]);
    const duplicates = keys.filter((key, position) => keys.indexOf(key) !== position);
    assert.deepEqual(duplicates, [], `${locale} UI.json must not contain duplicate keys`);
    assert.equal(parsed.UI_ChilaSeda_ViewpointFix_ForagePickupEnabled, expected[locale][0]);
    assert.equal(parsed.UI_ChilaSeda_ViewpointFix_ForagePickupEnabledTooltip, expected[locale][1]);
  }
});
