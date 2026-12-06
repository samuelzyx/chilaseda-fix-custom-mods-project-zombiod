import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzz_ChilaSeda_ViewpointMirageWeightRead.lua",
);
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("Mirage render bridge preserves physical inventory weight and restores item weights", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const lua = fs.readFileSync(luaPath, "utf8");
  assert.match(modInfo, /^loadModAfter=.*MirageWardrobe42/m);
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(lua, /getEquippedWeight/);
  assert.match(lua, /adjustedActualWeight/);
  assert.match(lua, /core\.endAppearanceRenderBridges = function/);
  assert.doesNotMatch(lua, /wardrobeTrace|traceWardrobe|ChilaSeda_MirageWardrobeTrace/);

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const inventoryApis = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", gameJar, "-p", "zombie.inventory.InventoryItem"],
    { encoding: "utf8" },
  );
  assert.match(inventoryApis, /getActualWeight\(\)/);
  assert.match(inventoryApis, /getEquippedWeight\(\)/);
  assert.match(inventoryApis, /getContentsWeight\(\)/);
  assert.match(inventoryApis, /setActualWeight\(float\)/);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-mirage-weight-integrity-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const classpath = `${tempDir};${gameJar}`;
    const java = path.join(jdkBin, "java.exe");
    execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", luaPath, "--compile-only"],
      { cwd: path.dirname(gameJar) },
    );

    const fixture = String.raw`
local function makeWorn(items)
    local worn = { items = items }
    function worn:clear() self.items = {} end
    function worn:setItem(location, item) table.insert(self.items, { location = location, item = item }) end
    function worn:size() return #self.items end
    function worn:getItemByIndex(index) return self.items[index + 1].item end
    return worn
end
require = function() return true end
local physical = { actual = 7, contents = 0 }
local failNextWeightSet = false
local failAllWeightSets = false
function physical:getActualWeight() return self.actual end
function physical:getEquippedWeight() return (self.actual + self.contents) * 0.1 end
function physical:getContentsWeight() return self.contents end
function physical:setActualWeight(value)
    if failNextWeightSet or failAllWeightSets then
        failNextWeightSet = false
        error("temporary-weight-set-failure")
    end
    self.actual = math.max(0, value)
end
local donor = { actual = 42 }
local worn = makeWorn({ { location = "jacket", item = physical } })
local player = { worn = worn }
local wornReads = 0
function player:getWornItems() wornReads = wornReads + 1; return self.worn end
function player:getInventoryWeight()
    local equipped = false
    for _, record in ipairs(self.worn.items) do
        if record.item == physical then equipped = true end
    end
    if equipped then return 20 + physical:getEquippedWeight() end
    return 20 + physical:getActualWeight() + physical:getContentsWeight()
end
function player:getMaxWeight() return 14 end
ViewpointInvData = { load = function(section, currentPlayer)
    if section.main then return currentPlayer:getInventoryWeight(), currentPlayer:getMaxWeight() end
    return 1, 2
end }
local bridge
MirageWardrobeCore = { appearanceRenderBridges = {} }
function MirageWardrobeCore.beginAppearanceRenderBridge(currentPlayer)
    bridge = {
        wornTouched = true,
        realWornItems = currentPlayer:getWornItems(),
        originalWornItems = { { location = "jacket", item = physical } },
        snapshot = { wornItems = { { location = "jacket", item = donor } } },
    }
    MirageWardrobeCore.appearanceRenderBridges[currentPlayer] = bridge
    currentPlayer.worn:clear()
    currentPlayer.worn:setItem("jacket", donor)
    return true
end
function MirageWardrobeCore.endAppearanceRenderBridges()
    for currentPlayer, active in pairs(MirageWardrobeCore.appearanceRenderBridges) do
        active.realWornItems:clear()
        for _, record in ipairs(active.originalWornItems) do
            active.realWornItems:setItem(record.location, record.item)
        end
        MirageWardrobeCore.appearanceRenderBridges[currentPlayer] = nil
    end
    return true, 1
end
` + fs.readFileSync(luaPath, "utf8") + String.raw`
local baseline = player:getInventoryWeight()
assert(baseline == 20.7, "fixture baseline should use equipped weight")
assert(MirageWardrobeCore.beginAppearanceRenderBridge(player) == true)
assert(wornReads == 1, "weight bridge must reuse Mirage's original worn-item records")
local firstWeightState = bridge.chilaSedaPhysicalWeightState
assert(type(firstWeightState) == "table", "the bridge must retain its reusable weight-state buffer")
assert(math.abs(physical.actual - 0.7) < 0.0001, "physical item must be normalized while it is temporarily unequipped")
assert(math.abs(player:getInventoryWeight() - baseline) < 0.0001, "render bridge must not change gameplay inventory weight")
local nativeWeight = ViewpointInvData.load({ main = true }, player)
assert(nativeWeight == baseline, "native Viewpoint weight read must use restored physical weight")
assert(math.abs(physical.actual - 0.7) < 0.0001, "native read must restore bridge-time normalization afterward")
assert(worn.items[1].item == donor, "appearance snapshot must remain installed for rendering")
local ended, count = MirageWardrobeCore.endAppearanceRenderBridges()
assert(ended == true and count == 1)
assert(physical.actual == 7, "physical item's exact actual weight must be restored after render")
assert(worn.items[1].item == physical and math.abs(player:getInventoryWeight() - baseline) < 0.0001)

physical.actual = 1
physical.contents = 5
local began, reason = MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(began == false and reason == "physical-worn-weight-normalization-failed",
    "unavailable normalization must reject and close the render bridge")
assert(MirageWardrobeCore.appearanceRenderBridges[player] == nil
        and physical.actual == 1 and worn.items[1].item == physical,
    "a failed normalization must restore physical clothing and close Mirage's render window")
assert(worn.items[1].item == physical and physical.actual == 1,
    "failed normalization must leave the physical item's weight unchanged")

physical.actual = 7
physical.contents = 0
failNextWeightSet = true
local retryBegan, retryReason = MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(retryBegan == true and retryReason == nil,
    "one transient setter failure must be retried before rejecting the render bridge")
assert(MirageWardrobeCore.appearanceRenderBridges[player] == bridge
        and worn.items[1].item == donor and math.abs(physical.actual - 0.7) < 0.0001,
    "a successful immediate retry must preserve the skin bridge and normalized weight")
assert(math.abs(player:getInventoryWeight() - baseline) < 0.0001,
    "a successful immediate retry must not reintroduce the temporary weight spike")
assert(bridge.chilaSedaPhysicalWeightState == firstWeightState,
    "stable worn items must reuse the same weight-state tables across render cycles")
MirageWardrobeCore.endAppearanceRenderBridges()
assert(physical.actual == 7 and worn.items[1].item == physical,
    "transient failure recovery must restore exact physical state after rendering")

failAllWeightSets = true
local persistentBegan, persistentReason = MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(persistentBegan == false
        and persistentReason == "physical-worn-weight-normalization-failed",
    "a persistent setter failure must still reject the render bridge safely")
assert(MirageWardrobeCore.appearanceRenderBridges[player] == nil
        and worn.items[1].item == physical and physical.actual == 7,
    "persistent failure must not leave detached clothing or changed weight installed")
failAllWeightSets = false
local recovered = MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(recovered == true and math.abs(physical.actual - 0.7) < 0.0001,
    "the normal bridge should recover after a persistent setter failure ends")
MirageWardrobeCore.endAppearanceRenderBridges()
assert(physical.actual == 7 and worn.items[1].item == physical,
    "a recovered normalization must restore exact physical state after rendering")
print("Mirage weight-integrity Kahlua contract passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointMirageWeightIntegrityFixture.lua");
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
