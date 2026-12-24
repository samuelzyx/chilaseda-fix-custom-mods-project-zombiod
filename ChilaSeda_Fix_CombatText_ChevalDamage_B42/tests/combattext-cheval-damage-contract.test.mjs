import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_CombatTextChevalDamage.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = process.env.PZ_JDK_BIN ?? path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const viewpointRoot = path.resolve(modRoot, "../ChilaSeda_Fix_Viewpoint_B42");

test("Combat Text tracks damage without a player hit when a zombie touches a Cheval", () => {
  assert.match(modInfo, /^id=ChilaSeda_Fix_CombatText_ChevalDamage_B42$/m);
  assert.match(modInfo, /^require=CombatText,ChevalDeFriseFix$/m);
  assert.match(modInfo, /^loadModAfter=CombatText,ChevalDeFriseFix$/m);
  assert.match(modInfo, /^modversion=1\.0\.0$/m);
  assert.match(lua, /result=ready target=CombatText source=ChevalType/);
  assert.ok(fs.existsSync(gameJar));

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "combattext-cheval-contract-"));
  try {
    const harness = path.join(viewpointRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
  const prelude = `local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
local updateEvent, deadEvent = {}, {}
function updateEvent.Add(callback) updateEvent.callback = callback end
function deadEvent.Add(callback) deadEvent.callback = callback end
Events = { OnZombieUpdate = updateEvent, OnZombieDead = deadEvent }
local squares = {}
local function squareAt(x, y, z)
  local key = tostring(x) .. "," .. tostring(y) .. "," .. tostring(z)
  if not squares[key] then
    local objects = {}
    squares[key] = {
      getX = function() return x end, getY = function() return y end, getZ = function() return z end,
      getSpecialObjects = function() return { size = function() return #objects end,
        get = function(_, i) return objects[i + 1] end, _items = objects } end,
    }
  end
  return squares[key]
end
getCell = function() return { getGridSquare = function(_, x, y, z) return squareAt(x, y, z) end } end
instanceof = function(object, className) return object.kind == className end
local cheval = { kind = "IsoThumpable", getModData = function() return { ChevalType = "wood" } end }
squareAt(1, 0, 0):getSpecialObjects()._items[1] = cheval
local player = { getX = function() return 0 end, getY = function() return 0 end }
local manager = {
  active = true, player = player,
  HealthBar = { HideWhenInactive = { distanceMoreThan = 20 } },
  barList = {}, calls = 0,
  onHit = function(self, uid, weapon, isCrit, item)
    self.calls = self.calls + 1
    self.barList[uid] = { currentHp = item.entity:getHealth() * 100, maxHp = item.entity:getHealth() * 100 }
  end,
}
CombatTextCache = { TrackingList = {}, TrackingListCount = 0, HealthBarManagers = { manager } }
getGameTime = function() return { getCalender = function() return { getTimeInMillis = function() return 1000 end } end } end
local function zombie(uid, x, health)
  local currentX = x
  local square = squareAt(currentX, 0, 0)
  return { health = health, square = square,
    getUID = function(self) return uid end, getHealth = function(self) return self.health end,
    getCurrentSquare = function(self) return self.square end,
    getX = function(self) return currentX end, getY = function() return 0 end,
    moveTo = function(self, nextX) currentX = nextX; self.square = squareAt(nextX, 0, 0) end,
    isDead = function() return false end,
  }
end
`;
    const checks = `
local updateCallback, deadCallback = updateEvent.callback, deadEvent.callback
assert(type(updateCallback) == "function" and type(deadCallback) == "function", "callbacks were not registered")
local target = zombie(101, -1, 1.0)
updateCallback(target) -- establish a nearby baseline before the cheval reaches the zombie
target:moveTo(0) -- enter contact range without a player weapon hit
target.health = 0.95
updateCallback(target)
local tracked = CombatTextCache.TrackingList[101]
assert(tracked and tracked.hp == 100 and tracked.weapon == nil, "environmental damage should create Combat Text tracking")
assert(manager.calls == 1 and manager.barList[101].currentHp == 100, "the first detected Cheval hit should enter the normal floating-damage polling path")
assert(table.concat(logs, "\\n"):find("source=cheval", 1, true), "source marker should identify Cheval tracking")

local unrelated = zombie(202, 100, 1.0)
updateCallback(unrelated)
unrelated.health = 0.90
updateCallback(unrelated)
assert(CombatTextCache.TrackingList[202] == nil, "damage without a Cheval contact must not activate Combat Text")

local alreadyTracked = zombie(303, 0, 0.8)
CombatTextCache.TrackingList[303] = { entity = alreadyTracked, weapon = {}, isCrit = false }
updateCallback(alreadyTracked)
alreadyTracked.health = 0.75
updateCallback(alreadyTracked)
assert(manager.calls == 1, "existing player-hit tracking must not create a duplicate bar")

local far = zombie(404, 30, 1.0)
updateCallback(far)
far.health = 0.95
updateCallback(far)
assert(CombatTextCache.TrackingList[404] == nil, "damage outside the Combat Text display radius must not create a bar")

deadCallback(target)
assert(table.concat(logs, "\\n"):find("result=tracked source=cheval", 1, true), "tracked damage trace is missing")
print("Combat Text Cheval damage Kahlua fixture passed")
`;
    const fixturePath = path.join(tempDir, "CombatTextChevalDamageFixture.lua");
    fs.writeFileSync(fixturePath, `${prelude}\n${lua}\n${checks}\n`, "utf8");
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "ForageCalibrationKahluaContract", fixturePath,
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
