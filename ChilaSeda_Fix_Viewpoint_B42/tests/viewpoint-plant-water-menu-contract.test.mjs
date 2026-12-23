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
  "42/media/lua/client/zzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointPlantWaterMenu.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

function assertNoDuplicateJsonKeys(json, file) {
  const keys = [...json.matchAll(/^\s*"((?:\\.|[^"\\])+)"\s*:/gm)].map(([, key]) => key);
  assert.equal(new Set(keys).size, keys.length, `${file} contains duplicate keys`);
  JSON.parse(json);
}

test("plant watering shows one source header and concise quantity rows", () => {
  assert.match(lua, /ISFarmingMenu\.onWater/);
  assert.match(lua, /UI_ChilaSeda_ViewpointPlantWaterContaminated/);
  assert.match(lua, /Item_WaterDrop/);
  for (const locale of ["EN", "ES", "ES_MX"]) {
    const file = `42/media/lua/shared/Translate/${locale}/UI.json`;
    const json = fs.readFileSync(path.join(modRoot, file), "utf8");
    assertNoDuplicateJsonKeys(json, file);
    assert.match(json, /"UI_ChilaSeda_ViewpointPlantWaterContaminated"\s*:/);
    assert.match(json, /"UI_ChilaSeda_ViewpointPlantWaterClean"\s*:/);
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-plant-water-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    const javac = path.join(jdkBin, "javac.exe");
    const java = path.join(jdkBin, "java.exe");
    execFileSync(javac, ["-classpath", gameJar, "-d", tempDir, harness]);
    const classpath = `${tempDir};${gameJar}`;
    execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", luaPath, "--compile-only"],
      { cwd: gameRoot },
    );
    const fixture = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
assert = function(condition, message) if not condition then error(message or "contract assertion failed") end end
require = function() return true end
Events = { OnGameStart = { Add = function(callback) Events.callback = callback end } }
local waterCallback = function() end
ISFarmingMenu = { onWater = waterCallback }
ViewpointInteractIcons = { of = function(action) return action.icon end }
getTexture = function(name) if name == "Item_WaterDrop" then return "drop-icon" end end
getText = function(key, value)
    if key == "ContextMenu_Full" then return "Lleno (" .. tostring(value) .. ")" end
    local labels = {
        UI_ChilaSeda_ViewpointPlantWaterContaminated = "Agua: Contaminada.",
        UI_ChilaSeda_ViewpointPlantWaterClean = "Agua: Limpia.",
        UI_ChilaSeda_ViewpointPlantWaterUnknown = "Agua disponible.",
    }
    return labels[key] or key
end
local contaminated = {
    getTex = function() return "pot-icon" end,
    isTaintedWater = function() return true end,
}
local clean = {
    getTex = function() return "clean-pot-icon" end,
    isTaintedWater = function() return false end,
}
local ordinary = { name = "Inspeccionar", enabled = true, fn = function() end }
local function fill(item, uses, label)
    return { name = label, enabled = true, fn = waterCallback,
        args = { {}, uses, item, "player", "plant", "square", "context" }, n = 7, menu = true }
end
local fullTainted, sixty, fifty = fill(contaminated, 7, "Agua contaminada (Olla)"),
    fill(contaminated, 6, "Agua contaminada (Olla)"), fill(contaminated, 5, "Agua contaminada (Olla)")
local fullClean = fill(clean, 3, "Agua (Botella)")
ViewpointInteract = {
    finish = function(actions)
        ViewpointInteract.actions = actions
        local labels, enabled, deliberate, tips, icons = {}, {}, {}, {}, {}
        for index, action in ipairs(actions) do
            labels[index], enabled[index] = action.name, action.enabled
            deliberate[index], tips[index], icons[index] = action.deliberate == true, nil, action.icon
        end
        return { labels = labels, enabled = enabled, deliberate = deliberate, tips = tips, icons = icons }
    end,
}
` + lua + String.raw`
local actions = { ordinary, fullTainted, sixty, fifty, fullClean }
local ok, result = pcall(ViewpointInteract.finish, actions, "Plántula", 5, nil)
assert(ok, table.concat(logs, "\n") .. " finish error=" .. tostring(result))
local current = ViewpointInteract.actions
assert(#current == 7, "two source headers should be added without removing any options")
assert(current[1] == ordinary and current[2].enabled == false and current[2].name == "Agua: Contaminada.", "contaminated header placement and label")
assert(current[2].icon == "pot-icon" and result.icons[2] == "pot-icon", "header icon=" .. tostring(current[2].icon) .. " result=" .. tostring(result.icons[2]))
assert(current[3] == fullTainted and current[4] == sixty and current[5] == fifty, "all original water actions should remain")
assert(result.labels[3] == "Lleno (70)" and result.labels[4] == "60" and result.labels[5] == "50", "water quantities should be concise")
assert(result.icons[3] == "drop-icon" and result.icons[4] == "drop-icon", "quantity rows should use the drop icon")
assert(current[6].enabled == false and current[6].name == "Agua: Limpia.", "clean water should have its own header")
assert(current[6].icon == "clean-pot-icon" and current[7] == fullClean, "the second source should remain grouped")
assert(result.labels[7] == "Lleno (30)" and result.icons[7] == "drop-icon", "the second source should keep its quantity")
assert(fullTainted.fn == waterCallback and fullTainted.args[2] == 7 and fullTainted.args[3] == contaminated, "tainted action callback and args")
assert(fullClean.fn == waterCallback and fullClean.args[2] == 3 and fullClean.args[3] == clean, "clean action callback and args")
assert(string.find(table.concat(logs, "\n"), "callbacks=vanilla quantities=preserved", 1, true), "bounded result trace should confirm preservation")
print("Viewpoint plant water menu fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointPlantWaterMenuFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
