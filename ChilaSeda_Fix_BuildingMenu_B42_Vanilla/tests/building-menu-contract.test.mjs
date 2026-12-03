import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const modRoot = path.resolve(import.meta.dirname, '..');
const luaPath = path.join(modRoot, '42/media/lua/client/ChilaSeda_BuildingMenuFix.lua');
const source = readFileSync(luaPath, 'utf8');

test('movement refresh forces vanilla recipe input recalculation', () => {
  assert.match(source, /ISBuildPanel\.ChilaSedaOriginalUpdateContainers\(self, true\)/);
  assert.match(source, /materials-refreshed moved-or-panel-refresh=true/);
});

test('building menu opens with vanilla most-recently-used sorting', () => {
  assert.match(source, /self:setSortMode\("LastUsed"\)/);
  assert.match(source, /recipe-sort mode=LastUsed result=applied/);
});

test('runtime trace is bounded and can be disabled', () => {
  assert.match(source, /local TRACE_ENABLED = true/);
  assert.match(source, /local TRACE_LIMIT = 24/);
  assert.match(source, /traceCount >= TRACE_LIMIT/);
});

test('Kahlua executes forced material refresh and LastUsed sort hooks', () => {
  const gameRoot = 'J:/SteamLibrary/steamapps/common/ProjectZomboid';
  const gameJar = path.join(gameRoot, 'projectzomboid.jar');
  const jdkBin = path.resolve(modRoot, '../.tools/jdk-25.0.5/bin');
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'building-menu-contract-'));
  try {
    const harness = path.resolve(modRoot, '../ChilaSeda_Fix_Viewpoint_B42/tests/ForageCalibrationKahluaContract.java');
    execFileSync(path.join(jdkBin, 'javac.exe'), ['-classpath', gameJar, '-d', tempDir, harness]);
    const java = path.join(jdkBin, 'java.exe');
    const classpath = `${tempDir};${gameJar}`;
    execFileSync(java, ['-classpath', classpath, 'ForageCalibrationKahluaContract', luaPath, '--compile-only'], { cwd: gameRoot });

    const fixture = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
require = function(path) assert(path == 'ISUI/BuildRecipe/ISBuildPanel') end
Events = { OnGameStart = { Add = function(callback) error('unexpected deferred install') end } }
local calls = {}
ISBuildPanel = {}
function ISBuildPanel:updateContainers(forceRefresh)
  calls.forceRefresh = forceRefresh
  return 'vanilla-result'
end
function ISBuildPanel:createChildren()
  calls.childrenCreated = true
  return 'created-result'
end
function ISBuildPanel:setSortMode(mode) calls.sortMode = mode end
` + source + String.raw`
local panel = setmetatable({ logic = {} }, { __index = ISBuildPanel })
assert(panel:updateContainers(false) == 'vanilla-result')
assert(calls.forceRefresh == true,
  'movement refresh must force vanilla to repopulate inputs and invalidate cached availability')
assert(panel:createChildren() == 'created-result' and calls.childrenCreated)
assert(calls.sortMode == 'LastUsed',
  'the build menu must sort recipes by most recent use after vanilla creates its children')
assert(#logs <= 24)
`;
    const fixturePath = path.join(tempDir, 'building-menu-contract.lua');
    writeFileSync(fixturePath, fixture, 'utf8');
    const result = execFileSync(java, ['-classpath', classpath, 'ForageCalibrationKahluaContract', fixturePath], { cwd: gameRoot, encoding: 'utf8' });
    assert.match(result, /Kahlua contract passed/);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});
