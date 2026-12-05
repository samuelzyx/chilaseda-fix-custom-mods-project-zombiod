import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/ChilaSeda_SmartRadialDrinkStartGuard.lua",
);
const vanillaMenuPath =
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/ISUI/ISInventoryPaneContextMenu.lua";
const vanillaActionPath =
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/shared/TimedActions/ISDrinkFluidAction.lua";
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const harness = path.resolve(
  modRoot,
  "../ChilaSeda_Fix_Viewpoint_B42/tests/ForageCalibrationKahluaContract.java",
);

test("drink guard uses the vanilla callback and preflights its exact start condition", () => {
  assert.ok(fs.existsSync(vanillaMenuPath), `Vanilla menu not found: ${vanillaMenuPath}`);
  assert.ok(fs.existsSync(vanillaActionPath), `Vanilla drink action not found: ${vanillaActionPath}`);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const vanillaMenu = fs.readFileSync(vanillaMenuPath, "utf8");
  const vanillaAction = fs.readFileSync(vanillaActionPath, "utf8");
  const guard = fs.readFileSync(luaPath, "utf8");
  assert.match(vanillaMenu, /ISInventoryPaneContextMenu\.onDrinkFluid = function\(item, percent, playerObj, openingRecipe, realItem\)/);
  assert.match(vanillaMenu, /getEatingMask\(playerObj, true\)[\s\S]*?ISDrinkFluidAction:new\(playerObj, item, percent\)[\s\S]*?ISWearClothing:new\(playerObj, mask, 50\)/);
  assert.match(vanillaAction, /function ISDrinkFluidAction:isValidStart\(\)[\s\S]*?MoodleType\.FOOD_EATEN\) < 3/);
  assert.match(guard, /action:isValidStart\(\)/);
  assert.match(guard, /if canStart == false then[\s\S]*?return[\s\S]*?original\(item, percentage, playerObj, openingRecipe, realItem, \.\.\.\)/);
assert.match(guard, /ChilaSedaSmartRadialDrinkStartGuard = \{ install = install \}/);
assert.match(fs.readFileSync(path.resolve(import.meta.dirname, "../42/media/lua/client/ChilaSeda_SmartRadialNativeOptions_B42.lua"), "utf8"), /drinkGuard\.install\(\)[\s\S]*?if _G\[INSTALL_KEY\] then return end/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "drink-mask-start-guard-"));
  try {
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixture = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
require = function() end
Events = {}
ISDrinkFluidAction = {
    new = function(class, character, item, percentage)
        return {
            isValidStart = function() return character.canStart end,
        }
    end,
}
local calls = {}
ISInventoryPaneContextMenu = {
    onDrinkFluid = function(...)
        calls[#calls + 1] = {...}
        return "vanilla-result"
    end,
}
` + guard + String.raw`
assert(ChilaSedaSmartRadialDrinkStartGuard.install() == true,
    "the menu callback guard must install from the owning mod lifecycle")
local item = { getFullType = function() return "Base.PopBottle" end }
local fullCharacter = { canStart = false }
local result = ISInventoryPaneContextMenu.onDrinkFluid(item, 1, fullCharacter, "recipe", item)
assert(result == nil and #calls == 0,
    "a rejected vanilla drink must not invoke transfer, unmask, or queue the drink")
local readyCharacter = { canStart = true }
result = ISInventoryPaneContextMenu.onDrinkFluid(item, 0.5, readyCharacter, "recipe", item, "extra")
assert(result == "vanilla-result" and #calls == 1,
    "a valid drink must dispatch through the original vanilla callback")
assert(calls[1][1] == item and calls[1][2] == 0.5 and calls[1][3] == readyCharacter
    and calls[1][4] == "recipe" and calls[1][5] == item and calls[1][6] == "extra",
    "the vanilla callback arguments must remain unchanged")
local fallbackClass = ISDrinkFluidAction
ISDrinkFluidAction = { new = function() error("probe unavailable") end }
result = ISInventoryPaneContextMenu.onDrinkFluid(item, 1, readyCharacter, nil, item)
assert(result == "vanilla-result" and #calls == 2,
    "a preflight error must fall back to vanilla without removing compatibility")
ISDrinkFluidAction = fallbackClass
assert(string.find(table.concat(logs, "\n"), "callback result=blocked reason=vanilla-invalid", 1, true))
assert(string.find(table.concat(logs, "\n"), "callback result=fallback reason=preflight-error", 1, true))
assert(#logs <= 24, "guard trace must remain bounded")
assert(ChilaSedaSmartRadialDrinkStartGuard.install() == true and #calls == 2,
    "re-running installation must not wrap or dispatch the callback twice")
print("Drink mask start guard fixture passed")
`;
    const fixturePath = path.join(tempDir, "DrinkMaskStartGuardFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${tempDir};${gameJar}`, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: "J:/SteamLibrary/steamapps/common/ProjectZomboid", encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
