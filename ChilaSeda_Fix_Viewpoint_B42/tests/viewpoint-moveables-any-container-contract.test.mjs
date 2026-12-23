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
  "42/media/lua/client/zzzzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointMoveablesAnyContainer.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("placement translations parse and contain no duplicate keys in all shipped languages", () => {
  for (const locale of ["EN", "ES", "ES_MX"]) {
    const catalogPath = path.join(modRoot, `42/media/lua/shared/Translate/${locale}/UI.json`);
    const source = fs.readFileSync(catalogPath, "utf8");
    assert.doesNotThrow(() => JSON.parse(source), `${locale} UI catalog parses`);
    const keys = [...source.matchAll(/"((?:\\.|[^"\\])+)"\s*:/g)].map((match) => match[1]);
    const counts = new Map();
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    assert.deepEqual([...counts].filter(([, count]) => count > 1), [], `${locale} UI catalog has no duplicate keys`);
    assert.match(source, /"UI_ChilaSeda_Viewpoint_Floor"\s*:/);
  }
});

test("Viewpoint moveable placement reads nested bags, open nearby containers and floor items without root transfer", () => {
  assert.match(lua, /local placeMenu = function\(player\)/);
  assert.match(lua, /ViewpointFurniture\.place = placeMenu/);
  assert.match(lua, /ISMoveableCursor\.mode\[self\.player\] ~= "place"/);
  assert.match(lua, /sourceContainer\(candidate\)/);
  assert.match(lua, /floorMoveables\(player\)/);
  assert.match(lua, /placeMoveableInternal/);
  assert.match(lua, /root-transfer=none weight-gate=unchanged/);

  const fixture = String.raw`
local gameStart, createPlayer, logs = {}, {}, {}
local function events(list)
    return { Add = function(callback) list[#list + 1] = callback end }
end
Events = { OnGameStart = events(gameStart), OnCreatePlayer = events(createPlayer) }
require = function() return true end
print = function(message) logs[#logs + 1] = tostring(message) end
getText = function(key) return key end
local function list(items)
    local result = { values = items or {} }
    function result:size() return #self.values end
    function result:get(index) return self.values[index + 1] end
    return result
end
instanceof = function(value, kind)
    return value and ((kind == "Moveable" and value.kind == "Moveable")
        or (kind == "InventoryContainer" and value.kind == "InventoryContainer")) or false
end
local function container(kind)
    local c = { kind = "container", typeName = kind, items = {} }
    function c:getItems() return list(self.items) end
    function c:getType() return self.typeName end
    function c:contains(item) for _, value in ipairs(self.items) do if value == item then return true end end return false end
    function c:Remove(item) for i = #self.items, 1, -1 do if self.items[i] == item then table.remove(self.items, i); item.container = nil; return end end end
    function c:add(item) self.items[#self.items + 1] = item; item.container = self end
    return c
end
local root = container("main")
local bagInventory = container("backpack")
local bag = { kind = "InventoryContainer" }
function bag:getInventory() return bagInventory end
root:add(bag)
local nearby = container("nearby-crate")
local nearbySquare = { getX = function() return 0 end, getY = function() return 0 end, getZ = function() return 0 end }
local nearbyParent = { getSquare = function() return nearbySquare end }
function nearby:getParent() return nearbyParent end
local unopenedNearby = container("unopened-nearby-cabinet")
function unopenedNearby:getParent() return nearbyParent end
local floorWorld = {}
local floorRemoved = false
local floorSquare = { getX = function() return 0 end, getY = function() return 0 end, getZ = function() return 0 end,
    getWorldObjects = function() return list({ floorWorld }) end,
    transmitRemoveItemFromSquare = function() end,
    removeWorldObject = function() floorRemoved = true end }
local function makeItem(name, sprite)
    local item = { kind = "Moveable", fullType = "Base." .. name, name = name, worldSprite = sprite }
    function item:getWorldSprite() return self.worldSprite end
    function item:getDisplayName() return self.name end
    function item:getFullType() return self.fullType end
    function item:getName() return self.name end
    function item:getContainer() return self.container end
    function item:getWorldItem() return self.worldItem end
    function item:setWorldItem(value) self.worldItem = value end
    return item
end
local rootItem = makeItem("Root lamp", "lamp_1")
local bagItem = makeItem("Heavy sleeping bag", "bag_1")
local nearbyItem = makeItem("Exercise machine", "exercise_1")
local unopenedCabinetItem = makeItem("Wall lamp", "wall_lamp_1")
local cancelledItem = makeItem("Cancelled table lamp", "cancelled_lamp_1")
local floorItem = makeItem("Cardboard box", "box_1")
bagItem.weight = 120
root:add(rootItem)
bagInventory:add(bagItem)
bagInventory:add(cancelledItem)
nearby:add(nearbyItem)
unopenedNearby:add(unopenedCabinetItem)
local nearbyObject = { getSquare = function() return nearbySquare end, getContainer = function() return unopenedNearby end }
floorSquare.getObjects = function() return list({ nearbyObject }) end
floorWorld.item = floorItem
floorWorld.getItem = function(self) return self.item end
floorWorld.getSquare = function() return floorSquare end
floorItem.worldItem = floorWorld
local player = { inventory = root, square = floorSquare }
function player:getInventory() return self.inventory end
function player:getSquare() return self.square end
function player:getPlayerNum() return 0 end
function player:getPrimaryHandItem() return nil end
function player:getSecondaryHandItem() return nil end
getCell = function() return { getGridSquare = function(_, x, y, z) if x == 0 and y == 0 and z == 0 then return floorSquare end return nil end } end
getPlayerLoot = function() return { inventoryPane = { inventory = nearby } } end
local containers = list({ root, nearby })
ISInventoryPaneContextMenu = { getContainers = function() return containers end }
local originalFind = function(self, character, sprite)
    for _, item in ipairs(character:getInventory().items) do if item.worldSprite == sprite then return item end end
end
ISMoveableSpriteProps = { findInInventory = originalFind,
    findInInventoryMultiSprite = function() return nil end,
    placeMoveableInternal = function(self, character, square, item) item.placed = true end,
    placeMoveable = function(self, character, square, sprite)
        local item = self:findInInventory(character, sprite)
        if item then
            self:placeMoveableInternal(character, square, item, sprite)
            character:getInventory():Remove(item)
        end
    end }
ISMoveableSpriteProps.new = function(sprite)
    return setmetatable({ isMoveable = true, sprite = sprite }, { __index = ISMoveableSpriteProps })
end
local function cursorBaseList(self) return { { object = rootItem, moveProps = { isMoveable = true, sprite = "lamp_1" } } } end
ISMoveableCursor = { mode = { [0] = "place" }, getInventoryObjectList = cursorBaseList }
function ISMoveableCursor.create(self)
    local entry = self.objectListCache[self.objectIndex]
    self.currentMoveProps = entry.moveProps
    self.origSpriteName = entry.object.worldSprite
    self.currentMoveProps:findInInventory(self.character, self.origSpriteName)
end
function ISMoveableCursor.tryInitialItem(self, item) self.tryInitialInvItem = item end
local openedItem
ISMoveableContextMenu = { openMovableCursor = function(item, character) openedItem = item end,
    createMenu = function() return nil end }
ViewpointInteract = { finish = function(options) return options end }
ViewpointFurniture = { place = function() return {} end }
ISMoveablesAction = { complete = function(self)
    self.moveProps:placeMoveable(self.character, self.square, self.origSpriteName)
    return true
end, stop = function(self) self.stopped = true end }
local transferCalls = 0
ISInventoryTransferUtil = { newInventoryTransferAction = function() transferCalls = transferCalls + 1; error("placement must not transfer items") end }
sendRemoveItemFromContainer = function() end
ISMoveablesAction.placeMoveableViaCursor = nil
__SCRIPT__
gameStart[1]()
local options = ViewpointFurniture.place(player)
local seen = {}
for _, option in ipairs(options) do seen[option.args[1]] = true end
assert(seen[rootItem] and seen[bagItem] and seen[nearbyItem] and seen[unopenedCabinetItem] and seen[floorItem],
    "the placement menu offers root, nested bag, open and unopened nearby containers, and floor moveables")
ISMoveableCursor.mode[0] = "place"
local cursor = { character = player, player = 0, objectIndex = 1 }
ISMoveableCursor.tryInitialItem(cursor, bagItem)
cursor.objectListCache = ISMoveableCursor.getInventoryObjectList(cursor)
assert(cursor.objectListCache[cursor.objectIndex].object == bagItem, "initial item selection stays exact across duplicate sprites")
ISMoveableCursor.create(cursor)
assert(bagInventory:contains(bagItem), "creating the cursor does not move a bag item into root inventory")
local cancelledCursor = { character = player, player = 0, objectIndex = 1 }
ISMoveableCursor.tryInitialItem(cancelledCursor, cancelledItem)
cancelledCursor.objectListCache = ISMoveableCursor.getInventoryObjectList(cancelledCursor)
ISMoveableCursor.create(cancelledCursor)
assert(bagInventory:contains(cancelledItem), "cancelled placement leaves the item in its original bag")
ISMoveablesAction.stop({ mode = "place", item = cancelledItem })
local action = { mode = "place", character = player, item = bagItem, square = floorSquare,
    origSpriteName = bagItem.worldSprite, moveProps = ISMoveableSpriteProps.new(bagItem.worldSprite) }
assert(ISMoveablesAction.complete(action) == true)
assert(bagItem.placed and not bagInventory:contains(bagItem), "successful placement removes the item from its original bag")
local nearbyAction = { mode = "place", character = player, item = nearbyItem, square = floorSquare,
    origSpriteName = nearbyItem.worldSprite, moveProps = ISMoveableSpriteProps.new(nearbyItem.worldSprite) }
ISMoveablesAction.complete(nearbyAction)
assert(nearbyItem.placed and not nearby:contains(nearbyItem), "nearby-container placement removes the selected source item")
local floorAction = { mode = "place", character = player, item = floorItem, square = floorSquare,
    origSpriteName = floorItem.worldSprite, moveProps = ISMoveableSpriteProps.new(floorItem.worldSprite) }
ISMoveablesAction.complete(floorAction)
assert(floorItem.placed and floorRemoved and floorItem.worldItem == nil, "floor placement consumes its source world item")
assert(transferCalls == 0, "heavy placement never queues an inventory transfer or capacity check")
assert(bagItem.weight == 120 and player:getInventory():contains(bagItem) == false,
    "overweight placement consumes the bag item directly without staging its weight onto the player")
assert(bagItem.weight == nil or bagItem.weight > 0, "the heavy source item is not staged in the player inventory")
local placedTrace, cancelledTrace = false, false
for _, message in ipairs(logs) do
    if message:find("action-result=placed", 1, true) then placedTrace = true end
    if message:find("action-result=cancelled", 1, true) then cancelledTrace = true end
end
assert(placedTrace and cancelledTrace, "bounded traces distinguish completed placement and cancellation")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-moveables-any-container-"));
  try {
    const luaFile = path.join(tempDir, "moveables-any-container.lua");
    fs.writeFileSync(luaFile, fixture.replace("__SCRIPT__", lua), "utf8");
    const harness = path.join(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", luaFile, "--execute"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
