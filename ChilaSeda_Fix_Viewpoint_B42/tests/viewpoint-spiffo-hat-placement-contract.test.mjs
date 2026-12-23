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
const clothingScripts = fs.readFileSync(path.join(gameRoot,
  "media/scripts/generated/items/clothing.txt"), "utf8");
const spiffoClothing = fs.readFileSync(path.join(gameRoot,
  "media/clothing/clothingItems/Hat_Spiffo.xml"), "utf8");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");

test("Spiffo headwear gets a missing vanilla floor placement option only", () => {
  const spiffoBlock = clothingScripts.slice(clothingScripts.indexOf("item Hat_Spiffo"),
    clothingScripts.indexOf("item Hat_SurgicalMask"));
  assert.match(spiffoBlock, /ClothingItem = Hat_Spiffo/);
  assert.match(spiffoClothing, /<m_Static>true<\/m_Static>/);
  assert.match(spiffoClothing, /<m_AttachBone>Bip01_Head<\/m_AttachBone>/);
  assert.match(lua, /Base\.Hat_Spiffo/);
  assert.match(lua, /Base\.Hat_BaseballCap_Spiffos/);
  assert.match(lua, /result=vanilla-option-present/);
  assert.match(lua, /Tooltip_CantPlaceFavoriteItems/);

  const fixture = String.raw`
function require() return true end
local callbacks = {}
local logs = {}
print = function(line) logs[#logs + 1] = tostring(line) end
Events = { OnFillInventoryObjectContextMenu = { Add = function(fn) callbacks[#callbacks + 1] = fn end } }
local placed = function() end
ISInventoryPaneContextMenu = {
  onPlaceItemOnGround = placed,
  addToolTip = function() return {} end,
}
ISInventoryPane = {
  getActualItems = function(items) return items end,
}
local vehicle = nil
local player = { getVehicle = function() return vehicle end }
getSpecificPlayer = function() return player end
getText = function(key) return key end
local function makeContext()
  local context = { options = {} }
  context.addOption = function(self, name, target, onSelect, param)
    local option = { name = name, target = target, onSelect = onSelect, param = param }
    self.options[#self.options + 1] = option
    return option
  end
  return context
end
local function item(fullType, favorite)
  return {
    getFullType = function() return fullType end,
    isFavorite = function() return favorite == true end,
  }
end
`;
  const assertions = String.raw`
local function runContract()
assert(#callbacks == 1, "the inventory context event should install once")
local fill = callbacks[1]
local hat = item("Base.Hat_Spiffo", false)
local context = makeContext()
fill(0, context, { hat })
assert(#context.options == 1, "the Spiffo hat should gain the missing place option")
assert(context.options[1].name == "ContextMenu_PlaceItemOnGround", "use vanilla placement text")
assert(context.options[1].onSelect == placed and context.options[1].param == player,
  "placement must invoke the vanilla 3D item cursor callback")

local existing = makeContext()
existing.options[1] = { onSelect = placed }
fill(0, existing, { hat })
assert(#existing.options == 1, "do not duplicate vanilla placement")

local unrelated = makeContext()
fill(0, unrelated, { item("Base.Hat_BaseballCap", false) })
assert(#unrelated.options == 0, "unrelated hats should remain under vanilla rules")

local favorite = makeContext()
fill(0, favorite, { item("Base.Hat_BaseballCap_SpiffosLogo", true) })
assert(#favorite.options == 1 and favorite.options[1].notAvailable == true,
  "favorite Spiffo hats must keep vanilla placement restriction")
assert(favorite.options[1].toolTip.description == "Tooltip_CantPlaceFavoriteItems",
  "favorite restriction keeps its vanilla tooltip")

vehicle = {}
local inVehicle = makeContext()
fill(0, inVehicle, { hat })
assert(#inVehicle.options == 0, "do not add floor placement from a vehicle")

vehicle = nil
local multiple = makeContext()
fill(0, multiple, { hat, hat })
assert(#multiple.options == 0, "multi-selection stays under the native menu")
local fallbackLogged = false
for _, line in ipairs(logs) do
  if string.find(line, "event=menu result=fallback-added item=Base.Hat_Spiffo", 1, true) then
    fallbackLogged = true
  end
end
assert(fallbackLogged, "the bounded fallback trace should identify the placed hat")
assert(#logs <= 8, "diagnostics stay bounded")
end
local ok, err = pcall(runContract)
if not ok then
  SpiffoHatPlacementContractPassed = false
  print("CONTRACT_FAIL=" .. tostring(err))
else
  SpiffoHatPlacementContractPassed = true
  print("Spiffo hat placement Kahlua contract passed")
end
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-spiffo-placement-"));
  try {
    const fixturePath = path.join(tempDir, "spiffo-hat-placement-contract.lua");
    fs.writeFileSync(fixturePath, fixture + lua + assertions, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`,
      "ForageCalibrationKahluaContract", fixturePath], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed:/);
    assert.doesNotMatch(output, /CONTRACT_FAIL=/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
