import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_SecondaryBackpackDropFix.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("secondary backpack drops only when Viewpoint replaces both hands", () => {
  assert.match(modInfo, /^modversion=0\.2\.0$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(lua, /type\(ViewpointInvActions\) == "table"/);
  assert.match(lua, /self\.twoHands == true/);
  assert.match(lua, /ISEquipHeavyItem\.complete/);
  assert.match(lua, /event=secondary-backpack-dropped/);
  assert.match(lua, /MAX_TRACE_LINES = 24/);
  assert.match(lua, /ChilaSedaSecondaryBackpackDropTraceEnabled/);

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "secondary-backpack-drop-"));
  try {
    const harness = path.join(modRoot, "../ChilaSeda_Fix_Viewpoint_B42/tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const classpath = `${tempDir};${gameJar}`;
    const java = path.join(jdkBin, "java.exe");
    execFileSync(java, ["-classpath", classpath, "ForageCalibrationKahluaContract", luaPath, "--compile-only"], {
      cwd: gameRoot,
    });

    const fixture = String.raw`
local logs = {}
print = function(message) table.insert(logs, tostring(message)) end
instanceof = function(item, className)
    return className == "InventoryContainer" and item ~= nil and item.isContainer == true
end
isServer = function() return false end
ISInventoryPage = { renderDirty = false }
ISTransferAction = { GetDropItemOffset = function() return 1, 2, 0 end }
sendRemoveItemFromContainer = function(inventory, item) inventory.lastRemoved = item end
ViewpointInvActions = {}

local function makeInventory()
    local inventory = { items = {} }
    function inventory:contains(item) return self.items[item] == true end
    function inventory:Remove(item)
        self.items[item] = nil
        item.container = nil
    end
    function inventory:AddItem(item)
        self.items[item] = true
        item.container = self
    end
    return inventory
end

local function makeBag(inventory)
    local bag = { isContainer = true, fullType = "Base.Bag_NormalHikingBag" }
    function bag:getContainer() return self.container end
    function bag:getFullType() return self.fullType end
    bag.container = inventory
    inventory.items[bag] = true
    return bag
end

local function makePlayer(bag)
    local square = { worldItems = {} }
    function square:AddWorldInventoryItem(item, x, y, z)
        table.insert(self.worldItems, { item = item, x = x, y = y, z = z })
        item.worldSquare = self
    end
    local player = { inventory = bag.container, secondary = bag, square = square }
    function player:getInventory() return self.inventory end
    function player:getSecondaryHandItem() return self.secondary end
    function player:setSecondaryHandItem(item) self.secondary = item end
    function player:getPrimaryHandItem() return self.primary end
    function player:setPrimaryHandItem(item) self.primary = item end
    function player:getCurrentSquare() return self.square end
    return player
end

forceDropHeavyItems = function() end
ISEquipWeaponAction = {
    complete = function(self)
        forceDropHeavyItems(self.character)
        if self.twoHands then
            self.character:setPrimaryHandItem(nil)
            self.character:setSecondaryHandItem(nil)
            self.character:setPrimaryHandItem(self.item)
            self.character:setSecondaryHandItem(self.item)
        elseif self.primary then
            self.character:setPrimaryHandItem(self.item)
        else
            self.character:setSecondaryHandItem(self.item)
        end
        return "weapon-complete"
    end,
}
ISEquipHeavyItem = {
    complete = function(self)
        forceDropHeavyItems(self.character)
        self.character:setPrimaryHandItem(self.item)
        self.character:setSecondaryHandItem(self.item)
        return "heavy-complete"
    end,
}
require = function() end
` + lua + String.raw`
local function makeActionItem(name)
    return { name = name }
end

-- Viewpoint two-handed weapon equip drops the bag to the floor first.
local inv1 = makeInventory()
local bag1 = makeBag(inv1)
local player1 = makePlayer(bag1)
local weapon = makeActionItem("Base.Axe")
local result = ISEquipWeaponAction.complete({
    character = player1, item = weapon, twoHands = true,
    isAlreadyEquipped = function() return false end,
})
assert(result == "weapon-complete")
assert(inv1:contains(bag1) == false and bag1.worldSquare == player1.square)
assert(#player1.square.worldItems == 1 and player1.square.worldItems[1].item == bag1)
assert(player1.primary == weapon and player1.secondary == weapon)

-- Viewpoint heavy-item pickup uses ISEquipHeavyItem and receives the same bag handoff.
local inv2 = makeInventory()
local bag2 = makeBag(inv2)
local player2 = makePlayer(bag2)
local log = makeActionItem("Base.Log")
result = ISEquipHeavyItem.complete({ character = player2, item = log })
assert(result == "heavy-complete")
assert(inv2:contains(bag2) == false and bag2.worldSquare == player2.square)
assert(player2.primary == log and player2.secondary == log)

-- One-handed flashlight equip still preserves the backpack in inventory.
local inv3 = makeInventory()
local bag3 = makeBag(inv3)
local player3 = makePlayer(bag3)
local flashlight = { getTags = function()
    return { contains = function(_, tag) return tag == "base:flashlight" end }
end }
result = ISEquipWeaponAction.complete({
    character = player3, item = flashlight, primary = false, twoHands = false,
})
assert(result == "weapon-complete")
assert(inv3:contains(bag3) == true and bag3.worldSquare == nil)
assert(player3.secondary == flashlight)

-- Without Viewpoint's native inventory actions, preserve the existing generic behavior.
ViewpointInvActions = nil
local inv4 = makeInventory()
local bag4 = makeBag(inv4)
local player4 = makePlayer(bag4)
local weapon4 = makeActionItem("Base.Sledgehammer")
ISEquipWeaponAction.complete({
    character = player4, item = weapon4, twoHands = true,
    isAlreadyEquipped = function() return false end,
})
assert(inv4:contains(bag4) == true and bag4.worldSquare == nil)
assert(player4.secondary == weapon4)

assert(string.find(table.concat(logs, "\n"), "action=two-hand-equip", 1, true))
assert(string.find(table.concat(logs, "\n"), "action=heavy-item-equip", 1, true))
print("Secondary backpack drop fixture passed")
`;
    const fixturePath = path.join(tempDir, "SecondaryBackpackDropFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(java, ["-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath], {
      cwd: gameRoot,
      encoding: "utf8",
    });
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
