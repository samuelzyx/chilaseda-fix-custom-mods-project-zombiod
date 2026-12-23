import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/zzzzzzzzzzzz_ChilaSeda_ViewpointVehicleTreeCollisionScan.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);
const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");

test("tree scan uses vanilla chop tags, window eligibility, and magenta tree tiles", () => {
  assert.match(lua, /ItemTag\.CHOP_TREE/);
  assert.match(lua, /getClosestWindow/);
  assert.match(lua, /"isOpen"/);
  assert.match(lua, /square:HasTree\(\)/);
  assert.match(lua, /RenderGhostTileColor/);
  assert.match(lua, /ISVehicleMenu\.showRadialMenu/);
  assert.match(lua, /Events\.OnPostRender\.Add\(Scan\.render\)/);
  assert.match(lua, /local function viewpointIsOn\(\)/);
  assert.match(lua, /RADIUS = 50/);
  assert.match(lua, /scanTick % 6 ~= 0/);

  for (const locale of ["EN", "ES", "ES_CL", "ES_MX"]) {
    const file = path.join(modRoot, `42/media/lua/shared/Translate/${locale}/UI.json`);
    const source = fs.readFileSync(file, "utf8");
    const catalog = JSON.parse(source);
    const keys = [...source.matchAll(/"((?:\\.|[^"\\])*)"\s*:/g)].map((match) => match[1]);
    assert.equal(new Set(keys).size, keys.length, `${locale} catalog must not have duplicate keys`);
    assert.ok(catalog.UI_ChilaSeda_ViewpointTreeScan_Enable);
    assert.ok(catalog.UI_ChilaSeda_ViewpointTreeScan_Disable);
    assert.ok(catalog.UI_ChilaSeda_ViewpointTreeScan_Blocked);
    assert.ok(catalog.UI_ChilaSeda_ViewpointTreeScan_BlockedNoAxe);
    assert.ok(catalog.UI_ChilaSeda_ViewpointTreeScan_BlockedWindow);
    assert.ok(catalog.UI_ChilaSeda_ViewpointTreeScan_BlockedWindowUnavailable);
  }

  const fixture = `
local handlers, traces, ghostTiles, haloMessages = {}, {}, {}, {}
print = function(value) traces[#traces + 1] = tostring(value) end
ItemTag = { CHOP_TREE = "chop_tree" }
local window = { open = true, destroyed = false,
  isOpen = function(self) return self.open end,
  isDestroyed = function(self) return self.destroyed end,
  isOpenable = function() return true end }
local part = { getWindow = function() return window end }
local tagged = { broken = false, isBroken = function(self) return self.broken end,
  hasTag = function(self, tag) return tag == ItemTag.CHOP_TREE end }
inventoryAxes = {}
local inventory = { getAllEvalRecurse = function(_, predicate)
  local result = {}
  for _, item in ipairs(inventoryAxes) do if predicate(item) then result[#result + 1] = item end end
  return { size = function() return #result end }
end }
local vehicle = { getClosestWindow = function() return part end,
  getX = function() return 10.2 end, getY = function() return 10.2 end, getZ = function() return 0 end }
local player = { getPlayerNum = function() return 0 end, getVehicle = function() return vehicle end,
  getPrimaryHandItem = function() return nil end, getSecondaryHandItem = function() return nil end,
  getInventory = function() return inventory end }
local menu = { visible = false, slices = {}, isReallyVisible = function(self) return self.visible end,
  clear = function(self) self.slices = {} end,
  addSlice = function(self, label, icon, fn, arg)
    self.slices[#self.slices + 1] = { label, icon, fn, arg, text = label, command = { fn, arg } }
  end }
getPlayerRadialMenu = function() return menu end
getTexture = function(path) return path end
getText = function(key) return key end
HaloTextHelper = { addText = function(_, message) haloMessages[#haloMessages + 1] = message end }
ISVehiclePartMenu = { onOpenCloseWindow = function(_, _, open) window.open = open end }
ISVehicleMenu = { showRadialMenu = function()
  if menu.visible then menu.visible = false else menu:clear(); menu.visible = true end
end }
Events = { OnPostRender = { Add = function(fn) handlers.render = fn end },
  OnTick = { Add = function(fn) handlers.tick = fn end }, OnGameStart = { Add = function(fn) handlers.start = fn end } }
local viewMode = true
Viewpoint = { Loot = { viewOn = function() return viewMode end } }
IsoSprite = { new = function() return {
  LoadSingleTexture = function() end,
  RenderGhostTileColor = function(_, x, y, z, r, g, b, a)
    ghostTiles[#ghostTiles + 1] = { x, y, z, r, g, b, a }
  end,
} end }
getNumActivePlayers = function() return 1 end
getSpecificPlayer = function() return player end
getCell = function() return { getGridSquare = function(_, x, y, z)
  return { HasTree = function() return (x == 11 and y == 10) or (x == 10 and y == 11)
    or (x == 60 and y == 10) or (x == 61 and y == 10) end }
end } end
${lua}
assert(handlers.render ~= nil, "world renderer is registered")
assert(handlers.tick ~= nil, "cached tile scan is refreshed from OnTick")
local previousRadialHook = ISVehicleMenu.showRadialMenu
local lateVanillaOverwrite = function(player, ...)
  return previousRadialHook(player, ...)
end
ISVehicleMenu.showRadialMenu = lateVanillaOverwrite
handlers.tick()
assert(ISVehicleMenu.showRadialMenu ~= lateVanillaOverwrite, "tick restores hook after a late mod overwrite")
ISVehicleMenu.showRadialMenu(player)
assert(#menu.slices == 1 and menu.slices[1][1] == "UI_ChilaSeda_ViewpointTreeScan_Blocked",
  "the radial exposes exactly one visibly blocked action after a late wrapper overwrite")
local noAxe, noAxeReason = menu.slices[1][3](menu.slices[1][4])
assert(noAxe == false and noAxeReason == "axe-unavailable", "a blocked attempt cannot activate without an axe")
assert(haloMessages[#haloMessages] == "UI_ChilaSeda_ViewpointTreeScan_BlockedNoAxe",
  "blocked no-axe attempt explains the missing tool in Halo Notes")
menu.visible = false
inventoryAxes = { tagged }
window.open = false
ISVehicleMenu.showRadialMenu(player)
assert(#menu.slices == 1 and menu.slices[1][1] == "UI_ChilaSeda_ViewpointTreeScan_Blocked",
  "a closed intact window keeps the radial action blocked")
local noWindow, noWindowReason = menu.slices[1][3](menu.slices[1][4])
assert(noWindow == false and noWindowReason == "window-needs-lowering",
  "closed intact window prevents activation")
assert(haloMessages[#haloMessages] == "UI_ChilaSeda_ViewpointTreeScan_BlockedWindow",
  "blocked window attempt asks the player to lower it through Halo Notes")
menu.visible = false
window.open = true
ISVehicleMenu.showRadialMenu(player)
assert(#menu.slices == 1 and menu.slices[1][1] == "UI_ChilaSeda_ViewpointTreeScan_Enable",
  "inventory axe is sufficient after the player lowers the window")
assert(menu.slices[1][2] == "media/ui/chop_tree.png", "radial action uses the vanilla chop-tree icon")
local enabled, reason = menu.slices[1][3](menu.slices[1][4])
assert(enabled and reason == "enabled", "radial action activates the scan")
menu.visible = false
handlers.render()
assert(#ghostTiles == 3, "tree squares at 1 and 50 tiles are painted, while the 51-tile tree is outside the radius")
assert(ghostTiles[1][4] == 1 and ghostTiles[1][5] == 0 and ghostTiles[1][6] == 0.88,
  "tree squares use the bright magenta highlight")
menu.visible = false
ISVehicleMenu.showRadialMenu(player)
assert(menu.slices[1][1] == "UI_ChilaSeda_ViewpointTreeScan_Disable", "active detector exposes stop action")
menu.slices[1][3](menu.slices[1][4])
assert(window.open == false, "stopping detection restores the window to its initial closed position")
local markerCountAfterStop = #ghostTiles
handlers.render()
assert(#ghostTiles == markerCountAfterStop, "stopping detection ends further collision searching and drawing")
assert(#ghostTiles == 3, "stopping detection ends the active search")
window.destroyed = true
menu.visible = false
ISVehicleMenu.showRadialMenu(player)
assert(menu.slices[1][1] == "UI_ChilaSeda_ViewpointTreeScan_Enable",
  "broken glass counts as an open window")
local brokenWindowEnabled = menu.slices[1][3](menu.slices[1][4])
assert(brokenWindowEnabled == true, "broken glass permits the scan")
menu.visible = false
local drawnBeforeLeaving = #ghostTiles
viewMode = false
handlers.render()
assert(#ghostTiles == drawnBeforeLeaving, "tree scan never draws outside Viewpoint")
ISVehicleMenu.showRadialMenu(player)
assert(#menu.slices == 0, "tree scan option stays out of the isometric radial")
menu.visible = false
for _ = 1, 6 do handlers.tick() end
handlers.render()
assert(#ghostTiles == drawnBeforeLeaving, "leaving Viewpoint ends the active search")
assert(window.destroyed == true, "stopping after broken glass does not alter the destroyed window")
menu.visible = false
ISVehicleMenu.showRadialMenu(player)
assert(#menu.slices == 0, "the scan is inactive and hidden after leaving Viewpoint")
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-tree-scan-contract-"));
  try {
    const script = path.join(tempDir, "contract.lua");
    fs.writeFileSync(script, fixture, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`,
      "ForageCalibrationKahluaContract", script], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
