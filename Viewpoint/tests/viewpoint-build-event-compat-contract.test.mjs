import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const modRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const luaPath = path.join(modRoot, '../ChilaSeda_Fix_Viewpoint_B42/42/media/lua/client/Viewpoint_Build.lua');
const gameJar = 'J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar';
const jdkBin = 'C:/Users/zyxsa/Zomboid/mods/.tools/jdk-25.0.5/bin';
const harness = 'C:/Users/zyxsa/Zomboid/mods/ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java';
const source = fs.readFileSync(luaPath, 'utf8');
const vanilla = fs.readFileSync('J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/server/BuildingObjects/ISBuildingObject.lua', 'utf8');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'viewpoint-build-event-'));

assert.ok(fs.existsSync(gameJar), 'Project Zomboid Java archive is required');
execFileSync(path.join(jdkBin, 'javac.exe'), ['-classpath', gameJar, '-d', tempDir, harness]);

function eventSetup(mode) {
  const events = mode === 'legacy'
    ? 'Events = { OnGameStart = makeEvent(), OnDoTileBuilding2 = makeEvent({ DoTileBuilding }) }'
    : 'Events = { OnGameStart = makeEvent(), OnDoTileBuilding_Keyboard = makeEvent({ DoTileBuilding }), OnDoTileBuilding_Joypad = makeEvent({ DoTileBuildingJoyPad }) }';
  return [
    'local logs = {}',
    'print = function(message) logs[#logs + 1] = tostring(message) end',
    'local function makeEvent(initial)',
    '    local value = { callbacks = initial or {} }',
    '    function value.Add(callback) table.insert(value.callbacks, callback) end',
    '    function value.Remove(callback)',
    '        for i = #value.callbacks, 1, -1 do if value.callbacks[i] == callback then table.remove(value.callbacks, i) end end',
    '    end',
    '    return value',
    'end',
    'local keyboardCalls, joypadCalls = 0, 0',
    'local activeCursor, viewEnabled',
    'function DoTileBuilding(cursor, isRender, x, y, z, square) keyboardCalls = keyboardCalls + 1 end',
    'function DoTileBuildingJoyPad(cursor, isRender, x, y, z) joypadCalls = joypadCalls + 1; DoTileBuilding(cursor, isRender, x, y, z, {}) end',
    events,
    'function getCell() return { getDrag = function(self, player) return activeCursor end, getGridSquare = function(self, x, y, z) return {} end } end',
    'IsoSprite = { new = function() return setmetatable({}, { __index = {} }) end }',
    'Viewpoint = { Loot = { viewOn = function() return viewEnabled end } }',
  ].join('\n');
}

function runLuaContract(mode, assertions) {
  const contractPath = path.join(tempDir, mode + '-contract.lua');
  fs.writeFileSync(contractPath, eventSetup(mode) + '\n' + source + '\n' + assertions, 'utf8');
  const output = execFileSync(path.join(jdkBin, 'java.exe'), ['-classpath', gameJar + path.delimiter + tempDir, 'LuaCompileContract', contractPath], { cwd: path.dirname(gameJar), encoding: 'utf8' });
  assert.match(output, /Kahlua contract passed/);
}

test('Build 42.23 routes keyboard and joypad cursors without indexing the removed event', () => {
  assert.match(vanilla, /Events\.OnDoTileBuilding_Keyboard\.Add\(DoTileBuilding\)/);
  assert.match(vanilla, /Events\.OnDoTileBuilding_Joypad\.Add\(DoTileBuildingJoyPad\)/);
  assert.doesNotMatch(vanilla, /OnDoTileBuilding2/);
  assert.match(source, /local legacyEvent = Events\.OnDoTileBuilding2/);
  assert.match(source, /bindBuildEvent\(Events\.OnDoTileBuilding_Keyboard, DoTileBuilding, driveOnly\)/);
  assert.match(source, /bindBuildEvent\(Events\.OnDoTileBuilding_Joypad, DoTileBuildingJoyPad, driveOnlyJoypad\)/);
  runLuaContract('split', [
    'assert(#Events.OnDoTileBuilding_Keyboard.callbacks == 1)',
    'assert(#Events.OnDoTileBuilding_Joypad.callbacks == 1)',
    'Events.OnGameStart.callbacks[1]()',
    'assert(table.concat(logs, "|"):find("event-route=split keyboard=true joypad=true", 1, true), table.concat(logs, "|"))',
    'local cursor = { player = 0 }',
    'activeCursor = cursor; viewEnabled = false',
    'Events.OnDoTileBuilding_Keyboard.callbacks[1](cursor, false, 1, 2, 0, {})',
    'Events.OnDoTileBuilding_Joypad.callbacks[1](cursor, false, 1, 2, 0)',
    'assert(keyboardCalls == 2 and joypadCalls == 1)',
    'viewEnabled = true',
    'Events.OnDoTileBuilding_Keyboard.callbacks[1](cursor, false, 1, 2, 0, {})',
    'Events.OnDoTileBuilding_Joypad.callbacks[1](cursor, false, 1, 2, 0)',
    'assert(keyboardCalls == 2 and joypadCalls == 1, "viewpoint suppresses native build until crosshair placement is active")',
    'ViewpointBuild.place(cursor, 1, 2, 0, 1.5, 2.5)',
    'Events.OnDoTileBuilding_Keyboard.callbacks[1](cursor, false, 1, 2, 0, {})',
    'Events.OnDoTileBuilding_Joypad.callbacks[1](cursor, false, 1, 2, 0)',
    'assert(keyboardCalls == 4 and joypadCalls == 2)',
  ].join('\n'));
});

test('older builds keep using the legacy building event when it exists', () => {
  runLuaContract('legacy', [
    'assert(#Events.OnDoTileBuilding2.callbacks == 1)',
    'Events.OnGameStart.callbacks[1]()',
    'assert(logs[#logs - 1]:find("event-route=legacy", 1, true))',
    'local cursor = { player = 0 }',
    'activeCursor = cursor; viewEnabled = false',
    'Events.OnDoTileBuilding2.callbacks[1](cursor, false, 1, 2, 0, {})',
    'assert(keyboardCalls == 1)',
    'viewEnabled = true',
    'Events.OnDoTileBuilding2.callbacks[1](cursor, false, 1, 2, 0, {})',
    'assert(keyboardCalls == 1)',
    'ViewpointBuild.place(cursor, 1, 2, 0, 1.5, 2.5)',
    'Events.OnDoTileBuilding2.callbacks[1](cursor, false, 1, 2, 0, {})',
    'assert(keyboardCalls == 2)',
  ].join('\n'));
});

test('Viewpoint build Lua compiles with Kahlua', () => {
  const output = execFileSync(path.join(jdkBin, 'java.exe'), ['-classpath', gameJar + path.delimiter + tempDir, 'LuaCompileContract', luaPath, '--compile-only'], { cwd: path.dirname(gameJar), encoding: 'utf8' });
  assert.match(output, /Kahlua syntax compile passed/);
});