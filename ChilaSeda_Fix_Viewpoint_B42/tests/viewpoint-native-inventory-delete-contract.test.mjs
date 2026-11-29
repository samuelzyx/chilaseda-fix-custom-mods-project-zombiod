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
const viewpointModInfo = fs.readFileSync(path.join(viewpointRoot, "common/mod.info"), "utf8");
const viewpointClient = path.join(viewpointRoot, "42/media/lua/client");
const viewpointGrid = fs.readFileSync(path.join(viewpointClient, "Viewpoint_InvGrid.lua"), "utf8");
const viewpointInput = fs.readFileSync(path.join(viewpointClient, "Viewpoint_InvInput.lua"), "utf8");
const viewpointPad = fs.readFileSync(path.join(viewpointClient, "Viewpoint_InvPad.lua"), "utf8");

test("Viewpoint 0.1.7 exposes the verified footer, click, and controller hit paths", () => {
  assert.match(viewpointModInfo, /^modversion=0\.1\.7$/m);
  assert.match(viewpointGrid, /function G:footer\(ui, view, chosen, y\)/);
  assert.match(viewpointGrid, /\{ "sendSelected", send, true \}.*\{ "clearSelected"/s);
  assert.match(viewpointGrid, /function G:hit\(mx, my\)/);
  assert.match(viewpointGrid, /table\.insert\(self\.hits, \{ x = x, y = y, w = w, h = h, target = target \}\)/);
  assert.match(viewpointInput, /function Screen:click\(h\)/);
  assert.match(viewpointInput, /elseif kind == "sendSelected" then/);
  assert.match(viewpointPad, /\{ hits = self\.inventory\.hits, grid = self\.inventory \}/);
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(modInfo, /^loadModAfter=.*ChilaSeda_AccessibleActions_B42/m);
  assert.match(lua, /chilaSedaDeleteSelected/);
  assert.match(lua, /TRACE_LIMIT = 24/);
  assert.match(readme, /^## Version \d+\.\d+\.\d+ \(Jill validation confirmed; GitHub release pending\)$/m);
});

test("the native footer adds a selected-item delete button and safely routes confirmation", () => {
  const gameJar =
    process.env.PZ_PROJECT_ZOMBOID_JAR ??
    "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-native-delete-"));
  try {
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);

    const fixture = String.raw`
local logs, buttons = {}, {}
print = function(message) logs[#logs + 1] = tostring(message) end
UIFont = { Small = "small" }
local translations = {
  ContextMenu_Drop = "Soltar",
  ContextMenu_Grab = "Grab",
  UI_chat_Clear = "Limpiar",
  UI_ChilaSeda_DeleteItem_Button = "Eliminar",
}
getText = function(key) return translations[key] or key end
getTextManager = function()
  return { MeasureStringX = function(_, font, label) return #label * 6 end }
end
ViewpointInvStyle = {
  panelEdge = "edge",
  muted = "muted",
  rect = function() end,
  fit = function(text) return text end,
  text = function() end,
  weight = function(value) return tostring(value) end,
  button = function(_, _, x, y, w, h, label, over, off, strong)
    buttons[#buttons + 1] = { x = x, y = y, w = w, h = h, label = label, off = off, strong = strong }
  end,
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
}
ViewpointInvScreen = {
  click = function() originalClickCalls = originalClickCalls + 1 end,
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
local ok, err = pcall(function()
local view = { hover = nil }
local screen = { selected = { [container] = { itemA = true } } }
contractStage = "footer-render"
ViewpointInvGrid.footer(mainGrid, {}, view, mainGrid.selectedStacks, 200)
local labels = {}
for _, button in ipairs(buttons) do labels[#labels + 1] = button.label end
table.sort(buttons, function(a, b) return a.x < b.x end)
labels = {}
for _, button in ipairs(buttons) do labels[#labels + 1] = button.label end
assert(labels[1] == "Limpiar" and labels[2] == "Eliminar" and labels[3] == "Soltar",
  "Delete must sit between Clear and Drop in the native inventory footer")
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
table.sort(buttons, function(a, b) return a.x < b.x end)
assert(buttons[1].label == "Limpiar" and buttons[2].label == "Eliminar" and buttons[3].label == "Grab",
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
for _, button in ipairs(buttons) do if button.label == "Eliminar" then emptyButton = button end end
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
for _, button in ipairs(buttons) do if button.label == "Eliminar" then emptyButton = button end end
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
for _, button in ipairs(buttons) do if button.label == "Eliminar" then nearbyEmptyButton = button end end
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
