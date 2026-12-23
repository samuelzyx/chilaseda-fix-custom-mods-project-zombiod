import { resolveJdkBin, resolveModArtifact } from "./contract-paths.mjs";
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
const jdkBin = resolveJdkBin(modRoot);

test("Mirage render bridge preserves physical weight without mutating clothing", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const lua = fs.readFileSync(luaPath, "utf8");
  assert.match(modInfo, /^loadModAfter=.*MirageWardrobe42/m);
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(lua, /ChilaSedaViewpointMiragePhysicalWornJ/);
  assert.match(lua, /player\.isEquippedClothing/);
  assert.match(lua, /activeIdentityBridges/);
  assert.match(lua, /core\.endAppearanceRenderBridges = function/);
  assert.match(lua, /weightDiagnosticLines >= 4/);
  assert.match(lua, /event=normalization result=fallback identity=/);
  assert.match(lua, /identity-equipped-probe-rejected/);
  assert.match(lua, /weight-adjustment-rejected/);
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
  const characterApis = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", gameJar, "-p", "zombie.characters.IsoGameCharacter"],
    { encoding: "utf8" },
  );
  assert.match(characterApis, /public boolean isEquippedClothing\(zombie\.inventory\.InventoryItem\);/);
  assert.match(inventoryApis, /public int getID\(\);/);
  const bridgeSource = fs.readFileSync(
    path.join(modRoot, "Source/chilaseda/viewpointhalo/MiragePhysicalWornWeightBridge.java"),
    "utf8",
  );
  assert.match(bridgeSource, /IdentityHashMap/);
  assert.match(bridgeSource, /TEMPORARY_PHYSICAL_WORN_IDS/);
  assert.match(bridgeSource, /TEMPORARY_UNASSIGNED_PHYSICAL_WORN/);
  assert.match(bridgeSource, /item\.getID\(\)/);
  const patchSource = fs.readFileSync(
    path.join(modRoot, "Source/chilaseda/viewpointhalo/MiragePhysicalWornEquippedPatch.java"),
    "utf8",
  );
  assert.match(patchSource, /methodName = "isEquippedClothing", warmUp = true/);
  assert.match(patchSource, /@Patch\.OnExit/);
  assert.match(patchSource, /@Patch\.Return\(readOnly = false\) boolean originalResult/);
  assert.match(patchSource, /if \(!originalResult && MiragePhysicalWornWeightBridge\.contains\(character, item\)\)/);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-mirage-weight-integrity-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const buddyJar =
      "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
    const bridgeSource = path.join(
      modRoot,
      "Source/chilaseda/viewpointhalo/MiragePhysicalWornWeightBridge.java",
    );
    const patchSource = path.join(
      modRoot,
      "Source/chilaseda/viewpointhalo/MiragePhysicalWornEquippedPatch.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath",
      `${gameJar};${buddyJar}`,
      "-d",
      tempDir,
      bridgeSource,
      patchSource,
    ]);
    const builtPatch = path.join(
      tempDir,
      "chilaseda/viewpointhalo/MiragePhysicalWornEquippedPatch.class",
    );
    const patchBytecode = execFileSync(
      path.join(jdkBin, "javap.exe"),
      ["-classpath", tempDir, "-p", "-c", "chilaseda.viewpointhalo.MiragePhysicalWornEquippedPatch"],
      { encoding: "utf8" },
    );
    assert.match(patchBytecode, /preservePhysicalClothingClassification/);
    assert.match(patchBytecode, /MiragePhysicalWornWeightBridge\.contains/);

    const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
    const archiveRelative = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
    assert.ok(archiveRelative, "the mod must select its Java archive");
    const archive = resolveModArtifact(modRoot, path.join("42", archiveRelative));
    assert.ok(fs.existsSync(archive), `missing selected Java archive: ${archive}`);
    const archiveEntries = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", archive], {
      encoding: "utf8",
    });
    assert.match(archiveEntries, /MiragePhysicalWornWeightBridge\.class/);
    assert.match(archiveEntries, /MiragePhysicalWornEquippedPatch\.class/);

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
local weightTraceLogs = {}
print = function(message) table.insert(weightTraceLogs, tostring(message)) end
ChilaSedaViewpointMirageTraceEnabled = true
require = function() return true end
local physical = { actual = 7, contents = 0 }
local hookAvailable = true
function physical:getID() return 17 end
function physical:getActualWeight() return self.actual end
function physical:getEquippedWeight() return (self.actual + self.contents) * 0.1 end
function physical:getContentsWeight() return self.contents end
function physical:setActualWeight(value)
    self.actual = math.max(0, value)
end
local donor = { actual = 42 }
local worn = makeWorn({ { location = "jacket", item = physical } })
local player = { worn = worn }
local wornReads = 0
function player:getWornItems() wornReads = wornReads + 1; return self.worn end
function player:isEquippedClothing(item)
    local registered = ChilaSedaViewpointMiragePhysicalWornJ.active[self]
    local proxyItem = { getID = function() return item:getID() end }
    if hookAvailable and registered and registered[proxyItem:getID()] then return true end
    for _, record in ipairs(self.worn.items) do if record.item == item then return true end end
    return false
end
function player:getInventoryWeight()
    local equipped = self:isEquippedClothing(physical)
    if equipped then return 20 + physical:getEquippedWeight() end
    return 20 + physical:getActualWeight() + physical:getContentsWeight()
end
function player:getMaxWeight() return 14 end
ChilaSedaViewpointMiragePhysicalWornJ = { active = {} }
function ChilaSedaViewpointMiragePhysicalWornJ.begin(currentPlayer)
    ChilaSedaViewpointMiragePhysicalWornJ.active[currentPlayer] = {}
    return true
end
function ChilaSedaViewpointMiragePhysicalWornJ.add(currentPlayer, item)
    local set = ChilaSedaViewpointMiragePhysicalWornJ.active[currentPlayer]
    if not set then return false end
    set[item:getID()] = true
    return true
end
function ChilaSedaViewpointMiragePhysicalWornJ.clear(currentPlayer)
    ChilaSedaViewpointMiragePhysicalWornJ.active[currentPlayer] = nil
end
function ChilaSedaViewpointMiragePhysicalWornJ.contains(currentPlayer, item)
    local registered = ChilaSedaViewpointMiragePhysicalWornJ.active[currentPlayer]
    return registered ~= nil and registered[item:getID()] == true
end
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
assert(bridge.chilaSedaPhysicalWornIdentityBridge == true,
    "the render bridge must register original physical clothing by identity")
assert(physical.actual == 7, "weight preservation must never mutate a physical item's actual weight")
assert(math.abs(player:getInventoryWeight() - baseline) < 0.0001, "render bridge must not change gameplay inventory weight")
local nativeWeight = ViewpointInvData.load({ main = true }, player)
assert(nativeWeight == baseline, "native Viewpoint weight read must use restored physical weight")
assert(physical.actual == 7, "native reads must preserve the physical item's exact weight")
assert(worn.items[1].item == donor, "appearance snapshot must remain installed for rendering")
local ended, count = MirageWardrobeCore.endAppearanceRenderBridges()
assert(ended == true and count == 1)
assert(physical.actual == 7 and ChilaSedaViewpointMiragePhysicalWornJ.active[player] == nil,
    "ending Mirage's bridge must clear only its temporary identity registration")
assert(worn.items[1].item == physical and math.abs(player:getInventoryWeight() - baseline) < 0.0001)

hookAvailable = false
physical.actual = 7
local fallbackBegan, fallbackReason = MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(fallbackBegan == true and fallbackReason == nil,
    "an unavailable injected hook must retain the proven normalization fallback")
assert(math.abs(physical.actual - 0.7) < 0.0001,
    "only the compatibility fallback may normalize the temporarily unequipped item")
assert(math.abs(player:getInventoryWeight() - baseline) < 0.0001,
    "compatibility fallback must preserve the equipped weight")
MirageWardrobeCore.endAppearanceRenderBridges()
assert(physical.actual == 7 and worn.items[1].item == physical,
    "the fallback must restore the exact original weight after rendering")
local originalSetActualWeight = physical.setActualWeight
physical.setActualWeight = function() error("fixture-weight-write-failed") end
local failed, failureReason = MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(failed == false and failureReason == "physical-worn-weight-normalization-failed",
    "an unavailable identity hook and failed weight fallback must reject normalization")
assert(#weightTraceLogs == 1
        and string.find(weightTraceLogs[1], "identity=identity-equipped-probe-rejected", 1, true)
        and string.find(weightTraceLogs[1], "direct-contains=true", 1, true)
        and string.find(weightTraceLogs[1], "weight=weight-adjustment-rejected", 1, true),
    "the bounded diagnostic must show that identity lookup worked while the equipped probe failed")
local failedAgain = MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(failedAgain == false and #weightTraceLogs == 1,
    "repeated frame failures must be deduplicated instead of adding trace overhead")
physical.setActualWeight = originalSetActualWeight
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
