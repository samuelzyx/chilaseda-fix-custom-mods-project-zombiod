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
const viewpointRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/lua/client";
const mirageRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3770186452/mods/MirageWardrobe/42.0/media/lua/client";
const invData = fs.readFileSync(path.join(viewpointRoot, "Viewpoint_InvData.lua"), "utf8");
const invGrid = fs.readFileSync(path.join(viewpointRoot, "Viewpoint_InvGrid.lua"), "utf8");
const mirageCore = fs.readFileSync(path.join(mirageRoot, "MirageWardrobeCore.lua"), "utf8");
const carrierScripts = fs.readFileSync(
  "J:/SteamLibrary/steamapps/workshop/content/108600/3770186452/mods/MirageWardrobe/42.0/media/scripts/mirage_wardrobe_render_carriers.txt",
  "utf8",
);
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("Viewpoint main-inventory weight reads use Mirage's physical worn items", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const lua = fs.readFileSync(luaPath, "utf8");
  assert.match(modInfo, /^loadModAfter=.*MirageWardrobe42/m);
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(invData, /if s\.main then return player:getInventoryWeight\(\), player:getMaxWeight\(\) end/);
  assert.match(invGrid, /D\.load\(s, view\.player\)/);
  assert.match(mirageCore, /bridge\.wornTouched = true[\s\S]*?replaceWornItems\(realWornItems, snapshot\.wornItems\)/);
  assert.match(carrierScripts, /Weight = 0/);
  assert.match(lua, /section and section\.main and player/);
  assert.match(lua, /bridge\.originalWornItems/);
  assert.match(lua, /bridge\.snapshot\.wornItems/);
  assert.match(lua, /MAX_WARDROBE_TRACE_LINES = 160/);
  assert.match(lua, /WARDROBE_TRACE_WINDOW_TICKS = 240/);
  assert.match(lua, /data\.chilaSedaMirageWardrobeTrace/);
  assert.match(lua, /Events\.OnClothingUpdated\.Add/);
  assert.match(lua, /event=render-bridge change=/);
  assert.match(lua, /phase=begin result=/);
  assert.match(lua, /phase=end result=/);
  assert.match(lua, /event=physical-weight change=/);
  assert.match(lua, /phase=normalize result=applied/);
  assert.match(lua, /phase=restore result=/);

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-mirage-weight-"));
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
    return worn
end
require = function() return true end
local function makeEvent()
    local event = { callbacks = {} }
    function event.Add(callback) table.insert(event.callbacks, callback) end
    return event
end
local traceLogs = {}
print = function(message) table.insert(traceLogs, tostring(message)) end
Events = { OnClothingUpdated = makeEvent(), OnTick = makeEvent() }
local function totalWeight(worn)
    local total = 0
    for _, record in ipairs(worn.items) do total = total + record.item.weight end
    return total
end
local originalClothes = { weight = 7 }
local donorClothes = { weight = 0 }
local worn = makeWorn({ { location = "jacket", item = donorClothes } })
local player = { worn = worn }
getPlayer = function() return player end
function player:getWornItems() return self.worn end
function player:getInventoryWeight() return totalWeight(self.worn) + 20 end
function player:getMaxWeight() return 12 end
local bridge = {
    wornTouched = true,
    realWornItems = worn,
    originalWornItems = { { location = "jacket", item = originalClothes } },
    snapshot = { wornItems = { { location = "jacket", item = donorClothes } } },
}
MirageWardrobeCore = { appearanceRenderBridges = { [player] = bridge } }
function MirageWardrobeCore.beginAppearanceRenderBridge(currentPlayer)
    assert(currentPlayer == player)
    return false, "already-active"
end
function MirageWardrobeCore.endAppearanceRenderBridges()
    local active = MirageWardrobeCore.appearanceRenderBridges[player]
    if active then
        active.realWornItems:clear()
        for _, record in ipairs(active.originalWornItems) do
            active.realWornItems:setItem(record.location, record.item)
        end
        MirageWardrobeCore.appearanceRenderBridges[player] = nil
    end
    return true, 1
end
ViewpointInvData = {}
local originalCalls = 0
local failWeightReader = false
ViewpointInvData.load = function(section, currentPlayer)
    originalCalls = originalCalls + 1
    if failWeightReader then error("weight-reader-failed") end
    if section.main then return currentPlayer:getInventoryWeight(), currentPlayer:getMaxWeight() end
    return 3, 4, "other-container"
end
` + fs.readFileSync(luaPath, "utf8") + String.raw`
assert(ViewpointInvData.chilaSedaMiragePhysicalWeightReadInstalled == true)
assert(ViewpointInvData.chilaSedaMirageWardrobeTrace.enabled == true,
    "the focused wardrobe trace must be enabled for diagnosis")
Events.OnClothingUpdated.callbacks[1](player)
assert(ViewpointInvData.chilaSedaMirageWardrobeTrace.windowTicks == 240)
assert(string.find(traceLogs[#traceLogs], "event=clothing change=1", 1, true))
MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(string.find(traceLogs[#traceLogs], "event=render-bridge change=1 phase=begin", 1, true))
assert(string.find(traceLogs[#traceLogs], "physicalBefore=", 1, true))
MirageWardrobeCore.endAppearanceRenderBridges()
assert(string.find(traceLogs[#traceLogs], "event=render-bridge change=1 phase=end", 1, true))
MirageWardrobeCore.appearanceRenderBridges[player] = bridge
worn:clear()
worn:setItem("jacket", donorClothes)
local load, capacity = ViewpointInvData.load({ main = true }, player)
assert(load == 27 and capacity == 12, "main weight must use physical worn items")
assert(#worn.items == 1 and worn.items[1].item == donorClothes,
    "detached donor snapshot must be reinstalled after the weight read")
assert(MirageWardrobeCore.appearanceRenderBridges[player] == bridge,
    "a normal weight read must preserve the active render bridge")
assert(bridge.physicalWornItemsReadDepth == nil)
local a, b, c = ViewpointInvData.load({ main = false }, player)
assert(a == 3 and b == 4 and c == "other-container", "non-main results must be preserved")
assert(originalCalls == 2 and worn.items[1].item == donorClothes,
    "non-main reads must not alter the worn list")

local physicalDepthBridge = {
    wornTouched = true,
    realWornItems = worn,
    originalWornItems = { { location = "jacket", item = originalClothes } },
    snapshot = { wornItems = { { location = "jacket", item = donorClothes } } },
    physicalWornItemsReadDepth = 1,
}
MirageWardrobeCore.appearanceRenderBridges[player] = physicalDepthBridge
worn:clear()
worn:setItem("jacket", originalClothes)
load = ViewpointInvData.load({ main = true }, player)
assert(load == 27 and worn.items[1].item == originalClothes,
    "nested Mirage physical-read boundaries must remain physical")
assert(physicalDepthBridge.physicalWornItemsReadDepth == 1)

local errorBridge = {
    wornTouched = true,
    realWornItems = worn,
    originalWornItems = { { location = "jacket", item = originalClothes } },
    snapshot = { wornItems = { { location = "jacket", item = donorClothes } } },
}
MirageWardrobeCore.appearanceRenderBridges[player] = errorBridge
worn:clear()
worn:setItem("jacket", donorClothes)
failWeightReader = true
local ok, err = pcall(ViewpointInvData.load, { main = true }, player)
assert(not ok and string.find(tostring(err), "weight-reader-failed", 1, true))
assert(worn.items[1].item == donorClothes,
    "even a failed weight read must restore Mirage's render snapshot")
local traceState = ViewpointInvData.chilaSedaMirageWardrobeTrace
traceState.lines = 0
traceState.enabled = false
local logsBeforeDisabledEvent = #traceLogs
Events.OnClothingUpdated.callbacks[1](player)
assert(#traceLogs == logsBeforeDisabledEvent, "wardrobe diagnostics must be runtime-toggleable")
traceState.enabled = true
traceState.lines = 0
local logsBeforeCap = #traceLogs
for _ = 1, 200 do Events.OnClothingUpdated.callbacks[1](player) end
assert(traceState.lines == 160 and #traceLogs == logsBeforeCap + 160,
    "wardrobe diagnostics must enforce their per-process line cap")
print("Mirage Viewpoint weight-read contract passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointMirageWeightReadFixture.lua");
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
