import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaRoot = path.join(modRoot, "42/media/lua/client");
const selected = fs.readFileSync(path.join(luaRoot, "ChilaSeda_ViewpointSelectedContainer.lua"), "utf8");
const pickup = fs.readFileSync(path.join(luaRoot, "zzz_ChilaSeda_ViewpointNativeForagePickup.lua"), "utf8");
const vanillaPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/Foraging/ISBaseIcon.lua";
const vanilla = fs.readFileSync(vanillaPath, "utf8");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("forage destinations use container labels/icons and suppress Alt+G prompt over vanilla menu", () => {
  assert.match(vanilla, /backPackOption = subMenu:addOption\([\s\S]*?backPackOption\.itemForTexture = bpItem/);
  assert.match(vanilla, /plInvOption\.iconTexture = getTexture\("media\/ui\/Icon_InventoryBasic\.png"\)/);
  assert.match(selected, /option\.name = translatedText\("UI_ChilaSeda_Viewpoint_PutInDestination"/);
  assert.match(selected, /option\.iconTexture = containerIcon\(container\)/);
  assert.match(selected, /option\.itemForTexture = nil/);
  assert.match(pickup, /ChilaSedaViewpointForageContextMenu/);
  for (const locale of ["EN", "ES", "ES_MX"]) {
    const catalog = JSON.parse(fs.readFileSync(path.join(modRoot,
      `42/media/lua/shared/Translate/${locale}/UI.json`), "utf8"));
    assert.equal(catalog.UI_ChilaSeda_Viewpoint_PutInDestination,
      locale === "EN" ? "Put in %1" : "Poner en %1");
  }

  const formatterStart = selected.indexOf("local function formatForageIconContextMenu(");
  const formatterEnd = selected.indexOf("local storedItemNoticeAt", formatterStart);
  assert.ok(formatterStart >= 0 && formatterEnd > formatterStart, "forage menu formatter block exists");
  const guardStart = pickup.indexOf("local function destinationMenuVisible()");
  const guardEnd = pickup.indexOf("local function pickupKeyName()", guardStart);
  assert.ok(guardStart >= 0 && guardEnd > guardStart, "prompt visibility guard block exists");

  const fixture = `
local function translatedText(_, name) return "Poner en " .. name end
local function containerIcon(container) return container.icon end
local destinationName = function(_, container) return container.name end
local forageMenuTraceCount = 0
local player = {}
local root = { name = "Inventario", icon = "inventory-icon" }
local backpack = { name = "Mochila", icon = "backpack-icon" }
local getSpecificPlayer = function(num) assert(num == 0); return player end
local submenu = { options = {}, calcWidth = function() return 177 end,
  setWidth = function(self, width) self.width = width end,
  calcHeight = function(self) self.heightRecalculated = true end }
local context = { options = {}, getSubMenu = function(_, id) assert(id == 1); return submenu end,
  isVisible = function(self) return self.visible end }
local icon = { player = 0 }
icon.onClickContext = function() end
submenu.options = {
  { target = icon, onSelect = icon.onClickContext, param4 = root,
    name = "Poner en contenedor (Inventario)", itemForTexture = { texture = "find-icon" } },
  { target = icon, onSelect = icon.onClickContext, param4 = backpack,
    name = "Poner en contenedor (Mochila)", itemForTexture = { texture = "find-icon" } },
}
context.options = { { target = icon, subOption = 1 } }
context.visible = true
local getPlayerContextMenu = function(num) assert(num == 0); return context end
local TAG = "test"
local packValues = function(...) return { n = select("#", ...), ... } end
local unpackValues = table.unpack or unpack
ISBaseIcon = { doContextMenu = function() return false, "vanilla" end }
Events = { OnGameStart = { Add = function() end } }
${selected.slice(formatterStart, formatterEnd)}
local result, reason = ISBaseIcon.doContextMenu(icon)
assert(result == false and reason == "vanilla", "original vanilla return values are preserved")
assert(submenu.options[1].name == "Poner en Inventario", "root inventory row has concise destination label")
assert(submenu.options[2].name == "Poner en Mochila", "backpack row has concise destination label")
assert(submenu.options[1].iconTexture == "inventory-icon", "inventory row uses destination icon")
assert(submenu.options[2].iconTexture == "backpack-icon", "backpack row uses destination icon")
assert(submenu.options[1].itemForTexture == nil and submenu.options[2].itemForTexture == nil,
  "rows no longer reuse the found item's icon")
assert(submenu.width == 177 and submenu.heightRecalculated, "submenu dimensions follow concise labels")
assert(ChilaSedaViewpointForageContextMenu == context, "the active vanilla menu is exposed to the prompt guard")
assert(forageMenuTraceCount == 1, "formatting emits one bounded runtime diagnostic")
${pickup.slice(guardStart, guardEnd)}
assert(destinationMenuVisible(), "Alt+G prompt is suppressed while the forage context menu is visible")
context.visible = false
assert(not destinationMenuVisible() and ChilaSedaViewpointForageContextMenu == nil,
  "the Alt+G prompt guard clears after the context menu closes")
ViewpointInteract = { ChilaSedaDestinationMenuActive = true }
assert(destinationMenuVisible(), "existing Viewpoint destination actions still suppress the prompt")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-forage-context-menu-"));
  try {
    const luaPath = path.join(tempDir, "contract.lua");
    fs.writeFileSync(luaPath, fixture, "utf8");
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`,
      "ForageCalibrationKahluaContract", luaPath], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
