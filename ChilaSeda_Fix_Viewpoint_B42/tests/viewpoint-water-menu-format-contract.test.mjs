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
  "42/media/lua/client/zzzzzzzzzzzz_ChilaSeda_ViewpointWaterMenuFormat.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");
const viewpointRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint";
const viewpointInfo = fs.readFileSync(path.join(viewpointRoot, "common/mod.info"), "utf8");
const viewpointInteract = fs.readFileSync(
  path.join(viewpointRoot, "42/media/lua/client/Viewpoint_Interact.lua"),
  "utf8",
);
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const vanillaContext = fs.readFileSync(
  path.join(gameRoot, "media/lua/client/ISUI/ISWorldObjectContextMenu.lua"),
  "utf8",
);
const jdkBin = resolveJdkBin(modRoot);

function assertNoDuplicateJsonKeys(json, file) {
  const keys = [...json.matchAll(/^\s*"((?:\\.|[^"\\])+)"\s*:/gm)].map(
    ([, key]) => key,
  );
  assert.equal(new Set(keys).size, keys.length, `${file} contains duplicate keys`);
  JSON.parse(json);
}

test("Viewpoint water actions stay after object actions and keep vanilla options intact", () => {
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(viewpointInfo, /^modversion=0\.1\.7\.2$/m);
  assert.match(readme, /Llenar: item/);
  assert.match(lua, /option\.onSelect == ISWorldObjectContextMenu\.onTakeWater/);
  assert.match(lua, /menu-order result=object-actions-first deferred-water-groups=/);
  assert.match(lua, /root\.name = fillLabel/);
  assert.match(lua, /option\.name = tostring\(itemName\)/);
  assert.match(lua, /option\.name = allLabel:gsub/);
  assert.match(lua, /callbacks=vanilla icons=preserved/);
  assert.match(lua, /MAX_TRACE_LINES = 16/);
  assert.match(viewpointInteract, /function ViewpointInteract\.build\(playerNum, worldobjects, sq\)/);
  assert.match(viewpointInteract, /W\.createMenu\(playerNum, worldobjects, x, y\)/);
  assert.match(viewpointInteract, /a\.fn\(unpack\(a\.args, 1, a\.n\)\)/);
  assert.match(vanillaContext, /ISWorldObjectContextMenu\.onTakeWater = function\(worldobjects, waterObject, waterContainerList, waterContainer, player\)/);

  for (const locale of ["EN", "ES", "ES_MX"]) {
    const file = `42/media/lua/shared/Translate/${locale}/UI.json`;
    const json = fs.readFileSync(path.join(modRoot, file), "utf8");
    assertNoDuplicateJsonKeys(json, file);
    assert.match(json, /"UI_ChilaSeda_ViewpointFillAllShort"\s*:/);
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-water-menu-"));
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
print = function(message) table.insert(logs, tostring(message)) end
local item = { getName = function() return "Cuenco (VacÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­o)" end }
local waterList = { {}, {}, {}, {}, {}, {}, {}, {}, {}, {} }
local fillCalls = {}
local vanillaFill = function(...) fillCalls[#fillCalls + 1] = { ... }; return true end
local waterObject = {
    getFluidAmount = function() return 100 end,
    isTaintedWater = function() return false end,
}
local worldobjects = { waterObject }
local fillAll = {
    name = "Llenar todos (10)", onSelect = vanillaFill, target = worldobjects,
    param1 = waterObject, param2 = waterList, param3 = nil, param4 = 0,
    iconTexture = "water-icon",
}
local fillOne = {
    name = "Llenar: Cuenco (VacÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­o)", onSelect = vanillaFill, target = worldobjects,
    param1 = waterObject, param2 = nil, param3 = item, param4 = 0,
    iconTexture = "bowl-icon",
}
local submenu = { options = { fillAll, fillOne }, numOptions = 3 }
local root = { name = "Llenar recipientes", subOption = 1, iconTexture = "water-icon" }
local trapAction = { name = "Comprobar trampa", onSelect = function() end }
local fireAction = { name = "Hoguera", onSelect = function() end }
local context = {
    options = { root, trapAction, fireAction }, numOptions = 4,
    getSubMenu = function(self, subOption) assert(subOption == 1); return submenu end,
}
local originalCalls = 0
ViewpointInteract = {
    build = function(playerNum, worldobjects, square)
        originalCalls = originalCalls + 1
        assert(playerNum == 0 and square == "square")
        return true, context
    end,
}
ISWorldObjectContextMenu = { onTakeWater = vanillaFill }
getText = function(key, value)
    local labels = {
        UI_ChilaSeda_FillContainers = "Llenar recipientes",
        ContextMenu_Fill = "Llenar",
        UI_ChilaSeda_ViewpointFillAllShort = "Todos (%1)",
    }
    local label = labels[key]
    if value and label then return string.gsub(label, "%%1", tostring(value)) end
    return label or key
end
` + lua + String.raw`
local ok, result = ViewpointInteract.build(0, { waterObject }, "square")
assert(ok and result == context and originalCalls == 1)
assert(root.name == "Llenar", "the group should use the short vanilla fill verb")
assert(context.options[1] == trapAction and context.options[2] == fireAction and context.options[3] == root,
    "object actions should stay ahead of water-fill groups")
assert(string.find(table.concat(logs, "\n"), "menu-order result=object-actions-first deferred-water-groups=1", 1, true))
assert(fillAll.name == "Todos (10)", "the all action should avoid a repeated fill verb")
assert(fillOne.name == "Cuenco (VacÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­o)", "item names should remain concise below the fill group")
assert(root.iconTexture == "water-icon" and fillAll.iconTexture == "water-icon")
assert(fillOne.iconTexture == "bowl-icon", "the container icon must remain unchanged")
assert(fillAll.onSelect == vanillaFill and fillOne.onSelect == vanillaFill)
assert(fillAll.target == worldobjects and fillAll.param1 == waterObject and fillAll.param2 == waterList and fillAll.param4 == 0)
assert(fillOne.target == worldobjects and fillOne.param1 == waterObject and fillOne.param3 == item and fillOne.param4 == 0)
fillAll.onSelect(fillAll.target, fillAll.param1, fillAll.param2, fillAll.param3, fillAll.param4)
fillOne.onSelect(fillOne.target, fillOne.param1, fillOne.param2, fillOne.param3, fillOne.param4)
assert(fillCalls[1][1] == worldobjects and fillCalls[1][2] == waterObject
    and fillCalls[1][3] == waterList and fillCalls[1][4] == nil and fillCalls[1][5] == 0,
    "Fill All must preserve vanilla onTakeWater arguments")
assert(fillCalls[2][1] == worldobjects and fillCalls[2][2] == waterObject
    and fillCalls[2][3] == nil and fillCalls[2][4] == item and fillCalls[2][5] == 0,
    "single-container fill must preserve vanilla onTakeWater arguments")
assert(string.find(table.concat(logs, "\n"), "menu result=formatted fill-actions=2 callbacks=vanilla icons=preserved", 1, true))

local ordinaryRoot = { name = "Llenar recipientes", subOption = 1 }
local ordinaryContext = { options = { ordinaryRoot }, numOptions = 2, getSubMenu = context.getSubMenu }
ViewpointInteract.build(0, { {} }, "square")
assert(ordinaryRoot.name == "Llenar recipientes", "non-water menus must not be reformatted")
assert(#logs <= 16, "water diagnostics must remain bounded")
context.options = { root, trapAction, fireAction }
ViewpointInteract.build(0, {}, "square")
assert(context.options[1] == trapAction and context.options[2] == fireAction and context.options[3] == root,
    "object actions should precede water options even when the source is absent from worldobjects")
assert(string.find(table.concat(logs, "\n"), "menu-order result=object-actions-first deferred-water-groups=1", 1, true))
print("Viewpoint water menu fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointWaterMenuFixture.lua");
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
