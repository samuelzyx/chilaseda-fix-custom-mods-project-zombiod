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
  "42/media/lua/client/zzzzzz_ChilaSeda_ViewpointEquippedBagRefresh.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const viewpointRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/lua/client";
const viewpointScreen = fs.readFileSync(
  path.join(viewpointRoot, "Viewpoint_InvScreen.lua"),
  "utf8",
);
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const vanillaPage = fs.readFileSync(
  path.join(gameRoot, "media/lua/client/ISUI/ISInventoryPage.lua"),
  "utf8",
);
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("equipping a hand bag refreshes Viewpoint's native backpack list", () => {
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(viewpointScreen, /Events\.OnEquipSecondary\.Add\(changed\)/);
  assert.match(viewpointScreen, /self\.bags = D\.bags\(inventory\)/);
  assert.match(vanillaPage, /function ISInventoryPage:refreshBackpacks\(\)/);
  assert.match(vanillaPage, /item:getCategory\(\) == "Container" and playerObj:isEquipped\(item\)/);
  assert.match(lua, /Events\.OnEquipSecondary/);
  assert.match(lua, /reason=post-update-tick/);
  assert.match(lua, /Events\.OnTick\.Remove\(callback\)/);
  assert.match(lua, /page\.refreshBackpacks, page/);
  assert.match(lua, /eventPlayer ~= player/);
  assert.match(lua, /pcall\(getSpecificPlayer, 0\)/);
  assert.match(lua, /pcall\(getPlayerInventory, 0\)/);
  assert.match(lua, /pcall\(refresh, label, player\)/);
  assert.doesNotMatch(lua, /eventPlayer:getPlayerNum/);
  assert.match(lua, /secondary-container-not-listed/);
  assert.match(lua, /MAX_TRACE_LINES = 24/);
  assert.match(lua, /chilaSedaEquippedBagRefreshTraceEnabled/);

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-secondary-bag-"));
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
local function makeEvent()
    local event = { callbacks = {} }
    function event.Add(callback) table.insert(event.callbacks, callback) end
    return event
end
Events = {
    OnEquipPrimary = makeEvent(),
    OnEquipSecondary = makeEvent(),
    OnClothingUpdated = makeEvent(),
    OnTick = makeEvent(),
}
function Events.OnTick.Remove(callback)
    for index, current in ipairs(Events.OnTick.callbacks) do
        if current == callback then table.remove(Events.OnTick.callbacks, index); return end
    end
end
local logs = {}
ViewpointInventory = { chilaSedaEquippedBagRefreshTraceEnabled = true }
print = function(message) table.insert(logs, tostring(message)) end
local bagInventory = {}
local bag = {}
function bag:IsInventoryContainer() return true end
function bag:getInventory() return bagInventory end
local player = {}
player.wornInventories = {}
function player:getSecondaryHandItem() return bag end
local foreignMethodCalls = 0
local npc = setmetatable({}, { __index = function(_, key)
    if key == "getPlayerNum" then
        return function() foreignMethodCalls = foreignMethodCalls + 1; error("NPC lacks player index") end
    end
end })
local remote = {}
function remote:getPlayerNum() foreignMethodCalls = foreignMethodCalls + 1; return 1 end
local brokenPlayer = {}
function brokenPlayer:getPlayerNum() foreignMethodCalls = foreignMethodCalls + 1; error("player number unavailable") end
local page = { backpacks = {}, refreshCalls = 0 }
function page:refreshBackpacks()
    self.refreshCalls = self.refreshCalls + 1
    self.backpacks = { { inventory = bagInventory } }
    for _, inventory in ipairs(player.wornInventories) do
        table.insert(self.backpacks, { inventory = inventory })
    end
end
getSpecificPlayer = function(playerNum) assert(playerNum == 0); return player end
getPlayerInventory = function(playerNum) assert(playerNum == 0); return page end
ViewpointInventory = { chilaSedaEquippedBagRefreshTraceEnabled = true }
ViewpointInvScreen = { instance = { dirty = false } }
` + lua + String.raw`
assert(#Events.OnEquipSecondary.callbacks == 1)
assert(#Events.OnEquipPrimary.callbacks == 1)
assert(#Events.OnClothingUpdated.callbacks == 1)
Events.OnEquipPrimary.callbacks[1](npc)
assert(page.refreshCalls == 0)
assert(string.find(logs[1], "event=primary result=skipped reason=event-character-not-local-player", 1, true))
Events.OnEquipPrimary.callbacks[1](nil)
Events.OnEquipPrimary.callbacks[1](remote)
Events.OnEquipPrimary.callbacks[1](brokenPlayer)
assert(page.refreshCalls == 0)
assert(foreignMethodCalls == 0)
getSpecificPlayer = function() error("player lookup failed") end
local callbackOk = pcall(Events.OnEquipPrimary.callbacks[1], player)
assert(callbackOk, "event callback should protect a failed local-player lookup")
assert(string.find(logs[#logs], "reason=player-lookup-failed", 1, true))
getSpecificPlayer = function(playerNum) assert(playerNum == 0); return player end
local originalGetPlayerInventory = getPlayerInventory
getPlayerInventory = function() error("inventory page lookup failed") end
callbackOk = pcall(Events.OnEquipPrimary.callbacks[1], player)
assert(callbackOk, "event callback should protect a failed inventory-page lookup")
assert(string.find(logs[#logs], "reason=inventory-page-lookup-failed", 1, true))
getPlayerInventory = originalGetPlayerInventory
Events.OnEquipSecondary.callbacks[1](player)
assert(page.refreshCalls == 1)
assert(ViewpointInvScreen.instance.dirty == true)
assert(page.backpacks[1].inventory == bagInventory)
assert(string.find(logs[#logs], "event=secondary result=refreshed secondary-container=listed", 1, true))
Events.OnEquipPrimary.callbacks[1](player)
Events.OnClothingUpdated.callbacks[1](player)
assert(page.refreshCalls == 2, "clothing refresh waits until after the item state updates")
assert(#Events.OnTick.callbacks == 1, "one post-update refresh must be queued")
local wornBagOne, wornBagTwo = {}, {}
player.wornInventories = { wornBagOne, wornBagTwo }
Events.OnTick.callbacks[1]()
assert(#Events.OnTick.callbacks == 0, "deferred callback must remove itself")
assert(page.refreshCalls == 3 and #page.backpacks == 3,
  "the hand container and both worn backpack containers must appear")
assert(page.backpacks[2].inventory == wornBagOne and page.backpacks[3].inventory == wornBagTwo,
  "all equipped bag icons must be rebuilt from the final player state")
page.refreshBackpacks = function(self) self.backpacks = {} end
Events.OnEquipSecondary.callbacks[1](player)
assert(string.find(logs[#logs], "reason=secondary-container-not-listed", 1, true))
page.refreshBackpacks = nil
Events.OnEquipSecondary.callbacks[1](player)
assert(string.find(logs[#logs], "reason=refreshBackpacks-unavailable", 1, true))
page.refreshBackpacks = function(self)
    self.refreshCalls = self.refreshCalls + 1
    self.backpacks = { { inventory = bagInventory } }
end
ViewpointInventory.chilaSedaEquippedBagRefreshTraceEnabled = false
local logsBeforeDisabledTrace = #logs
Events.OnEquipSecondary.callbacks[1](player)
assert(page.refreshCalls == 4, "refresh behavior continues with diagnostics disabled")
assert(#logs == logsBeforeDisabledTrace, "diagnostics can be disabled at runtime")
ViewpointInventory.chilaSedaEquippedBagRefreshTraceEnabled = true
Events.OnEquipSecondary.callbacks[1](player)
assert(page.refreshCalls == 5)
assert(#logs > logsBeforeDisabledTrace, "diagnostics can be re-enabled at runtime")
print("secondary bag refresh fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointSecondaryBagRefreshFixture.lua");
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
