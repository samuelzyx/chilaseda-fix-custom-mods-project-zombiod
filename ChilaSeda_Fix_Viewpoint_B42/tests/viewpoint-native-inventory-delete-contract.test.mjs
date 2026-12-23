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
  "42/media/lua/client/zzzzzzzzzzzz_ChilaSeda_ViewpointNativeInventoryDelete.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");
const viewpointRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint";
const vanillaJournal = fs.readFileSync(
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/ISUI/ISUIWriteJournal.lua",
  "utf8",
);
const viewpointModInfo = fs.readFileSync(path.join(viewpointRoot, "common/mod.info"), "utf8");
const viewpointClient = path.join(viewpointRoot, "42/media/lua/client");
const viewpointGrid = fs.readFileSync(path.join(viewpointClient, "Viewpoint_InvGrid.lua"), "utf8");
const viewpointInput = fs.readFileSync(path.join(viewpointClient, "Viewpoint_InvInput.lua"), "utf8");
const viewpointPad = fs.readFileSync(path.join(viewpointClient, "Viewpoint_InvPad.lua"), "utf8");
const viewpointStyle = fs.readFileSync(path.join(viewpointClient, "Viewpoint_InvStyle.lua"), "utf8");
const gameUi = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/ui";
const contextMenuIconsRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3634921763/mods/SimpleContextMenuIcons";
const contextMenuAliases = fs.readFileSync(
  path.join(contextMenuIconsRoot, "42/media/lua/client/cmi/simple/configuration/Aliases.lua"),
  "utf8",
);
const contextMenuOptions = fs.readFileSync(
  path.join(contextMenuIconsRoot, "42/media/lua/client/cmi/simple/configuration/Options.lua"),
  "utf8",
);

test("Viewpoint 0.1.7 exposes the verified footer, click, and controller hit paths", () => {
  assert.match(viewpointModInfo, /^modversion=0\.1\.7\.2$/m);
  assert.match(viewpointGrid, /function G:footer\(ui, view, chosen, y\)/);
  assert.match(viewpointGrid, /IGUI_invpage_Loot_all/);
  assert.match(viewpointGrid, /kind = "takeAll"/);
  assert.match(viewpointGrid, /\{ "sendSelected", send, true \}.*\{ "clearSelected"/s);
  assert.match(viewpointGrid, /function G:hit\(mx, my\)/);
  assert.match(viewpointGrid, /table\.insert\(self\.hits, \{ x = x, y = y, w = w, h = h, target = target \}\)/);
  assert.match(viewpointInput, /function Screen:click\(h\)/);
  assert.match(viewpointInput, /elseif kind == "sendSelected" then/);
  assert.match(lua, /chilaSedaDeleteAllNearby/);
  assert.match(lua, /kind == DELETE_ALL_KIND/);
  assert.match(lua, /viewpoint-native-inventory-delete-all/);
  assert.match(vanillaJournal, /setImage\(getTexture\("media\/ui\/trashIcon\.png"\)\)/);
  assert.match(lua, /media\/ui\/LootableMaps\/map_garbage\.png/);
  assert.match(lua, /function loadContextDeleteIcon\(\)/);
  assert.match(lua, /manager\.FindItem, manager, "Base\.Garbagebag"/);
  assert.match(lua, /source=" \.\. tostring\(trashIconSource\)/);
  assert.match(lua, /vanilla-fallback=media\/ui\/Entity\/icon_clear_fluids\.png/);
  assert.match(lua, /style\.button\(ui, m, xButton, buttonY, buttonWidth, buttonH,[\s\S]*?deleteAllIcon and "" or label, over, off, false\)/);
  assert.match(lua, /style\.icon\(ui, deleteAllIcon,[\s\S]*?iconSize/);
  assert.match(lua, /section = section, label = label/);
  assert.match(lua, /takeAllHit\.target\.label = takeAllLabel/);
  assert.match(lua, /addHit\(\{ grid = self, kind = button\.kind, label = button\.label \}/);
  assert.match(lua, /TakeSameTypeOneContainer\.png/);
  assert.match(lua, /loadContextMenuIcon\("ContextMenu_Grab_all"/);
  assert.match(lua, /loadContextMenuIcon\("ContextMenu_Drop"/);
  assert.match(lua, /loadContextMenuIcon\("UI_chat_Clear"/);
  assert.match(lua, /media\/ui\/MP\/mp_ui_droplist\.png/);
  assert.match(lua, /Tickbox_Cross\.png/);
  assert.match(contextMenuAliases, /drop = "Drop\.png"/);
  assert.match(contextMenuAliases, /grabAll = "GrabAll\.png"/);
  assert.match(contextMenuOptions, /\["ContextMenu_Drop"\] = aliases\.drop/);
  assert.match(contextMenuOptions, /\["ContextMenu_Grab_all"\] = aliases\.grabAll/);
  for (const icon of ["Drop.png", "GrabAll.png"]) {
    assert.ok(fs.existsSync(path.join(contextMenuIconsRoot, "common/media/ui/cmi/simple", icon)),
      `missing Simple Context Menu Icons texture: ${icon}`);
  }
  for (const icon of ["inventoryPanes/TakeSameTypeOneContainer.png",
    "inventoryPanes/TransferSameTypeOneContainer.png", "inventoryPanes/Tickbox_Cross.png",
    "Entity/icon_clear_fluids.png", "MP/mp_ui_droplist.png",
    "cursor_normal.png"]) {
    assert.ok(fs.existsSync(path.join(gameUi, icon)), `missing vanilla icon: ${icon}`);
  }
  assert.match(viewpointStyle, /function S\.button\([\s\S]*?S\.softEdge\([\s\S]*?S\.textCentre\([\s\S]*?S\.bright[\s\S]*?S\.muted[\s\S]*?end/s);
  assert.match(viewpointPad, /\{ hits = self\.inventory\.hits, grid = self\.inventory \}/);
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(modInfo, /^loadModAfter=.*ChilaSeda_AccessibleActions_B42/m);
  assert.match(modInfo, /^loadModAfter=.*ContextMenuIconsCore/m);
  assert.match(modInfo, /^loadModAfter=.*SimpleContextMenuIcons/m);
  assert.match(lua, /chilaSedaDeleteSelected/);
  assert.match(lua, /TRACE_LIMIT = 24/);
  assert.match(readme, /^## Version 2\.0\.210 \(local diagnostic build\)$/m);
  assert.match(readme, /Reserves space inside each eligible nearby-container header/);
});
test("the native footer adds a selected-item delete button and safely routes confirmation", () => {
  const gameJar =
    process.env.PZ_PROJECT_ZOMBOID_JAR ??
    "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const jdkBin = resolveJdkBin(modRoot);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-native-delete-"));
  try {
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);

const fixture = String.raw`
local logs, buttons, textRightPositions, icons, headerWidths = {}, {}, {}, {}, {}
print = function(message) logs[#logs + 1] = tostring(message) end
UIFont = { Small = "small" }
local translations = {
  ContextMenu_Drop = "Soltar",
  ContextMenu_Grab = "Grab",
  UI_chat_Clear = "Limpiar",
  UI_ChilaSeda_DeleteItem_Button = "Eliminar",
  UI_ChilaSeda_DeleteAllContainer_Button = "Borrar todo",
  IGUI_invpage_Loot_all = "Tomar todo",
}
getText = function(key) return translations[key] or key end
getTexture = function(path) return { path = path } end
getTextManager = function()
  return { MeasureStringX = function(_, font, label) return #label * 6 end }
end
ContextMenuIcons = {
  preferences = { iconPackName = "simple" },
  iconPacks = {
    simple = {
      settings = { textureFolderName = "simple" },
      options = { inventory = {
        ContextMenu_Drop = "Drop.png",
        ContextMenu_Grab_all = "GrabAll.png",
      } },
    },
  },
}
ViewpointInvStyle = {
  panelEdge = "edge",
  muted = "muted",
  rect = function() end,
  fit = function(text) return text end,
  text = function() end,
  weight = function(value) return tostring(value) end,
  icon = function(_, texture, x, y, size, alpha)
    icons[#icons + 1] = { texture = texture, x = x, y = y, size = size, alpha = alpha }
  end,
  button = function(_, _, x, y, w, h, label, over, off, strong)
    buttons[#buttons + 1] = { x = x, y = y, w = w, h = h, label = label, off = off, strong = strong, api = "native" }
  end,
  textRight = function(_, text, right) textRightPositions[#textRightPositions + 1] = { text=text, right=right } end,
}
local itemA, itemB = { name = "A" }, { name = "B" }
local selectedStack = { items = { itemA, itemB }, count = 2, weight = 1.5 }
local container = {}
local mainGrid = {
  mine = true, x = 0, w = 320, m = { pad = 4, header = 32, font = 14 },
  hits = {}, selectedStacks = { selectedStack },
}
local nearbyGrid = {
  mine = false, x = 0, w = 320, m = mainGrid.m, hits = {}, selectedStacks = {},
}
local function chosen(grid, selected)
  assert(type(selected) == "table")
  return grid.selectedStacks
end
local function items(stacks)
  local result, seen = {}, {}
  for _, stack in ipairs(stacks) do
    for _, item in ipairs(stack.items) do
      if not seen[item] then seen[item] = true; result[#result + 1] = item end
    end
  end
  return result
end
ViewpointInvData = {
  chosen = chosen,
  items = items,
  words = function(_, fallback, count, weight)
    return tostring(count) .. " selected, " .. tostring(weight) .. " weight"
  end,
}
local originalFooterCalls, originalClickCalls = 0, 0
ViewpointInvGrid = {
  footer = function() originalFooterCalls = originalFooterCalls + 1 end,
  header = function(self, ui, section, shown, x, y, w, view)
    headerWidths[#headerWidths + 1] = w
    local right = x + w - self.m.pad
    local weight = "50 / 80"
    ViewpointInvStyle.textRight(ui, weight, right, y, ViewpointInvStyle.muted)
    right = right - getTextManager():MeasureStringX(UIFont.Small, weight) - self.m.pad * 2
    local takeWidth = getTextManager():MeasureStringX(UIFont.Small, "Tomar todo") + self.m.pad * 2
    local takeX = right - takeWidth
    buttons[#buttons + 1] = { x = takeX, y = y + 2, w = takeWidth, h = self.m.header - 4, label = "Tomar todo" }
    table.insert(self.hits, { x = takeX, y = y + 2, w = takeWidth, h = self.m.header - 4,
      target = { kind = "takeAll", section = section } })
    right = takeX - self.m.pad
    ViewpointInvStyle.textRight(ui, "2 objetos", right, y, ViewpointInvStyle.muted)
  end,
}
ViewpointInvScreen = {
  click = function() originalClickCalls = originalClickCalls + 1 end,
  track = function(self) self.hint = self.hover and self.hover.label; return "tracked" end,
}
local apiCalls = {}
ChilaSedaConfirmItemDelete = {
  confirmSelectedInventoryItems = function(playerIndex, selected, source)
    apiCalls[#apiCalls + 1] = { playerIndex = playerIndex, items = selected, source = source }
    return true, "confirmation-open", #selected
  end,
}
` + lua + String.raw`
local contractStage = "patch-loaded"
local iconTrace
for _, message in ipairs(logs) do
  if message:find("event=action-icons", 1, true) then iconTrace = message end
end
assert(iconTrace and iconTrace:find("take=media/ui/cmi/simple/GrabAll.png", 1, true)
    and iconTrace:find("drop=media/ui/cmi/simple/Drop.png", 1, true)
    and iconTrace:find("clear=media/ui/inventoryPanes/Tickbox_Cross.png", 1, true),
  "the bounded icon trace must report selected-pack textures and the vanilla Clear fallback")
local ok, err = pcall(function()
local view = { hover = nil }
local screen = { selected = { [container] = { itemA = true } } }
contractStage = "footer-render"
ViewpointInvGrid.footer(mainGrid, {}, view, mainGrid.selectedStacks, 200)
local footerLabels = {}
for _, hit in ipairs(mainGrid.hits) do
  if hit.target.label then footerLabels[#footerLabels + 1] = { x = hit.x, label = hit.target.label } end
end
table.sort(footerLabels, function(a, b) return a.x < b.x end)
local labels = {}
for _, hit in ipairs(footerLabels) do labels[#labels + 1] = hit.label end
assert(labels[1] == "Limpiar" and labels[2] == "Eliminar" and labels[3] == "Soltar",
  "Delete must sit between Clear and Drop in the native inventory footer")
assert(#icons == 3 and icons[1].texture.path == "media/ui/cmi/simple/Drop.png"
    and icons[2].texture.path == "media/ui/LootableMaps/map_garbage.png"
    and icons[3].texture.path == "media/ui/inventoryPanes/Tickbox_Cross.png",
  "the footer must draw native transfer, delete and clear icons in action order")
local deleteHit
for _, hit in ipairs(mainGrid.hits) do
  if hit.target.kind == "chilaSedaDeleteSelected" then deleteHit = hit.target end
end
assert(deleteHit and deleteHit.grid == mainGrid, "the delete button must have a native Viewpoint hit target")
local previousSelection = screen.selected
contractStage = "confirmation-click"
ViewpointInvScreen.click(screen, deleteHit)
contractStage = "confirmation-api-call-count"
assert(#apiCalls == 1, "own-inventory request did not reach the confirmation helper")
contractStage = "confirmation-selected-items"
assert(#apiCalls == 1 and apiCalls[1].playerIndex == 0
    and #apiCalls[1].items == 2 and apiCalls[1].items[1] == itemA and apiCalls[1].items[2] == itemB,
  "the footer must pass only deduplicated selected stack items to the confirmation API")
contractStage = "confirmation-source"
assert(apiCalls[1].source == "viewpoint-native-inventory-footer")
contractStage = "confirmation-clears-selection"
assert(screen.selected ~= previousSelection and type(screen.selected) == "table",
  "selection clears after a confirmation dialog opens")
contractStage = "confirmation-avoids-original-click"
assert(originalClickCalls == 0, "the custom action must not fall through to the vanilla click dispatcher")

nearbyGrid.selectedStacks = { selectedStack }
buttons = {}
nearbyGrid.hits = {}
ViewpointInvGrid.footer(nearbyGrid, {}, view, nearbyGrid.selectedStacks, 200)
local nearbyLabels = {}
for _, hit in ipairs(nearbyGrid.hits) do
  if hit.target.label then nearbyLabels[#nearbyLabels + 1] = { x = hit.x, label = hit.target.label } end
end
table.sort(nearbyLabels, function(a, b) return a.x < b.x end)
assert(nearbyLabels[1].label == "Limpiar" and nearbyLabels[2].label == "Eliminar" and nearbyLabels[3].label == "Grab",
  "Delete must also appear between Clear and Grab in the nearby-container footer")
deleteHit = nil
for _, hit in ipairs(nearbyGrid.hits) do
  if hit.target.kind == "chilaSedaDeleteSelected" then deleteHit = hit.target end
end
assert(deleteHit and deleteHit.grid == nearbyGrid, "nearby loot must have a native Viewpoint delete hit target")
screen.selected = { [container] = { itemA = true, itemB = true } }
local nearbyPreviousSelection = screen.selected
contractStage = "nearby-click"
ViewpointInvScreen.click(screen, deleteHit)
contractStage = "nearby-api-call-count"
assert(#apiCalls == 2 and apiCalls[2].items[1] == itemA and apiCalls[2].items[2] == itemB,
  "nearby selected items must route through the same confirmation API")
contractStage = "nearby-confirmation-source"
assert(apiCalls[2].source == "viewpoint-native-inventory-footer-nearby",
  "nearby deletion requests must identify their source in diagnostics")
contractStage = "nearby-clears-selection"
assert(screen.selected ~= nearbyPreviousSelection and type(screen.selected) == "table",
  "nearby selection clears only after the confirmation dialog opens")

local nearbySection = { mine=false, locked=false, container=container, stacks={ selectedStack } }
nearbyGrid.hits = {}
buttons = {}
textRightPositions = {}
icons = {}
ViewpointInvGrid.header(nearbyGrid, {}, nearbySection, { selectedStack }, 0, 100, 320, view)
local deleteAllHit, takeAllHit, deleteAllButton
for _, hit in ipairs(nearbyGrid.hits) do
  if hit.target.kind == "chilaSedaDeleteAllNearby" then deleteAllHit = hit end
  if hit.target.kind == "takeAll" then takeAllHit = hit end
end
for _, button in ipairs(buttons) do
  if button.api == "native" and button.label == "" then deleteAllButton = button end
end
assert(deleteAllButton and deleteAllButton.api == "native" and not deleteAllButton.strong
    and not deleteAllButton.off,
  "nearby headers should render the unlabeled delete icon with the regular native Viewpoint button style")
assert(#icons == 2 and icons[1].texture.path == "media/ui/cmi/simple/GrabAll.png"
    and icons[2].texture.path == "media/ui/LootableMaps/map_garbage.png" and icons[1].size > 0 and icons[2].size > 0,
  "nearby take-all and delete-all buttons should draw their expected icons count=" .. tostring(#icons)
    .. " first=" .. tostring(icons[1] and icons[1].texture.path)
    .. " second=" .. tostring(icons[2] and icons[2].texture.path))
assert(deleteAllHit and takeAllHit and deleteAllHit.x > takeAllHit.x
    and deleteAllHit.x + deleteAllHit.w == 316,
  "Borrar todo must sit at the far right of the same nearby-container header row")
assert(deleteAllHit.target.label == "Borrar todo" and deleteAllHit.w == nearbyGrid.m.header,
  "the icon hitbox must retain the translated hover hint and use a compact square target")
assert(takeAllHit.target.label == "Tomar todo",
  "the take-all icon hitbox must retain its native translated tooltip label")
ViewpointInvScreen.track(screen)
local takeAllHitTarget = takeAllHit.target
screen.hover = takeAllHitTarget
assert(ViewpointInvScreen.track(screen) == "tracked" and screen.hint == "Tomar todo"
    and screen.pointer.y < takeAllHitTarget.y,
  "icon hover text must retain its label and anchor above the header row")
screen.hover = nil
assert(headerWidths[1] == 284 and textRightPositions[1].right == 280
    and textRightPositions[2].right < takeAllHit.x,
  "nearby headers must reserve button space before laying out weight, take-all, and item count")
screen.selected = { [container] = { itemA = true } }
local beforeDeleteAllSelection = screen.selected
contractStage = "delete-all-click"
ViewpointInvScreen.click(screen, deleteAllHit.target)
contractStage = "delete-all-confirmation"
assert(#apiCalls == 3 and #apiCalls[3].items == 2
    and apiCalls[3].source == "viewpoint-native-inventory-delete-all",
  "Borrar todo must send every item in the container to the confirmation dialog")
assert(screen.selected ~= beforeDeleteAllSelection,
  "the Viewpoint selection should clear only after the dialog opens")

local ownedBagGrid = {
  mine = true, x = 0, w = 320, m = mainGrid.m, hits = {}, selectedStacks = {},
}
local ownedBagSection = {
  mine = true, main = false, bag = true, locked = false, container = {}, stacks = { selectedStack },
}
buttons = {}
ownedBagGrid.hits = {}
ViewpointInvGrid.header(ownedBagGrid, {}, ownedBagSection, { selectedStack }, 0, 100, 320, view)
local ownedBagDeleteAll
for _, hit in ipairs(ownedBagGrid.hits) do
  if hit.target.kind == "chilaSedaDeleteAllNearby" then ownedBagDeleteAll = hit.target end
end
assert(ownedBagDeleteAll and ownedBagDeleteAll.section == ownedBagSection,
  "Borrar todo must appear on an unlocked backpack section inside the player's inventory")
local beforeOwnedBagDeleteAll = screen.selected
contractStage = "owned-backpack-delete-all-click"
ViewpointInvScreen.click(screen, ownedBagDeleteAll)
assert(#apiCalls == 4 and #apiCalls[4].items == 2
    and apiCalls[4].source == "viewpoint-native-inventory-delete-all",
  "Borrar todo on a carried backpack must send all its items through confirmation")
assert(screen.selected ~= beforeOwnedBagDeleteAll,
  "the carried backpack selection should clear only after confirmation opens")

buttons = {}
ViewpointInvGrid.header(mainGrid, {}, { mine=true, locked=false, stacks={ selectedStack } },
  { selectedStack }, 0, 100, 320, view)
assert(headerWidths[#headerWidths] == 320,
  "own-inventory headers must keep their full width when no delete-all button is rendered")
for _, button in ipairs(buttons) do
  assert(button.label ~= "Borrar todo", "own inventory must not expose the nearby delete-all action")
end
buttons = {}
ViewpointInvGrid.header(nearbyGrid, {}, { mine=false, locked=true, stacks={ selectedStack } },
  { selectedStack }, 0, 100, 320, view)
for _, button in ipairs(buttons) do
  assert(button.label ~= "Borrar todo", "locked containers must not expose the delete-all action")
end

local beforeTraceOff = #logs
ChilaSedaViewpointNativeInventoryDeleteTraceEnabled = false
screen.selected = { [container] = { itemA = true } }
ViewpointInvScreen.click(screen, deleteHit)
contractStage = "trace-disabled-clicked"
assert(#logs == beforeTraceOff, "the bounded native delete trace must be switchable off")
ChilaSedaViewpointNativeInventoryDeleteTraceEnabled = true

mainGrid.selectedStacks = {}
buttons = {}
mainGrid.hits = {}
ViewpointInvGrid.footer(mainGrid, {}, view, mainGrid.selectedStacks, 200)
local emptyButton
for _, button in ipairs(buttons) do if button.off then emptyButton = button end end
assert(emptyButton and emptyButton.off, "Delete must be disabled without selected items")
local emptyHit
for _, hit in ipairs(mainGrid.hits) do
  if hit.target.kind == "chilaSedaDeleteSelected" then emptyHit = hit.target end
end
local beforeEmptyClick = #apiCalls
ViewpointInvScreen.click(screen, emptyHit)
contractStage = "empty-clicked"
assert(#apiCalls == beforeEmptyClick, "an empty selection must not request deletion")

mainGrid.selectedStacks = { selectedStack }
screen.selected = { [container] = { itemA = true } }
ChilaSedaConfirmItemDelete.confirmSelectedInventoryItems = nil
buttons = {}
mainGrid.hits = {}
ViewpointInvGrid.footer(mainGrid, {}, view, mainGrid.selectedStacks, 200)
emptyButton = nil
for _, button in ipairs(buttons) do if button.off then emptyButton = button end end
assert(emptyButton and emptyButton.off, "Delete must be disabled when the confirmation API is unavailable")
ViewpointInvScreen.click(screen, deleteHit)
contractStage = "missing-api-clicked"
assert(screen.selected[container] ~= nil,
  "a missing delete API must preserve selection and fall back without an unsafe removal")
for _ = 1, 40 do ViewpointInvScreen.click(screen, deleteHit) end
assert(#logs <= 24, "Viewpoint native-delete traces must stop at 24 lines")

nearbyGrid.selectedStacks = {}
buttons = {}
nearbyGrid.hits = {}
ViewpointInvGrid.footer(nearbyGrid, {}, view, nearbyGrid.selectedStacks, 200)
local nearbyEmptyButton
for _, button in ipairs(buttons) do if button.off then nearbyEmptyButton = button end end
contractStage = "nearby-empty-footer-rendered"
assert(nearbyEmptyButton and nearbyEmptyButton.off, "nearby Delete must be disabled without selected items")
assert(originalFooterCalls == 0, "both native inventory footers must use the selected-item footer")
end)
assert(ok, "contract failure at " .. contractStage .. ": " .. tostring(err))
`;
    const fixturePath = path.join(tempDir, "viewpoint-native-inventory-delete.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
