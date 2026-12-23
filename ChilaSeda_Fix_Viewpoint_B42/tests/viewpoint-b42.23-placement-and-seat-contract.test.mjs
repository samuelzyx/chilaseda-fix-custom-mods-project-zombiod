import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const buildLuaPath = path.join(modRoot, "42/media/lua/client/Viewpoint_Build.lua");
const rotatePromptPath = path.join(modRoot, "42/media/lua/client/zzzzzzzzzzzzz_ChilaSeda_ViewpointPlacementRotatePrompt.lua");
const vehicleLuaPath = path.join(modRoot, "42/media/lua/client/zzzzzzzzz_ChilaSeda_ViewpointVehicleEntry.lua");
const buildLua = fs.readFileSync(buildLuaPath, "utf8");
const rotatePromptLua = fs.readFileSync(rotatePromptPath, "utf8");
const vehicleLua = fs.readFileSync(vehicleLuaPath, "utf8");
const vanillaRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua";
const vanillaBuild = fs.readFileSync(path.join(vanillaRoot, "server/BuildingObjects/ISBuildingObject.lua"), "utf8");
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const viewpointJar = "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/java/client/Viewpoint.jar";
const jdkBin = resolveJdkBin(modRoot);
assert.ok(jdkBin, "JDK 25.0.5 is available from the workspace or isolated worktree root");
const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");

function compileAndRun(lua) {
  assert.ok(fs.existsSync(gameJar), "Project Zomboid archive not found: " + gameJar);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-b42-23-contract-"));
  try {
    const luaPath = path.join(tempDir, "contract.lua");
    fs.writeFileSync(luaPath, lua, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", gameJar + ";" + tempDir, "ForageCalibrationKahluaContract", luaPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("Viewpoint placement validity uses the item cursor check and bridges B42.23 build events", () => {
  assert.match(vanillaBuild, /Events\.OnDoTileBuilding_Keyboard\.Add\(DoTileBuilding\)/);
  assert.match(vanillaBuild, /Events\.OnDoTileBuilding_Joypad\.Add\(DoTileBuildingJoyPad\)/);
  assert.doesNotMatch(vanillaBuild, /Events\.OnDoTileBuilding2\.Add\(DoTileBuilding\)/);
  assert.match(buildLua, /Events\.OnDoTileBuilding_Keyboard/);
  assert.match(buildLua, /event-route=split-keyboard result=bound joypad=preserved/);
  assert.match(buildLua, /cursor\.Type == "ISPlace3DItemCursor"/);
  assert.match(buildLua, /pcall\(cursor\.isValid, cursor, sq\)/);
  assert.match(buildLua, /type\(cursor\.items\) == "table" and cursor\.items\[1\] or nil/);
  assert.match(buildLua, /validation=skipped reason=placement-item-missing/);
  assert.match(buildLua, /addMoveableGhostFallback/);
  assert.match(buildLua, /addIsoEntityGhostFallback/);
  assert.match(buildLua, /getSprite, spriteName/);
  assert.match(buildLua, /getTextureForCurrentFrame/);
  assert.match(buildLua, /drawable-check=Viewpoint-BuildGhosts/);
  assert.match(buildLua, /iso-entity-ghost/);
  assert.match(buildLua, /cursor\.Type ~= "ISBuildIsoEntity"/);
  assert.match(buildLua, /local function placementIndicatorActive\(\)/);
  assert.match(buildLua, /type\(cursor\.rotateKey\) == "function" and type\(cursor\.nSprite\) == "number"/);
  assert.match(rotatePromptLua, /KeybindId\.ROTATE_BUILDING/);
  assert.match(rotatePromptLua, /IGUI_ChilaSeda_ViewpointRotatePlacement/);

  const javap = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", viewpointJar + ";" + gameJar, "-c", "-p", "viewpoint.building.BuildDriver"],
    { encoding: "utf8" },
  );
  assert.match(javap, /String ViewpointBuild\.place/);
  assert.match(javap, /String ViewpointBuild\.done/);
  const buildGhostsJavap = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", viewpointJar + ";" + gameJar, "-c", "-p", "viewpoint.building.BuildGhosts"],
    { encoding: "utf8" },
  );
  assert.match(buildGhostsJavap, /getTextureForCurrentFrame/);
  assert.match(buildGhostsJavap, /ifnull/);

  const fixture = [
    "local logs, startHandlers = {}, {}",
    "print = function(message) logs[#logs + 1] = tostring(message) end",
    "local function event(callbacks)",
    "    local value = { callbacks = callbacks or {} }",
    "    function value.Add(callback) value.callbacks[#value.callbacks + 1] = callback end",
    "    function value.Remove(callback)",
    "        for i = #value.callbacks, 1, -1 do",
    "            if value.callbacks[i] == callback then table.remove(value.callbacks, i) end",
    "        end",
    "    end",
    "    return value",
    "end",
    "local doBuildCalls, circleCalls, lineCalls = 0, 0, 0",
    "renderIsoCircle = function() circleCalls = circleCalls + 1 end",
    "renderIsoLine = function() lineCalls = lineCalls + 1 end",
    "ISMoveableCursor = { mode = { [0] = \"place\" } }",
    "DoTileBuilding = function(cursor, isRender) doBuildCalls = doBuildCalls + 1; renderIsoCircle(); renderIsoLine(); if isRender and cursor.Type == \"ISBuildingObject\" then IsoSprite.new():RenderGhostTile(10, 20, 0) end end",
    "DoTileBuildingJoyPad = function() end",
    "local keyboard = event({ DoTileBuilding })",
    "local joypad = event({ DoTileBuildingJoyPad })",
    "Events = {",
    "    OnGameStart = { Add = function(callback) startHandlers[#startHandlers + 1] = callback end },",
    "    OnDoTileBuilding_Keyboard = keyboard,",
    "    OnDoTileBuilding_Joypad = joypad,",
    "    OnDoTileBuilding2 = event(),",
    "}",
    "LuaEventManager = { AddEvent = function(name)",
    "    assert(name == \"OnDoTileBuilding2\")",
    "    Events.OnDoTileBuilding2 = event()",
    "    return Events.OnDoTileBuilding2",
    "end }",
    "local spriteMethods = { RenderGhostTile = function() end, RenderGhostTileRed = function() end, RenderGhostTileColor = function() end }",
    "IsoSprite = { new = function() return setmetatable({}, { __index = spriteMethods }) end }",
    "local registeredEntitySprites = {}",
    "IsoDirections = { N = {} }",
    "getSprite = function(name) return registeredEntitySprites[name] end",
    "screenToIsoX = function() return -1 end",
    "screenToIsoY = function() return -1 end",
    "Viewpoint = { Loot = { viewOn = function() return true end } }",
    "local testActiveCursor",
    "getCell = function() return { getDrag = function() return testActiveCursor end } end",
  ].join("\n");
  const checks = [
    "assert(#startHandlers == 1)",
    "startHandlers[1]()",
    "assert(#Events.OnDoTileBuilding2.callbacks == 0, \"legacy event is not used while the split keyboard event exists\")",
    "assert(#keyboard.callbacks == 1 and keyboard.callbacks[1] ~= DoTileBuilding, \"B42.23 keyboard handler is routed through Viewpoint\")",
    "assert(joypad.callbacks[1] == DoTileBuildingJoyPad, \"isometric joypad handler stays intact\")",
    "assert(logs[1]:find(\"event-route=split-keyboard result=bound joypad=preserved\", 1, true))",
    "local square = { getX = function() return 10 end, getY = function() return 20 end }",
    "testActiveCursor = { Type = \"ISPlace3DItemCursor\", player = 0, square = square, items = { {} }, isValid = function() return true end }",
    "ViewpointBuild.place(testActiveCursor, 10, 20, 0, 10.25, 20.75)",
    "keyboard.callbacks[1](testActiveCursor, true, 10, 20, 0, square)",
    "assert(doBuildCalls == 1, \"Viewpoint event renders the native placement cursor calls=\" .. tostring(doBuildCalls) .. \" logs=\" .. table.concat(logs, \"|\"))",
    "assert(ViewpointBuild.done(testActiveCursor).valid == true, \"item validity comes from isValid\")",
    "keyboard.callbacks[1](testActiveCursor, false, 10, 20, 0, square)",
    "assert(doBuildCalls == 2, \"native build input still reaches the active Viewpoint cursor after the preview frame ends\")",
    "testActiveCursor.isValid = function() return false end",
    "assert(ViewpointBuild.done(testActiveCursor).valid == false, \"invalid item target stays red\")",
    "local emptyItemValidityCalls = 0",
    "testActiveCursor.isValid = function() emptyItemValidityCalls = emptyItemValidityCalls + 1; return true end",
    "testActiveCursor.items = {}",
    "assert(ViewpointBuild.done(testActiveCursor).valid == false, \"empty item cursor is invalid without calling Vanilla\")",
    "testActiveCursor.items = nil",
    "assert(ViewpointBuild.done(testActiveCursor).valid == false, \"missing item list is invalid without calling Vanilla\")",
    "assert(emptyItemValidityCalls == 0, \"Vanilla validity is skipped when there is no item to place\")",
    "local parts = { {}, {} }",
    "local grid = { getWidth = function() return 2 end, getHeight = function() return 1 end, getSpriteGridPosX = function() return 0 end, getSpriteGridPosY = function() return 0 end, getSprite = function(_, x, y) return y == 0 and parts[x + 1] or nil end }",
    "local bagSprite = { getSpriteGrid = function() return grid end, getName = function() return \"camping_02_40\" end }",
    "local moveableCursor = { Type = \"ISMoveableCursor\", player = 0, objectSprite = bagSprite, currentMoveProps = { sprite = bagSprite }, origMoveProps = { sprite = bagSprite }, colorMod = { r = 1, g = 1, b = 1 }, yOffset = 0 }",
    "testActiveCursor = moveableCursor",
    "ViewpointBuild.place(moveableCursor, 30, 40, 0, 30.5, 40.5)",
    "keyboard.callbacks[1](moveableCursor, true, 30, 40, 0, square)",
    "local bagPreview = ViewpointBuild.done(moveableCursor)",
    "assert(circleCalls == 1 and lineCalls == 1, \"moveable placement keeps the vanilla orientation ring and arrow visible in Viewpoint\")",
    "assert(#bagPreview.ghosts == 2, \"a two-tile moveable gets a sprite-grid ghost fallback when capture is empty\")",
    "assert(bagPreview.ghosts[1][2] == 30 and bagPreview.ghosts[2][2] == 31, \"fallback ghosts preserve both occupied floor tiles\")",
    "local missingItemTrace = false",
    "for _, message in ipairs(logs) do if message:find(\"validation=skipped reason=placement-item-missing\", 1, true) then missingItemTrace = true end end",
    "assert(missingItemTrace, \"missing-item fallback is traced\")",
    "local buildingCursor = { Type = \"ISBuildingObject\", player = 0, north = false, nSprite = 1, rotateKey = function() end, haveMaterial = function() return true end, isValid = function(_, target) return target == square end }",
    "testActiveCursor = buildingCursor",
    "ViewpointBuild.place(buildingCursor, 10, 20, 0, 10.25, 20.75)",
    "keyboard.callbacks[1](buildingCursor, false, 10, 20, 0, square)",
    "keyboard.callbacks[1](buildingCursor, true, 10, 20, 0, square)",
    "local constructionPreview = ViewpointBuild.done(buildingCursor)",
    "assert(constructionPreview.valid == true, \"construction uses the pointed square validity\")",
    "assert(#constructionPreview.ghosts == 1, \"B42.23 keyboard event reaches native construction ghost rendering\")",
    "assert(circleCalls == 3 and lineCalls == 3, \"construction placement keeps the native orientation ring and arrow visible in Viewpoint\")",
    "local function drawableSprite(name) return { getName = function() return name end, getTextureForCurrentFrame = function() return { getName = function() return name .. '.png' end } end } end",
    "local entitySpriteA, entitySpriteB = drawableSprite(\"defenses_01_1\"), drawableSprite(\"defenses_01_2\")",
    "local cachedEntitySpriteA, cachedEntitySpriteB = drawableSprite(\"temporary-1\"), drawableSprite(\"temporary-2\")",
    "registeredEntitySprites.defenses_01_1, registeredEntitySprites.defenses_01_2 = entitySpriteA, entitySpriteB",
    "local entityTiles = {",
    "  { getSpriteName = function() return \"defenses_01_1\" end, isBlocking = function() return false end },",
    "  { getSpriteName = function() return \"defenses_01_2\" end, isBlocking = function() return false end },",
    "}",
    "local entityFace = { getWidth = function() return 2 end, getHeight = function() return 1 end, getzLayers = function() return 1 end, getTileInfo = function(_, x) return entityTiles[x + 1] end }",
    "local entityCursor = { Type = \"ISBuildIsoEntity\", player = 0, canBeBuild = true, tileSprite = {}, spriteCache = { defenses_01_1 = cachedEntitySpriteA, defenses_01_2 = cachedEntitySpriteB }, getFace = function() return entityFace end }",
    "testActiveCursor = entityCursor",
    "ViewpointBuild.place(entityCursor, 50, 60, 0, 50.5, 60.5)",
    "keyboard.callbacks[1](entityCursor, true, 50, 60, 0, square)",
    "local entityPreview = ViewpointBuild.done(entityCursor)",
    "assert(#entityPreview.ghosts == 2, \"ISBuildIsoEntity reconstructs every missing sprite ghost from the entity face\")",
    "assert(entityPreview.ghosts[1][1] == entitySpriteA and entityPreview.ghosts[2][1] == entitySpriteB, \"Viewpoint ghost uses registered atlas sprites instead of ISBuildIsoEntity's temporary LoadSingleTexture sprites\")",
    "assert(entityPreview.ghosts[1][2] == 50 and entityPreview.ghosts[2][2] == 51, \"entity preview keeps its complete two-tile footprint\")",
    "assert(entityPreview.ghosts[1][1]:getTextureForCurrentFrame(IsoDirections.N):getName() ~= nil, \"each emitted ghost has a texture accepted by Viewpoint BuildGhosts.draw\")",
    "local atlasTrace = false",
    "for _, message in ipairs(logs) do if message:find(\"iso-entity-ghost result=added\", 1, true) and message:find(\"registered=2\", 1, true) then atlasTrace = true end end",
    "assert(atlasTrace, \"registered atlas sprite fallback is traced\")",
    "local textureFallbackSprite = drawableSprite(\"temporary-textured\")",
    "registeredEntitySprites.defenses_01_1 = { getName = function() return \"defenses_01_1\" end, getTextureForCurrentFrame = function() return nil end }",
    "entityCursor.spriteCache.defenses_01_1 = textureFallbackSprite",
    "ViewpointBuild.place(entityCursor, 52, 60, 0, 52.5, 60.5)",
    "local textureFallbackPreview = ViewpointBuild.done(entityCursor)",
    "assert(textureFallbackPreview.ghosts[1][1] == textureFallbackSprite, \"an untextured atlas sprite falls back to the vanilla cached sprite that Viewpoint can render\")",
  ].join("\n");
  const stagedChecks = checks.split("\n").map((line, index) =>
    "__contractStage = " + (index + 1) + "; " + line).join("\n");
  compileAndRun(fixture + "\n" + buildLua + "\nlocal ok, err = pcall(function()\n"
    + stagedChecks + "\nend); if not ok then error('placement-stage=' .. tostring(__contractStage) .. ': ' .. tostring(err)) end");
});

test("vehicle menu falls back to radial actions when B42.23 lacks getBestSeat", () => {
  assert.match(vehicleLua, /fallback=radial-only reason=missing-getBestSeat/);
  assert.match(vehicleLua, /type\(vehicle\.getBestSeat\) == "function"/);

  const javap = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", gameJar, "-p", "zombie.vehicles.BaseVehicle"],
    { encoding: "utf8" },
  );
  assert.match(javap, /getUseablePart\(/);
  assert.doesNotMatch(javap, /getBestSeat\(/);

  const fixture = [
    "local logs, startHandlers = {}, {}",
    "print = function(message) logs[#logs + 1] = tostring(message) end",
    "Events = { OnGameStart = { Add = function(callback) startHandlers[#startHandlers + 1] = callback end } }",
    "getPlayerRadialMenu = function() return nil end",
    "local openDoor = function() end",
    "ISVehicleMenu = {",
    "    onEnter = function() end, onOpenDoor = openDoor, onCloseDoor = function() end,",
    "    onShowSeatUI = function() end, getVehicleToInteractWith = function() return nil end,",
    "    getVehicleDisplayName = function() return \"Car\" end,",
    "    showRadialMenuOutside = function() getPlayerRadialMenu():addSlice(\"Open door\", nil, openDoor) end,",
    "}",
    "ViewpointInteractOrder = { sort = function(list) return list end, vehicleRanks = function() return { [openDoor] = 1 } end }",
    "ViewpointInteractIcons = { of = function() return \"vehicle-icon\" end }",
    "ViewpointInteract = { actions = {}, harvestVehicle = function() error(\"unsafe original must not run\") end }",
    "require = function() return nil end",
  ].join("\n");
  const checks = [
    "local vehicle = { getUseablePart = function() return nil end }",
    "local result = ViewpointInteract.harvestVehicle({}, vehicle)",
    "assert(result.title == \"Car\", \"fallback preserves vehicle title\")",
    "assert(result.labels[1] == \"Open door\", \"fallback preserves radial door action\")",
    "assert(ViewpointInteract.actions[1].fn == ISVehicleMenu.onOpenDoor, \"radial action is selectable\")",
    "local fallbackTraced = false",
    "for _, message in ipairs(logs) do if message:find(\"fallback=radial-only reason=missing-getBestSeat\", 1, true) then fallbackTraced = true end end",
    "assert(fallbackTraced, \"fallback is traced\")",
  ].join("\n");
  compileAndRun(fixture + "\n" + vehicleLua + "\n" + checks);
});
