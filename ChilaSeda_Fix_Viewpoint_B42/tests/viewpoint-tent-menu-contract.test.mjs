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
  "42/media/lua/client/zzzzzzz_ChilaSeda_ViewpointCampfireMenus.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const tentSource = fs.readFileSync(
  path.join(gameRoot, "media/lua/server/Camping/camping_tent.lua"),
  "utf8",
);
const blueTentSource = fs.readFileSync(path.join(gameRoot, "media/scripts/generated/items/moveable.txt"), "utf8");
const viewpointModInfo = fs.readFileSync(
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/common/mod.info",
  "utf8",
);
const viewpointSource = fs.readFileSync(
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/lua/client/Viewpoint_Interact.lua",
  "utf8",
);
const jdkBin = resolveJdkBin(modRoot);

test("Viewpoint passes the complete vanilla tent grid into its native menu builder", () => {
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(viewpointModInfo, /^modversion=0\.1\.7\.2$/m);
  assert.match(readme, /Rest, Sleep and Pick Up Tent actions/);
  assert.match(lua, /local function includeTentGridObjects\(worldobjects\)/);
  assert.match(lua, /campingApi\.isTentObject/);
  assert.match(lua, /campingApi\.getTentObjects/);
  assert.match(lua, /for index = #worldobjects, 1, -1 do worldobjects\[index\] = nil end/);
  assert.match(lua, /return "isolated"/);
  assert.match(lua, /native-menu result=fallback reason=/);
  assert.match(lua, /MAX_TENT_TRACE_LINES = 16/);

  assert.match(tentSource, /function camping\.isTentObject\(object\)/);
  assert.match(tentSource, /function camping\.getTentObjects\(tent\)/);
  assert.ok(blueTentSource.includes("item TentBlue"));
  assert.ok(blueTentSource.includes("WorldObjectSprite = camping_04_32"));
  assert.ok(lua.includes("camping_04_32 = true"));
  const clientGuard = tentSource.indexOf("if isClient() then return end");
  assert.ok(clientGuard > tentSource.indexOf("function camping.isTentObject(object)"));
  assert.ok(clientGuard > tentSource.indexOf("function camping.getTentObjects(tent)"));
  assert.match(viewpointSource, /local worldobjects = \{ object \}/);
  assert.match(viewpointSource, /local state = ViewpointInteract\.state\(object, worldobjects, player\)/);
  assert.match(viewpointSource, /v ~= state\.worldobjects/);
  assert.match(viewpointSource, /if other then return false end\s*return nil/);
  assert.match(viewpointSource, /mine == nil and depth > 0/);
  assert.match(viewpointSource, /collect\(context, 0, nil, list, state\)/);

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-tent-menu-"));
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
local front, back, ordinary, water = {}, {}, {}, {}
local blueTent = {}
local blueSprite = { getName = function() return "camping_04_32" end }
function blueTent:getSprite() return blueSprite end
local activeObjects = nil
local function vanillaMenu(objects)
    local complete = #objects == 2 and objects[1] == front and objects[2] == back
    if complete then return { title = "TIENDA", options = { "Descansar", "Dormir", "Recoger tienda" } } end
    if #objects == 1 and objects[1] == blueTent then
        return { title = "TIENDA AZUL", options = { "Descansar", "Dormir", "Desmontar" } }
    end
    for _, object in ipairs(objects) do
        if object == water then return { title = "FUENTE NATURAL DE AGUA", options = { "Beber", "Cavar fosos" } } end
    end
    return { title = "", options = {} }
end
ViewpointInteract = {
    build = function(playerNum, objects, square)
        assert(playerNum == 0 and square == "square")
        activeObjects = objects
        return true, vanillaMenu(objects)
    end,
}
camping = {
    isTentObject = function(object) return object == front or object == back end,
    getTentObjects = function(object)
        if object == blueTent then return { blueTent } end
        assert(object == front or object == back)
        return { front, back }
    end,
}
` + lua + String.raw`
local objects = { water, front }
local ok, menu = ViewpointInteract.build(0, objects, "square")
assert(ok and activeObjects == objects)
assert(#objects == 2 and objects[1] == front and objects[2] == back)
assert(#menu.options == 3, "the vanilla builder should receive both tent pieces")
assert(menu.title == "TIENDA", "a water source behind the tent must not own the menu")
assert(menu.options[1] == "Descansar" and menu.options[2] == "Dormir")
assert(menu.options[3] == "Recoger tienda")
assert(string.find(table.concat(logs, "\n"), "native-menu result=isolated parts=2;excluded=1", 1, true))

local complete = { front, back }
ViewpointInteract.build(0, complete, "square")
assert(#complete == 2, "an already complete tent group must not duplicate its object")

local blueObjects = { blueTent, water }
local blueOk, blueMenu = ViewpointInteract.build(0, blueObjects, "square")
assert(blueOk and blueMenu.title == "TIENDA AZUL",
    "the single-sprite vanilla Blue Tent must reach Viewpoint's vanilla interaction builder")
assert(#blueObjects == 1 and blueObjects[1] == blueTent,
    "the Blue Tent must be isolated from overlapping water and ground objects")
assert(blueMenu.options[1] == "Descansar" and blueMenu.options[2] == "Dormir"
    and blueMenu.options[3] == "Desmontar",
    "Viewpoint must retain the Blue Tent's vanilla actions")
assert(string.find(table.concat(logs, "\n"),
    "native-menu result=isolated parts=1;excluded=1", 1, true),
    "the Blue Tent recognition must be confirmed by the bounded trace")

camping = { isTentObject = function() return false end, getTentObjects = function() return {} end }
local unrelated = { ordinary }
ViewpointInteract.build(0, unrelated, "square")
assert(#unrelated == 1 and unrelated[1] == ordinary, "non-tent worldobjects must stay untouched")

camping = { isTentObject = function(object) return object == front end }
local fallbackObjects = { front }
ViewpointInteract.build(0, fallbackObjects, "square")
assert(#fallbackObjects == 1, "missing vanilla grid API must isolate the recognized tent object")
assert(string.find(table.concat(logs, "\n"), "native-menu result=fallback reason=vanilla-tent-grid-api-unavailable;parts=1", 1, true))
assert(#logs <= 32, "the tent trace must remain bounded")
print("Viewpoint tent menu fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointTentMenuFixture.lua");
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
