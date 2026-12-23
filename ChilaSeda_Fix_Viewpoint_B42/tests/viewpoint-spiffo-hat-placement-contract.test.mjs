import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointSpiffoHatPlacement.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const vanillaMenu = fs.readFileSync(path.join(gameRoot,
  "media/lua/client/ISUI/ISInventoryPaneContextMenu.lua"), "utf8");
const clothingScripts = fs.readFileSync(path.join(gameRoot,
  "media/scripts/generated/items/clothing.txt"), "utf8");
const spiffoClothing = fs.readFileSync(path.join(gameRoot,
  "media/clothing/clothingItems/Hat_Spiffo.xml"), "utf8");
const jdkBin = resolveJdkBin(modRoot);
assert.ok(jdkBin, "JDK 25.0.5 is available from the workspace or isolated worktree root");
const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");

test("Spiffo and other vanilla eligible items regain missing native 3D floor placement", () => {
  const spiffoBlock = clothingScripts.slice(clothingScripts.indexOf("item Hat_Spiffo"),
    clothingScripts.indexOf("item Hat_SurgicalMask"));
  assert.match(spiffoBlock, /ClothingItem = Hat_Spiffo/);
  assert.match(spiffoClothing, /<m_Static>true<\/m_Static>/);
  assert.match(spiffoClothing, /<m_AttachBone>Bip01_Head<\/m_AttachBone>/);
  const vanillaPredicate = vanillaMenu.slice(vanillaMenu.indexOf("ISInventoryPaneContextMenu.doPlace3DItemOption = function"),
    vanillaMenu.indexOf("ISInventoryPaneContextMenu.onPlaceItemOnGround = function"));
  assert.match(vanillaPredicate, /getWorldStaticItem/);
  assert.match(vanillaPredicate, /instanceof\(item, "HandWeapon"\)/);
  assert.match(vanillaPredicate, /instanceof\(item, "Clothing"\)/);
  assert.match(vanillaPredicate, /canBe3DRender/);
  assert.match(vanillaPredicate, /CarBatteryCharger/);
  assert.match(lua, /onPlaceItemOnGround/);
  assert.match(lua, /result=vanilla-option-present/);
  assert.match(lua, /Tooltip_CantPlaceFavoriteItems/);

  const fixture = String.raw`
function require() return true end
local callbacks, logs = {}, {}
print = function(line) logs[#logs + 1] = tostring(line) end
Events = { OnFillInventoryObjectContextMenu = { Add = function(fn) callbacks[#callbacks + 1] = fn end } }
local placed = function() end
ISInventoryPaneContextMenu = { onPlaceItemOnGround = placed, addToolTip = function() return {} end }
ISInventoryPane = { getActualItems = function(items) return items end }
instanceof = function(item, class) return item.className == class end
local vehicle = nil
local player = { getVehicle = function() return vehicle end }
getSpecificPlayer = function() return player end
getText = function(key) return key end
local function context()
  local value = { options = {} }
  value.addOption = function(self, name, target, onSelect, param)
    local option = { name = name, target = target, onSelect = onSelect, param = param }
    self.options[#self.options + 1] = option
    return option
  end
  value.getNew = function() return context() end
  value.addSubMenu = function(self, option, submenu) option.submenu = submenu end
  return value
end
local function staticItem(favorite)
  return { getWorldStaticItem = function() return "WorldItem" end,
    isFavorite = function() return favorite == true end }
end
local function weapon(favorite)
  return { className = "HandWeapon", isFavorite = function() return favorite == true end }
end
local function clothing(canRender, favorite)
  return { className = "Clothing", fullType = "Base.Hat_Spiffo",
    getFullType = function(self) return self.fullType end,
    canBe3DRender = function() return canRender end,
    isFavorite = function() return favorite == true end }
end
local function containerItem(container)
  local value = clothing(true, false)
  value.getContainer = function() return container end
  return value
end
local inventory = {}
player.getInventory = function() return inventory end
local function fillSelection(items)
  local value = context()
  callbacks[1](0, value, items)
  return value
end
local function batteryCharger()
  return { getType = function() return "CarBatteryCharger" end,
    getWorldStaticItem = function() return "WorldItem" end }
end
`;
  const assertions = String.raw`
assert(#callbacks == 1, "the inventory context event installs once")
local fill = callbacks[1]
local missing = context()
fill(0, missing, { staticItem(false) })
assert(#missing.options == 1 and missing.options[1].onSelect == placed,
  "static items get the vanilla placement callback")
assert(missing.options[1].name == "ContextMenu_PlaceItemOnGround")
assert(missing.options[1].param == player)
local spiffoHat = clothing(true, false)
local spiffo = fillSelection({ spiffoHat })
assert(#spiffo.options == 1 and spiffo.options[1].name == "ContextMenu_PlaceItemOnGround",
  "each exact Spiffo item type keeps native 3D eligibility and gets the vanilla option")
assert(spiffo.options[1].onSelect == placed and spiffo.options[1].target[1] == spiffoHat,
  "Spiffo placement calls vanilla with the selected hat")
local handWeapon = context()
fill(0, handWeapon, { weapon(false) })
assert(#handWeapon.options == 1, "hand weapons follow vanilla eligibility")
local wearable = context()
fill(0, wearable, { clothing(true, false) })
assert(#wearable.options == 1, "3D-renderable clothing follows vanilla eligibility")
local nonRenderable = context()
fill(0, nonRenderable, { clothing(false, false) })
assert(#nonRenderable.options == 0, "non-renderable clothing stays excluded")
local notPlaceable = context()
fill(0, notPlaceable, { {} })
assert(#notPlaceable.options == 0, "unrelated items stay excluded")
local charger = context()
fill(0, charger, { batteryCharger() })
assert(#charger.options == 0, "battery charger stays excluded")
local favorite = fillSelection({ clothing(true, true) })
assert(#favorite.options == 1 and favorite.options[1].notAvailable == true,
  "favorites keep vanilla disabled placement behavior")
assert(favorite.options[1].toolTip.description == "Tooltip_CantPlaceFavoriteItems")
local existing = context()
existing.options[1] = { onSelect = placed }
fill(0, existing, { staticItem(false) })
assert(#existing.options == 1, "the vanilla action is not duplicated")
vehicle = {}
local inVehicle = context()
fill(0, inVehicle, { staticItem(false) })
assert(#inVehicle.options == 0, "placement is not added while in a vehicle")
vehicle = nil
local sourceContainer = {}
local multi = fillSelection({ containerItem(sourceContainer), containerItem(sourceContainer) })
assert(#multi.options == 1 and multi.options[1].onSelect == nil and multi.options[1].submenu,
  "multiple eligible items from a secondary container retain the vanilla submenu")
local submenu = multi.options[1].submenu
assert(#submenu.options == 2, "two selected items expose Place One and Place All")
assert(submenu.options[1].name == "ContextMenu_PlaceOne" and submenu.options[1].onSelect == placed,
  "Place One preserves the vanilla callback")
assert(submenu.options[2].name == "ContextMenu_PlaceAll" and submenu.options[2].onSelect == placed,
  "Place All preserves the vanilla callback")
local spiffoMulti = fillSelection({ containerItem(sourceContainer), containerItem(sourceContainer) })
assert(#spiffoMulti.options == 1 and spiffoMulti.options[1].submenu,
  "multiple eligible Spiffo hats use the same native submenu semantics")
assert(#logs <= 8, "trace count is bounded")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-item-placement-"));
  try {
    const fixturePath = path.join(tempDir, "item-placement-contract.lua");
    fs.writeFileSync(fixturePath, `${fixture}\n${lua}\n${assertions}`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`,
      "ForageCalibrationKahluaContract", fixturePath], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed:/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
