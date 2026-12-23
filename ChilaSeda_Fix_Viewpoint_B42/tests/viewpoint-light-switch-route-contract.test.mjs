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
  "42/media/lua/client/zzzzzzzzzzzzzz_ChilaSeda_ViewpointLightSwitchRoute.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const viewpointRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint";
const viewpointLua = fs.readFileSync(
  path.join(viewpointRoot, "42/media/lua/client/Viewpoint_Interact.lua"),
  "utf8",
);
const viewpointInfo = fs.readFileSync(path.join(viewpointRoot, "common/mod.info"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const nativeMenu = fs.readFileSync(
  path.join(gameRoot, "media/lua/client/ISUI/ISWorldObjectContextMenu.lua"),
  "utf8",
);
const adjacentFinder = fs.readFileSync(
  path.join(gameRoot, "media/lua/shared/Util/AdjacentFreeTileFinder.lua"),
  "utf8",
);
const walkAction = fs.readFileSync(
  path.join(gameRoot, "media/lua/client/TimedActions/WalkToTimedAction.lua"),
  "utf8",
);
const toggleAction = fs.readFileSync(
  path.join(gameRoot, "media/lua/shared/TimedActions/ISToggleLightAction.lua"),
  "utf8",
);
const contextMenu = fs.readFileSync(
  path.join(gameRoot, "media/lua/client/ISUI/ISContextMenu.lua"),
  "utf8",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

function compileAndRunKahlua() {
  assert.ok(fs.existsSync(gameJar), "Project Zomboid Java archive is missing");
  const fixture = [
    "local traceOutput, queue = {}, {}",
    "print = function(message) table.insert(traceOutput, tostring(message)) end",
    "local objectSquare = { x = 10, y = 10, z = 0 }",
    "local startSquare = { x = 8, y = 10, z = 0 }",
    "local adjacentSquare = { x = 9, y = 10, z = 0 }",
    "for _, square in ipairs({ objectSquare, startSquare, adjacentSquare }) do",
    "  function square:getX() return self.x end",
    "  function square:getY() return self.y end",
    "  function square:getZ() return self.z end",
    "end",
    "IsoFlagType = { attachedN = 'N', attachedS = 'S', attachedW = 'W', attachedE = 'E' }",
    "IsoDirections = { N = 'N', S = 'S', W = 'W', E = 'E' }",
    "local attachedProps = { has = function(_, flag) return flag == IsoFlagType.attachedN end }",
    "local sprite = { getProperties = function() return attachedProps end }",
    "local player = { square = startSquare }",
    "function player:getPlayerNum() return 0 end",
    "function player:getCurrentSquare() return self.square end",
    "local light = { kind = 'IsoLightSwitch', active = true }",
    "function light:getObjectIndex() return 0 end",
    "function light:getSquare() return objectSquare end",
    "function light:getSprite() return sprite end",
    "function light:isActivated() return self.active end",
    "function light:toggle() self.active = not self.active end",
    "local nativeCalls = 0",
    "local nativeToggle = function() nativeCalls = nativeCalls + 1 end",
    "ISWorldObjectContextMenu = { onToggleLight = nativeToggle }",
    "local getUpCall",
    "ISContextMenu = { onGetUpAndThen = function(self, callback, ...)",
    "  getUpCall = { callback = callback, args = { ... } }",
    "end }",
    "getSpecificPlayer = function(playerNum) if playerNum == 0 then return player end end",
    "instanceof = function(object, className) return object ~= nil and object.kind == className end",
    "AdjacentFreeTileFinder = {",
    "  FindEdge = function(square, direction, character, preferSame)",
    "    assert(preferSame == false)",
    "    return square",
    "  end,",
    "  Find = function() return adjacentSquare end,",
    "}",
    "ISTimedActionQueue = { add = function(action) table.insert(queue, action) end }",
    "ISWalkToTimedAction = {}",
    "function ISWalkToTimedAction:new(character, location)",
    "  return setmetatable({ kind = 'walk', character = character, location = location }, { __index = self })",
    "end",
    "function ISWalkToTimedAction:setOnComplete(callback, playerObj, lightObj)",
    "  self.onCompleteFunc = callback",
    "  self.onCompleteArgs = { playerObj, lightObj }",
    "end",
    "function ISWalkToTimedAction:stop() self.stopped = true end",
    "ISToggleLightAction = {}",
    "function ISToggleLightAction:new(character, object)",
    "  return { kind = 'toggle', character = character, object = object,",
    "    complete = function(self) self.object:toggle(); return true end }",
    "end",
    "ViewpointInteract = { actions = {} }",
    "function ViewpointInteract.run(playerObj, index, side)",
    "  local action = ViewpointInteract.actions[index]",
    "  if action and action.fn then action.fn(unpack(action.args, 1, action.n)) end",
    "end",
  ].join("\n");
  const suffix = [
    "local native = ISWorldObjectContextMenu.onToggleLight",
    "ViewpointInteract.actions = { { fn = native, args = { nil, light, 0 }, n = 3 } }",
    "ViewpointInteract.run(player, 1, 'primary')",
    "assert(#queue == 1 and queue[1].kind == 'walk')",
    "assert(queue[1].location == adjacentSquare)",
    "queue[1].onCompleteFunc(unpack(queue[1].onCompleteArgs))",
    "assert(#queue == 2 and queue[2].kind == 'toggle')",
    "queue[2]:complete()",
    "assert(light.active == false)",
    "assert(nativeCalls == 0)",
    "queue = {}",
    "light.active = true",
    "getUpCall = nil",
    "local menu = { player = 0 }",
    "ViewpointInteract.actions = { { fn = ISContextMenu.onGetUpAndThen,",
    "  args = { menu, native, {}, light, 0 }, n = 5 } }",
    "ViewpointInteract.run(player, 1, 'primary')",
    "assert(getUpCall and getUpCall.callback ~= native)",
    "getUpCall.callback(unpack(getUpCall.args))",
    "assert(#queue == 1 and queue[1].kind == 'walk')",
    "queue = {}",
    "AdjacentFreeTileFinder.Find = function() return nil end",
    "ViewpointInteract.actions = { { fn = native, args = { nil, light, 0 }, n = 3 } }",
    "ViewpointInteract.run(player, 1, 'primary')",
    "assert(#queue == 0 and nativeCalls == 1)",
    "local traces = table.concat(traceOutput, '\\n')",
    "assert(string.find(traces, 'event=install result=ready', 1, true))",
    "assert(string.find(traces, 'event=route result=queued', 1, true))",
    "assert(string.find(traces, 'event=route result=arrived', 1, true))",
    "assert(string.find(traces, 'event=toggle result=completed state=off', 1, true))",
    "assert(string.find(traces, 'event=route result=fallback reason=no-adjacent-free-square', 1, true))",
    "assert(traceLines <= MAX_TRACE_LINES)",
    "print('Viewpoint light switch route Kahlua contract passed')",
  ].join("\n");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-light-switch-route-"));
  try {
    const fixturePath = path.join(tempDir, "light-switch-route-contract.lua");
    fs.writeFileSync(fixturePath, fixture + "\n" + lua + "\n" + suffix, "utf8");
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    return execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", gameJar + path.delimiter + tempDir, "LuaCompileContract", fixturePath, "--execute"],
      { cwd: gameRoot, encoding: "utf8" },
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("Viewpoint switch routing avoids sending the player to an inaccessible object square", () => {
  assert.match(viewpointInfo, /^id=Viewpoint$/m);
  assert.match(viewpointInfo, /^modversion=0\.1\.7\.2$/m);
  assert.match(viewpointLua, /fn = W\.onToggleLight/);
  assert.match(nativeMenu, /AdjacentFreeTileFinder\.FindEdge\(light:getSquare\(\), dir, playerObj, true\)/);
  assert.match(
    adjacentFinder,
    /if gridSquare:canStand\(\) then\s*if preferSameSquare then return gridSquare end/,
  );
  assert.match(lua, /AdjacentFreeTileFinder\.Find, square, player/);
  assert.match(lua, /walk:setOnComplete\(onWalkComplete, player, light\)/);
  assert.match(walkAction, /self\.onCompleteFunc\(args\[1\], args\[2\]/);
  assert.match(toggleAction, /function ISToggleLightAction:complete\(\)[\s\S]*?self\.object:toggle\(\)/);
  assert.match(contextMenu, /action:setOnComplete\(onSelect, p1, p2/);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
});

test("Viewpoint preserves native get-up handling, toggles only after arrival, and traces fallback", () => {
  const output = compileAndRunKahlua();
  assert.match(output, /Kahlua contract passed/);
});
