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
  "42/media/lua/client/zzzzzzz_ChilaSeda_ViewpointCampfireMenus.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const viewpointRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/lua/client";
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const interactionSource = fs.readFileSync(path.join(viewpointRoot, "Viewpoint_Interact.lua"), "utf8");
const inputSource = fs.readFileSync(path.join(viewpointRoot, "Viewpoint_InvInput.lua"), "utf8");
const gridSource = fs.readFileSync(path.join(viewpointRoot, "Viewpoint_InvGrid.lua"), "utf8");
const campingSource = fs.readFileSync(
  path.join(gameRoot, "media/lua/shared/Camping/ISCampingMenu.lua"),
  "utf8",
);
const moveableSource = fs.readFileSync(path.join(gameRoot, "media/scripts/generated/items/moveable.txt"), "utf8");
const bbqSource = fs.readFileSync(path.join(gameRoot, "media/lua/client/ISUI/ISBBQMenu.lua"), "utf8");
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("Viewpoint routes campfire, fireplace and BBQ menus through native fire builders", () => {
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(interactionSource, /function ViewpointInteract\.build\(playerNum, worldobjects, sq\)/);
  assert.match(inputSource, /function Screen:onRightMouseUp\(x, y\)/);
  assert.match(gridSource, /hit\(self, x, y, w, m\.header, \{ kind = "header", section = s \}\)/);
  assert.match(campingSource, /ISCampingMenu\.doCampingMenu = function\(player, context, worldobjects, test\)/);
  assert.match(campingSource, /IGUI_BBQ_FuelAmount/);
  assert.match(bbqSource, /function ISBBQMenu\.OnFillWorldObjectContextMenu\(player, context, worldobjects, test\)/);
  assert.match(bbqSource, /object2:isFireInteractionObject\(\)/);
  assert.match(bbqSource, /bbq:getFuelAmount\(\)/);
  assert.match(bbqSource, /bbq:isPropaneBBQ\(\) and not bbq:hasPropaneTank\(\)/);
  assert.match(bbqSource, /ISCampingMenu\.doAddFuelOption\(bbqMenu, worldobjects, bbq:getFuelAmount\(\), fuelInfo, bbq, ISBBQAddFuel\)/);
  assert.match(lua, /ISCampingMenu\.doCampingMenu/);
  assert.match(lua, /ISBBQMenu\.OnFillWorldObjectContextMenu/);
  assert.match(lua, /fire-options=excluded/);
  assert.match(lua, /fuel-title result=shown/);
  assert.match(lua, /row-menu result=opened/);
  assert.match(lua, /MAX_TRACE_LINES = 32/);
  assert.match(lua, /menu-order result=updated/);
  assert.match(lua, /optionNameForItem\(option\)/);
  assert.ok(lua.includes("WOOD_FUEL_TYPES"));
  assert.ok(lua.includes("Base.Splinters"));
  assert.ok(lua.includes("Base.Twigs"));
  assert.ok(lua.includes('local prefix = "Tomar"'));
  assert.ok(lua.includes('return prefix .. ": " .. tostring(name)'));
  assert.ok(moveableSource.includes("item TentBlue"));
  assert.ok(moveableSource.includes("WorldObjectSprite = camping_04_32"));
  assert.match(lua, /option\.name ~= shortName then option\.name = shortName/);
  assert.match(lua, /local isFuelRoot = string\.find\(group, "combustible"/);
  assert.ok(lua.includes("if a.wood ~= b.wood then return a.wood"));
  assert.ok(lua.includes("if a.weight ~= b.weight then return a.weight > b.weight"));

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-campfire-menu-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const classpath = `${tempDir};${gameJar}`;
    const java = path.join(jdkBin, "java.exe");
    const javap = path.join(jdkBin, "javap.exe");
    const barbecueApi = execFileSync(javap, ["-classpath", gameJar, "zombie.iso.objects.IsoBarbecue"], { encoding: "utf8" });
    const fireplaceApi = execFileSync(javap, ["-classpath", gameJar, "zombie.iso.objects.IsoFireplace"], { encoding: "utf8" });
    const stoveApi = execFileSync(javap, ["-classpath", gameJar, "zombie.iso.objects.IsoStove"], { encoding: "utf8" });
    const isoObjectApi = execFileSync(javap, ["-classpath", gameJar, "zombie.iso.IsoObject"], { encoding: "utf8" });
    assert.match(barbecueApi, /getFuelAmount\(\)/);
    assert.match(barbecueApi, /isPropaneBBQ\(\)/);
    assert.match(barbecueApi, /hasPropaneTank\(\)/);
    assert.match(fireplaceApi, /getFuelAmount\(\)/);
    assert.match(isoObjectApi, /isFireInteractionObject\(\)/);
    assert.doesNotMatch(stoveApi, /getFuelAmount\(\)/, "powered IsoStove timer is not fuel remaining");
    execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", luaPath, "--compile-only"],
      { cwd: path.dirname(gameJar) },
    );

    const fixture = String.raw`
local logs = {}
print = function(message) table.insert(logs, tostring(message)) end
local campfireCalls, bbqCalls = 0, 0
local fireObject, square = {}, {}
local bbqObject = { fuelAmount = 145, lit = false, propane = false, tank = false }
local bbqSquare, electricSquare, unsupportedSquare = {}, {}, {}
local electricStove, unsupportedFire = {}, {}
local campfire = { fuelAmt = 90, isLit = false }
function fireObject:getSquare() return square end
function fireObject:getTileName() return "Campfire" end
function campfire:getIsoObject() return fireObject end
function bbqObject:getSquare() return bbqSquare end
function bbqObject:getTileName() return "Fireplace" end
function bbqObject:isFireInteractionObject() return true end
function bbqObject:getFuelAmount() return self.fuelAmount end
function bbqObject:isLit() return self.lit end
function bbqObject:isSmouldering() return false end
function bbqObject:isPropaneBBQ() return self.propane end
function bbqObject:hasPropaneTank() return self.tank end
function electricStove:getSquare() return electricSquare end
function electricStove:getTileName() return "Stove" end
function electricStove:isFireInteractionObject() return false end
function electricStove:getFuelAmount() error("powered stove has no fuel API") end
function unsupportedFire:getSquare() return unsupportedSquare end
function unsupportedFire:getTileName() return "Unsupported fire" end
function unsupportedFire:isFireInteractionObject() return true end
function unsupportedFire:getFuelAmount() error("fuel getter unavailable") end
local submenu, bbqSubmenu = { numOptions = 8, options = {}, submenus = {} }, { numOptions = 2, options = {}, submenus = {} }
local fuelSubmenu = { numOptions = 6, options = {} }
local bbqFuelSubmenu = { numOptions = 2, options = {} }
local lightingSubmenu = { numOptions = 2, options = {} }
function submenu:getSubMenu(index) return self.submenus[index] end
function bbqSubmenu:getSubMenu(index) return self.submenus[index] end
local fireCallbacks = {}
local lightItem = { name = "Papel" }
function lightItem:getName() return self.name end
local lightOption = { itemForTexture = lightItem }
local heavyFuel = { name = "Tronco", weight = 6, type = "Log" }
function heavyFuel:getName() return self.name end
function heavyFuel:getActualWeight() return self.weight end
function heavyFuel:getFullType() return "Base." .. self.type end
function heavyFuel:getType() return self.type end
local lightFuel = { name = "Rama", weight = 2, type = "TreeBranch" }
function lightFuel:getName() return self.name end
function lightFuel:getActualWeight() return self.weight end
function lightFuel:getFullType() return "Base." .. self.type end
function lightFuel:getType() return self.type end
local splintersFuel = { name = "Astillas de madera", weight = 1.5, type = "Splinters" }
function splintersFuel:getName() return self.name end
function splintersFuel:getActualWeight() return self.weight end
function splintersFuel:getFullType() return "Base." .. self.type end
function splintersFuel:getType() return self.type end
local twigsFuel = { name = "Ramitas", weight = 0.25, type = "Twigs" }
function twigsFuel:getName() return self.name end
function twigsFuel:getActualWeight() return self.weight end
function twigsFuel:getFullType() return "Base." .. self.type end
function twigsFuel:getType() return self.type end
local heavyPaperFuel = { name = "Papel", weight = 10, type = "Paper" }
function heavyPaperFuel:getName() return self.name end
function heavyPaperFuel:getActualWeight() return self.weight end
function heavyPaperFuel:getFullType() return "Base." .. self.type end
function heavyPaperFuel:getType() return self.type end
local takeableItem = { name = "Agua contaminada (Olla)" }
function takeableItem:getName() return self.name end
local takeableOption = { name = "Agua contaminada (Olla)", itemForTexture = takeableItem }
local function newMenu()
    local menu = { numOptions = 1, options = {}, submenus = {} }
    function menu:getSubMenu(index) return self.submenus[index] end
    function menu:addOption(name, target, callback)
        local index = self.numOptions
        local option = { name = name, target = target, onSelect = callback }
        self.options[index] = option
        self.numOptions = index + 1
        return option
    end
    function menu:addSubMenu(option, child)
        local index = #self.submenus + 1
        option.subOption = index
        self.submenus[index] = child
    end
    return menu
end
local worldMenu, openedMenu = newMenu(), nil
local function addVanillaOptions(playerNum, context, objects, test)
    assert(playerNum == 0 and objects[1] == fireObject and test == false)
    campfireCalls = campfireCalls + 1
    context.options[context.numOptions] = { name = "Campfire", subOption = 1 }
    context.numOptions = context.numOptions + 1
    context.submenus[1] = submenu
    submenu.options[1] = { name = "Informacion", onSelect = ISCampingMenu.onDisplayInfo }
    submenu.options[2] = { name = "Apagar", onSelect = ISCampingMenu.onPutOutCampfire }
    submenu.options[3] = { name = "Recoger", onSelect = ISCampingMenu.onRemoveCampfire }
    submenu.options[4] = { name = "Otra accion", onSelect = fireCallbacks.other }
    submenu.options[5] = { name = "Encender fogata", subOption = 2 }
    submenu.submenus[2] = lightingSubmenu
    submenu.options[6] = { name = "AÃ±adir combustible", subOption = 1 }
    submenu.submenus[1] = fuelSubmenu
    fuelSubmenu.options[1] = { name = "Rama", itemForTexture = lightFuel, onSelect = ISCampingMenu.onAddFuel }
    fuelSubmenu.options[2] = { name = "Tronco", itemForTexture = heavyFuel, onSelect = ISCampingMenu.onAddFuel }
    fuelSubmenu.options[3] = { name = "Astillas de madera", itemForTexture = splintersFuel, onSelect = ISCampingMenu.onAddFuel }
    fuelSubmenu.options[4] = { name = "Ramitas", itemForTexture = twigsFuel, onSelect = ISCampingMenu.onAddFuel }
    fuelSubmenu.options[5] = { name = "Papel", itemForTexture = heavyPaperFuel, onSelect = ISCampingMenu.onAddFuel }
    submenu.options[7] = takeableOption
    lightingSubmenu.options[1] = { name = "Encender fuego: Papel + Cerillas", itemForTexture = lightItem,
        onSelect = ISCampingMenu.onLightFromKindle }
    return true
end
ISCampingMenu = {
    onDisplayInfo = function() end,
    onPutOutCampfire = function() end,
    onRemoveCampfire = function() end,
    onLightFromPetrol = function() end,
    onLightFromLiterature = function() end,
    onLightFromKindle = function() end,
    onAddFuel = function() end,
    onAddMultipleFuel = function() end,
    onAddAllFuel = function() end,
    timeString = function(minutes) return tostring(minutes) .. " min" end,
    doCampingMenu = addVanillaOptions,
}
fireCallbacks.other = function() end
ISBBQMenu = {
    onDisplayInfo = function() end,
    OnFillWorldObjectContextMenu = function(playerNum, context, objects, test)
        assert(playerNum == 0 and objects[1] == bbqObject and test == false)
        bbqCalls = bbqCalls + 1
        local root = context:addOption("Fireplace", objects, nil)
        context:addSubMenu(root, bbqSubmenu)
        bbqSubmenu.options[1] = { onSelect = ISBBQMenu.onDisplayInfo }
        bbqSubmenu.options[2] = { name = "AÃ±adir combustible", subOption = 1 }
        bbqSubmenu.numOptions = 3
        bbqSubmenu.submenus[1] = bbqFuelSubmenu
        bbqFuelSubmenu.options[1] = { name = "Tronco", itemForTexture = heavyFuel,
            onSelect = ISCampingMenu.onAddFuel }
    end,
}
CCampfireSystem = { instance = { getLuaObjectOnSquare = function(self, value)
    if value == square then return campfire end
    return nil
end } }
getText = function(key, value)
    if key == "IGUI_invpage_Loot_all" then return "Tomar todo" end
    return "ES:" .. key .. (value and (" " .. tostring(value)) or "")
end
ISToolTip = {}
function ISToolTip:new()
    local tip = {}
    function tip:initialise() end
    function tip:setVisible(value) self.visible = value end
    return tip
end
ViewpointInteract = {
    build = function(playerNum, objects, targetSquare)
        assert(playerNum == 0 and objects[1]:getSquare() == targetSquare)
        return true, worldMenu
    end,
}
local waterObject = {}
ViewpointGround = { harvest = function(player, targetSquare)
    return ViewpointInteract.build(0, { fireObject, waterObject }, targetSquare)
end }
ViewpointInvGrid = { header = function(self, ui, section) self.renderedTitle = section.title end }
ViewpointInvScreen = {
    track = function(self) self:noteTip(nil); return "tracked" end,
    onRightMouseUp = function(self) self.originalCalls = (self.originalCalls or 0) + 1; return "original" end,
}
ISContextMenu = { get = function(playerNum, x, y)
    assert(playerNum == 0)
    openedMenu = newMenu()
    openedMenu.x, openedMenu.y = x, y
    return openedMenu
end }
` + lua + String.raw`
local ok, context = ViewpointInteract.build(0, { fireObject }, square)
assert(ok and context == worldMenu)
assert(campfireCalls == 1, "world menu should add native campfire actions")
assert(worldMenu.options[1].name == "Campfire")
assert(submenu.options[1].toolTip.description == "ES:IGUI_BBQ_FuelAmount 90 min (ES:IGUI_Fireplace_Unlit)")
assert(submenu.options[1].onSelect == ISCampingMenu.onDisplayInfo, "fuel info must stay first")
assert(submenu.options[2].onSelect == ISCampingMenu.onPutOutCampfire, "putting the fire out follows fuel info")
assert(submenu.options[3].onSelect == ISCampingMenu.onRemoveCampfire, "picking the fire up follows put out")
assert(submenu.options[5].name == "Encender" and lightingSubmenu.options[1].name == "Papel",
    "lighting labels should split the short verb group from the item represented by its icon")
assert(submenu.options[5].name .. ": " .. lightingSubmenu.options[1].name == "Encender: Papel",
    "the flattened Viewpoint lighting action should use the concise fire-action format")
assert(fuelSubmenu.options[1].itemForTexture == heavyFuel and fuelSubmenu.options[2].itemForTexture == lightFuel
    and fuelSubmenu.options[3].itemForTexture == splintersFuel and fuelSubmenu.options[4].itemForTexture == twigsFuel
    and fuelSubmenu.options[5].itemForTexture == heavyPaperFuel,
    "wood fuels must lead by descending weight, then non-wood fuels by descending weight")
assert(submenu.options[6].name == "AÃ±adir", "the fuel group should contribute only a short verb to Viewpoint")
assert(submenu.options[6].name .. ": " .. fuelSubmenu.options[1].name == "AÃ±adir: Tronco",
    "the submenu label composition should be tested from the short group and item")
assert(fuelSubmenu.options[1].name == "Tronco" and fuelSubmenu.options[2].name == "Rama",
    "fuel actions should contribute only the material name; Viewpoint supplies the verb")
assert(takeableOption.name == "Tomar: Agua contaminada (Olla)",
    "item-only rows in the fire context menu must be labeled as take actions: " .. tostring(takeableOption.name))

ViewpointInteract.build(0, { fireObject }, square)
assert(campfireCalls == 1, "an existing native fire submenu must not be duplicated")

local beforeGroundFireCalls = campfireCalls
local groundResult = ViewpointGround.harvest({}, square)
assert(campfireCalls == beforeGroundFireCalls,
    "ground/tile menus must not receive fire actions from another object on the same square")
assert(groundResult == true, "the ground harvest return value should be preserved")

ViewpointInteract.build(0, { bbqObject }, bbqSquare)
assert(bbqCalls == 1, "fireplace menu should use the vanilla BBQ/fireplace builder")
assert(worldMenu.options[2].name == "Fireplace")
assert(bbqSubmenu.options[1].toolTip.description == "ES:IGUI_BBQ_FuelAmount 145 min (ES:IGUI_Fireplace_Unlit)")
assert(bbqSubmenu.options[2].name == "AÃ±adir", "the BBQ fuel group should shorten to its action verb")
assert(bbqFuelSubmenu.options[1].name == "Tronco", "the BBQ fuel action should retain the native item name")
assert(bbqFuelSubmenu.options[1].itemForTexture == heavyFuel
    and bbqFuelSubmenu.options[1].onSelect == ISCampingMenu.onAddFuel,
    "the BBQ fuel row should keep its native icon item and callback")
assert(bbqSubmenu.options[2].name .. ": " .. bbqFuelSubmenu.options[1].name == "AÃ±adir: Tronco",
    "the flattened Viewpoint BBQ action should match the concise fire-action format")
ViewpointInteract.build(0, { bbqObject }, bbqSquare)
assert(bbqCalls == 1, "an existing native fireplace submenu must not be duplicated")

local campfireSection = { title = "Hoguera", container = { getParent = function() return fireObject end } }
local grid = {}
ViewpointInvGrid.header(grid, nil, campfireSection, {}, 0, 0, 100, {})
assert(grid.renderedTitle == "Hoguera (90 min)")
assert(campfireSection.title == "Hoguera", "the shared section title must be restored after drawing")

local bbqSection = { title = "Chimenea", container = { getParent = function() return bbqObject end } }
ViewpointInvGrid.header(grid, nil, bbqSection, {}, 0, 0, 100, {})
assert(grid.renderedTitle == "Chimenea (145 min)", "fire-interaction objects should show remaining fuel")
local screen = {
    up = true,
    hit = function() return { kind = "header", section = bbqSection } end,
    getAbsoluteX = function() return 100 end,
    getAbsoluteY = function() return 200 end,
    noteTip = function(self, text) self.note = text end,
    hover = { kind = "header", section = bbqSection },
}
assert(ViewpointInvScreen.track(screen) == "tracked")
assert(string.find(screen.note, "145 min", 1, true), "hover tooltip should show remaining fireplace fuel")
assert(string.find(screen.note, "Unlit", 1, true), "tooltip should show fire state")
assert(ViewpointInvScreen.onRightMouseUp(screen, 10, 20) == true)
assert(bbqCalls == 2, "right-clicking a fireplace row should build the vanilla fire menu")
assert(openedMenu.x == 110 and openedMenu.y == 220)
assert(openedMenu.options[1].name == "Fireplace")
assert(screen.originalCalls == nil)

bbqObject.propane, bbqObject.tank = true, false
ViewpointInvGrid.header(grid, nil, bbqSection, {}, 0, 0, 100, {})
assert(grid.renderedTitle == "Chimenea (ES:IGUI_BBQ_NeedsPropaneTank)", "propane BBQ without its tank should show vanilla fallback")
screen.hover = { kind = "header", section = bbqSection }
ViewpointInvScreen.track(screen)
assert(string.find(screen.note, "ES:IGUI_BBQ_NeedsPropaneTank", 1, true))

local stoveSection = { title = "Estufa", container = { getParent = function() return electricStove end } }
ViewpointInvGrid.header(grid, nil, stoveSection, {}, 0, 0, 100, {})
assert(grid.renderedTitle == "Estufa", "powered stove cooking timers must not be presented as fuel")
ViewpointInteract.build(0, { electricStove }, electricSquare)
assert(bbqCalls == 2, "a powered stove must not receive a fire menu")
local unsupportedSection = { title = "Fire", container = { getParent = function() return unsupportedFire end } }
ViewpointInvGrid.header(grid, nil, unsupportedSection, {}, 0, 0, 100, {})
assert(grid.renderedTitle == "Fire", "an unavailable fuel getter should preserve the original title")
ViewpointInteract.build(0, { unsupportedFire }, unsupportedSquare)
assert(bbqCalls == 2, "a failed fuel lookup should not invoke a menu builder")
assert(string.find(table.concat(logs, "\n"), "fuel-source result=fallback reason=getFuelAmount-unavailable", 1, true))

screen.hit = function() return { kind = "tile" } end
assert(ViewpointInvScreen.onRightMouseUp(screen, 10, 20) == "original")
assert(screen.originalCalls == 1, "non-section clicks should keep Viewpoint's original input path")
assert(#logs <= 32, "fire-source traces should stay bounded")
print("campfire, fireplace, BBQ fuel and menu fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointCampfireMenuFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
