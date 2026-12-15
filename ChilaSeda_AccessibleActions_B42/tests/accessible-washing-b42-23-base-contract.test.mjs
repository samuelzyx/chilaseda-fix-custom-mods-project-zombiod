import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const modRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(modRoot, '42/media/lua/client/ChilaSeda_AccessibleWashing.lua');
const gameJar = 'J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar';
const jdkBin = 'C:/Users/zyxsa/Zomboid/mods/.tools/jdk-25.0.5/bin';
const harness = path.join(modRoot, 'tests/LuaCompileContract.java');
const gameLua = 'J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua';
const baseObject = fs.readFileSync(path.join(gameLua, 'shared/ISBaseObject.lua'), 'utf8');
const baseTimedAction = fs.readFileSync(path.join(gameLua, 'shared/TimedActions/ISBaseTimedAction.lua'), 'utf8');
const source = fs.readFileSync(sourcePath, 'utf8');

const prelude = String.raw`
require = function() end
local function event() return { Add = function(callback) end } end
Events = { OnFillWorldObjectContextMenu = event(), OnFillInventoryObjectContextMenu = event() }
ISWorldObjectContextMenu = {}
ISInventoryPaneContextMenu = {}
Metabolics = { HeavyDomestic = 7 }
local logs = {}
print = function(value) logs[#logs + 1] = tostring(value) end
`;

const assertions = String.raw`
assert(ISCleanBandage ~= nil, 'B42.23 must install the local base-action fallback')
assert(ISCleanBandageAccessible ~= nil and ISCleanBandageInRain ~= nil, 'both accessible actions should derive')
local inventory = { Remove = function(self, item) end, AddItem = function(self, result) return { result = result, getContainer = function() return inventory end } end }
local character = {
  getInventory = function() return inventory end,
  isTimedActionInstant = function() return false end,
  isPrimaryHandItem = function() return false end,
  isSecondaryHandItem = function() return false end,
  setMetabolicTarget = function() end,
  faceLocation = function() end,
  shouldBeTurning = function() return false end,
}
local item = { getContainer = function() return inventory end, setJobDelta = function() end }
local water = {
  amount = 2,
  getFluidAmount = function(self) return self.amount end,
  getSquare = function() return { getX = function() return 1 end, getY = function() return 2 end } end,
  useFluid = function(self, count) self.amount = self.amount - count; return self.amount end,
}
local recipe = { getResult = function() return { getType = function() return 'Bandage' end } end }
local action = ISCleanBandageAccessible:new(character, item, water, recipe, inventory)
assert(action.item == item and action.waterObject == water and action.result == 'Bandage')
assert(action.maxTime == 50 and action.stopOnWalk == true, 'fallback should use vanilla base-action defaults')
assert(action:isValid(), 'fallback action should accept an owned dirty item and available water')
water.amount = 0
assert(not action:isValid(), 'fallback action should reject an empty water source')
assert(#logs == 1 and logs[1]:find('wash-base=fallback-ISBaseTimedAction', 1, true), 'bounded fallback trace should identify the route')
`;

test('B42.23 loads AccessibleWashing and builds washing actions without the removed vanilla class', () => {
  assert.ok(fs.existsSync(gameJar), 'Project Zomboid Java archive is required');
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'accessible-washing-b42-23-'));
  try {
    execFileSync(path.join(jdkBin, 'javac.exe'), ['-classpath', gameJar, '-d', tempDir, harness]);
    const contractPath = path.join(tempDir, 'accessible-washing-contract.lua');
    fs.writeFileSync(contractPath, `${prelude}\n${baseObject}\n${baseTimedAction}\n${source}\n${assertions}`, 'utf8');
    const output = execFileSync(path.join(jdkBin, 'java.exe'), [
      '-classpath', `${gameJar}${path.delimiter}${tempDir}`, 'LuaCompileContract', contractPath,
    ], { cwd: path.dirname(gameJar), encoding: 'utf8' });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
