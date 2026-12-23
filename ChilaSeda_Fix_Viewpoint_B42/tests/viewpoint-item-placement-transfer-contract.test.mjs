import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const localLuaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_ViewpointSelectedContainer.lua");
const localLua = fs.readFileSync(localLuaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const vanillaRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua";
const cursor = fs.readFileSync(path.join(vanillaRoot, "server/BuildingObjects/ISPlace3DItemCursor.lua"), "utf8");
const dropAction = fs.readFileSync(path.join(vanillaRoot, "shared/TimedActions/ISDropWorldItemAction.lua"), "utf8");
const contextMenu = fs.readFileSync(path.join(vanillaRoot, "client/ISUI/ISInventoryPaneContextMenu.lua"), "utf8");
const viewpointRoot = "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/lua/client";
const viewpointLoot = fs.readFileSync(path.join(viewpointRoot, "Viewpoint_Loot.lua"), "utf8");
const placementFix = fs.readFileSync(
  "J:/SteamLibrary/steamapps/workshop/content/108600/3816521966/mods/ViewpointPlacementFix/42/media/lua/client/ViewpointPlacementFix.lua",
  "utf8",
);
const accessibleRoot = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/42/media/lua/client");
const resumeWork = fs.readFileSync(path.join(accessibleRoot, "zzzzz_ChilaSeda_ResumeInventoryWork_B42.lua"), "utf8");
const accessibleTrace = fs.readFileSync(path.join(accessibleRoot, "zzzz_ChilaSeda_AccessibleActionFlowTrace.lua"), "utf8");
const jdkBin = resolveJdkBin(modRoot);
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";

test("vanilla and Viewpoint share the same placement queue; selected-container routing caused the root check to fail", () => {
  const callback = contextMenu.slice(contextMenu.indexOf("ISInventoryPaneContextMenu.onPlaceItemOnGround = function"));
  assert.match(callback, /ISPlace3DItemCursor:new\(playerObj, items\)/);

  const create = cursor.slice(cursor.indexOf("function ISPlace3DItemCursor:create"), cursor.indexOf("function ISPlace3DItemCursor:walkTo"));
  assert.ok(create.indexOf("ISWorldObjectContextMenu.transferIfNeeded(self.chr, v)") < create.indexOf("ISDropWorldItemAction:new"));
  assert.match(create, /ISTimedActionQueue\.add\(action\)/);
  assert.match(dropAction, /self\.character:getInventory\(\):containsID\(self\.item:getID\(\)\)/);

  const viewPlace = viewpointLoot.slice(viewpointLoot.indexOf("function ViewpointLoot.place"), viewpointLoot.indexOf("local EQUIPS"));
  assert.match(viewPlace, /fromGround\(item, player:getPlayerNum\(\)\)/);
  assert.match(viewPlace, /ISInventoryPaneContextMenu\.onPlaceItemOnGround\(\{ item \}, player\)/);
  assert.match(localLua, /sourceInPlayerInventory = source and main and source:getOutermostContainer\(\) == main/);
  assert.match(localLua, /placementPickupDestination\(item, main, selected or main\)/);
  assert.match(localLua, /if not pickupToPlayer then\s+return originalTransferFactory\(player, item, source, destination, time/);
});

test("Placement Fix tracks the queue but does not cancel or reset placement actions", () => {
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  const loadOrder = modInfo.match(/^loadModAfter=(.+)$/m)?.[1]?.split(",") ?? [];
  assert.ok(loadOrder.indexOf("ViewpointPlacementFix") > loadOrder.indexOf("ZombieBuddy"));

  const start = placementFix.indexOf("local function commitPlacement(");
  const end = placementFix.indexOf("-- In Viewpoint's 3D view only", start);
  const queueWatcher = placementFix.slice(start, end);
  assert.match(queueWatcher, /pending = \{ cursor = cursor, character = cursor\.character, actions = actions/);
  assert.match(queueWatcher, /if queued\[action\] then return end/);
  assert.doesNotMatch(queueWatcher, /resetQueue|cancelQueue|forceCancel|forceStop/);

  assert.match(resumeWork, /local originalQueueReset = ISTimedActionQueue\.resetQueue/);
  assert.match(resumeWork, /action\.chilaSedaInventoryWorkJob == job/);
  assert.match(resumeWork, /action\.chilaSedaResumeDryingJob == job/);
  assert.doesNotMatch(resumeWork, /ISDropWorldItemAction|ISPlace3DItemCursor/);
  assert.match(accessibleTrace, /local DIAGNOSTIC_CAPTURE_ENABLED = false/);
});

test("placement transfer markers force only placement preparation transfers to root", () => {
  const helperStart = localLua.indexOf("local placementTransferItems =");
  const helperEnd = localLua.indexOf("local function translatedText", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "placement transfer helpers must be present");
  const helpers = localLua.slice(helperStart, helperEnd);
  assert.match(localLua, /cursor\.create = function\(self, \.\.\.\)[\s\S]*?withPlacementTransferItems\(self and self\.items/);
  assert.match(localLua, /placementTrace\("transfer-route"[\s\S]*?reason=" \.\. tostring\(routeReason\)/);
  assert.match(localLua, /dropAction\.isValid = function[\s\S]*?placementTrace\("drop-check"/);
  assert.match(localLua, /placementTrace\("drop-result", "result=placed/);
  assert.match(localLua, /placementTrace\("drop-result", "result=cancelled/);

  const fixture = `local TAG = "[test] "
${helpers}
local main, selected, item, other = {}, {}, {}, {}
local player, floor, bag = {}, {}, {}
local result, reason
withPlacementTransferItems({ item }, function()
    result, reason = placementPickupDestination(item, main, selected)
    assert(result == main, "placement preparation must leave the item in the root inventory")
    assert(reason == "place-action-requires-root")
end)
assert(placementTransferItems[item] == nil, "the temporary marker must be cleared after cursor creation")
assert(placementPickupDestination(other, main, selected) == selected,
    "ordinary world pickups must still use the selected backpack")
assert(shouldRoutePickupToSelected(player, item, floor, false, main, main, selected),
    "an external ground pickup should use the selected-container routing branch")
assert(not shouldRoutePickupToSelected(player, item, bag, true, main, main, selected),
    "an item already in a nested player bag must keep vanilla's requested root destination")
local first, second, third = withPlacementTransferItems({}, function() return "a", nil, "c" end)
assert(first == "a" and second == nil and third == "c", "cursor return values must pass through")
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-placement-transfer-"));
  try {
    const luaPath = path.join(tempDir, "placement-transfer-contract.lua");
    fs.writeFileSync(luaPath, fixture, "utf8");
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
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
