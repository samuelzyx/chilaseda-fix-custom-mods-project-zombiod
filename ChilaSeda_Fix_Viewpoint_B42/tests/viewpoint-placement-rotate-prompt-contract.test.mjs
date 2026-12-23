import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const promptPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzz_ChilaSeda_ViewpointPlacementRotatePrompt.lua",
);
const promptLua = fs.readFileSync(promptPath, "utf8");
const translations = ["EN", "ES", "ES_MX"].map((locale) => {
  const file = path.join(modRoot, `42/media/lua/shared/Translate/${locale}/IG_UI.json`);
  const source = fs.readFileSync(file, "utf8");
  const seen = new Set();
  for (const match of source.matchAll(/"((?:\\.|[^"\\])+)"\s*:/g)) {
    assert.ok(!seen.has(match[1]), `${locale} translation has duplicate key ${match[1]}`);
    seen.add(match[1]);
  }
  return JSON.parse(source);
});
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);
assert.ok(jdkBin, "JDK 25.0.5 is available from the workspace or isolated worktree root");

test("Viewpoint moveable placement prompt shows the live rotate key only for rotatable place cursors", () => {
  assert.match(promptLua, /ISMoveableCursor\.mode\[0\] ~= "place"/);
  assert.match(promptLua, /props\.canRotateDirection/);
  assert.match(promptLua, /IGUI_ChilaSeda_ViewpointRotateBuildingPlacement/);
  assert.match(promptLua, /type\(cursor\.rotateKey\) == "function" and type\(cursor\.nSprite\) == "number"/);
  assert.match(promptLua, /cursor\.Type == "ISPlace3DItemCursor"/);
  assert.match(promptLua, /IGUI_Place3DItem_Rotate/);
  assert.match(promptLua, /IGUI_Place3DItem_Surface/);
  assert.match(promptLua, /getCore\(\):getKey\(KeybindId\.ROTATE_BUILDING\)/);
  assert.match(promptLua, /Shift \+ /);
  assert.match(translations[0].IGUI_ChilaSeda_ViewpointRotatePlacement, /%1/);
  assert.match(translations[1].IGUI_ChilaSeda_ViewpointRotatePlacement, /%1/);
  assert.match(translations[2].IGUI_ChilaSeda_ViewpointRotatePlacement, /%1/);

  const fixture = String.raw`
local handlers, drawn = {}, {}
local activeKeyName, activeCursor, createdPrompt = "R", nil, nil
print = function() end
Events = { OnPostRender = { Add = function(callback) table.insert(handlers, callback) end } }
ISUIElement = {}
function ISUIElement:derive(name)
    local class = { Type = name }
    class.__index = class
    setmetatable(class, { __index = self })
    return class
end
function ISUIElement.new(class)
    createdPrompt = setmetatable({}, class)
    return createdPrompt
end
function ISUIElement:initialise() end
function ISUIElement:addToUIManager() end
function ISUIElement:backMost() end
function ISUIElement:drawRect(...) table.insert(drawn, "rect") end
function ISUIElement:drawTextCentre(text) table.insert(drawn, tostring(text)) end
require = function() return true end
Viewpoint = { Loot = { viewOn = function() return true end } }
KeybindId = { ROTATE_BUILDING = "rotate-building", TOGGLE_MODE = "toggle-mode" }
Keyboard = { KEY_LSHIFT = 42, getKeyName = function(key) return key == 42 and "Left Shift" or activeKeyName end }
getKeyName = function(key) return key == 42 and "Left Shift" or activeKeyName end
getCore = function()
    return {
        getKey = function(_, keybind)
            assert(keybind == "rotate-building" or keybind == "toggle-mode")
            return keybind == "rotate-building" and 82 or 84
        end,
        getScreenWidth = function() return 1280 end,
        getScreenHeight = function() return 720 end,
    }
end
getText = function(key, name, modifier)
    if key == "IGUI_ChilaSeda_ViewpointRotateBuildingPlacement" then return "Girar: " .. name end
    if key == "IGUI_Place3DItem_Rotate" then return name .. "/" .. modifier .. "-" .. name end
    if key == "IGUI_Place3DItem_Surface" then return "Superficie: " .. name end
    return "Girar: " .. name .. " | Girar al otro lado: Shift + " .. name
end
getTextManager = function()
    return {
        MeasureStringX = function(_, _, text) return #text * 8 end,
        getFontHeight = function() return 14 end,
    }
end
UIFont = { Small = "small", Medium = "medium" }
ISMoveableCursor = { mode = { [0] = "place" } }
getCell = function()
    return { getDrag = function() return activeCursor end }
end
local props = { canRotateDirection = function() return true end }
activeCursor = { Type = "ISMoveableCursor", player = 0, currentMoveProps = props }
`;
  const checks = String.raw`
assert(#handlers == 1 and createdPrompt ~= nil)
handlers[1]()
assert(createdPrompt.text == "Girar: R | Girar al otro lado: Shift + R")
createdPrompt:prerender()
createdPrompt:render()
assert(drawn[1] == "rect" and drawn[2]:find("Shift + R", 1, true))
activeKeyName = "F"
handlers[1]()
assert(createdPrompt.text:find("Shift + F", 1, true), "prompt follows a changed key binding")
ISMoveableCursor.mode[0] = "pickup"
handlers[1]()
assert(createdPrompt.text == nil, "prompt hides outside furniture placement mode")
activeCursor = { Type = "ISBuildingObject", nSprite = 1, rotateKey = function() end }
handlers[1]()
assert(createdPrompt.text == "Girar: F", "building placement shows its rotate key without claiming reverse rotation")
activeCursor = { Type = "ISBuildingObject", nSprite = 1 }
handlers[1]()
assert(createdPrompt.text == nil, "non-rotatable cursors do not show a rotation hint")
activeCursor = { Type = "ISPlace3DItemCursor", surfacesPossible = { 0, 0.5 } }
handlers[1]()
assert(createdPrompt.text == "F/Left Shift-F  |  Superficie: F",
  "3D item placement shows vanilla rotation and available surface controls: " .. tostring(createdPrompt.text))
activeCursor.surfacesPossible = { 0 }
handlers[1]()
assert(createdPrompt.text == "F/Left Shift-F", "surface hint is omitted when no alternate surface exists: " .. tostring(createdPrompt.text))
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-rotate-prompt-"));
  try {
    const luaFile = path.join(tempDir, "placement-rotate-prompt-contract.lua");
    fs.writeFileSync(luaFile, `${fixture}\n${promptLua}\n${checks}`, "utf8");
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
