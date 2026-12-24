import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { resolveJdkBin } from "../../ChilaSeda_Fix_Viewpoint_B42/tests/contract-paths.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/shared/ChilaSeda_AnimalBalance_DefensiveWildlife.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const wolfPriorityPath = path.join(modRoot, "42/media/lua/shared/ChilaSeda_AnimalBalance_WolfPriority.lua");
const wolfPriority = fs.readFileSync(wolfPriorityPath, "utf8");
const predationVisuals = fs.readFileSync(
  path.join(modRoot, "42/media/lua/client/UndeadWildlife_PredationVisuals.lua"),
  "utf8",
);
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const workshopWolfDefinitions = fs.readFileSync(
  "J:/SteamLibrary/steamapps/workshop/content/108600/3740052292/mods/CompanionDogs/42/media/lua/shared/Definitions/animal/WolfDefinitions.lua",
  "utf8",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("all Companion Dogs wolves become Undead Wildlife prey and carry defensive attack settings", () => {
  assert.match(workshopWolfDefinitions, /applyDogBehaviour\(wolffemale\)/);
  assert.match(workshopWolfDefinitions, /applyDogBehaviour\(wolfmale\)/);
  assert.match(workshopWolfDefinitions, /applyDogBehaviour\(wolfpup\)/);
  const dogDefinitions = fs.readFileSync(
    "J:/SteamLibrary/steamapps/workshop/content/108600/3740052292/mods/CompanionDogs/42/media/lua/shared/Definitions/animal/DogDefinitions.lua",
    "utf8",
  );
  assert.match(dogDefinitions, /function CompanionDogs\.applyDogBehaviour\(a\)[\s\S]*?a\.fleeZombies = false[\s\S]*?a\.attackBack = false/);
  assert.match(lua, /definition\.attackBack = true/);
  assert.match(lua, /wolf\.fleeZombies = false[\s\S]*?wolf\.attackIfStressed = true/);
  assert.match(lua, /wolfDefenseTraceLines >= 12/);
  assert.match(predationVisuals, /wolfTraceLines >= 12/);
  assert.match(lua, /WOLF_TYPES = \{ "wolfpup", "wolfmale", "wolffemale" \}/);
  assert.match(lua, /noReanimationTypes|NO_WOLF_REANIMATION/);
  assert.match(modInfo, /^modversion=2\.3\.19$/m);
  assert.match(modInfo, /^loadModAfter=.*UndeadWildlife.*CompanionDogs/m);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);

  const fixture = String.raw`
local onGameBoot
AnimalDefinitions = { animals = {
  wolfpup = { maxWeight = 9, attackDist = 0, baseDmg = 0, attackBack = false, attackIfStressed = true },
  wolfmale = { maxWeight = 20, attackDist = 0, baseDmg = 0, attackBack = false, attackIfStressed = true },
  wolffemale = { maxWeight = 18, attackDist = 0, baseDmg = 0, attackBack = false, attackIfStressed = true },
  hen = { maxWeight = 2, attackDist = 1, baseDmg = 0.1, attackIfStressed = true },
  infectedwolf = { maxWeight = 20, attackDist = 1, baseDmg = 0.2 },
} }
UndeadWildlife = {
  HostileTypes = { infectedwolf = true },
  LivingToUndead = { hen = "infectedchicken" },
  pickUndeadType = function(kind) return UndeadWildlife.LivingToUndead[kind] end,
}
function require(_) return true end
function print(_) end
local onTick
Events = {
  OnGameBoot = { Add = function(callback) onGameBoot = callback end },
  OnTick = { Add = function(callback) onTick = callback end },
}
` + lua + String.raw`
onGameBoot()
assert(AnimalDefinitions.animals.wolfmale.attackBack == true)
assert(AnimalDefinitions.animals.wolffemale.attackBack == true)
assert(AnimalDefinitions.animals.wolfpup.attackBack == true)
assert(AnimalDefinitions.animals.wolfmale.attackIfStressed == true)
assert(AnimalDefinitions.animals.wolffemale.attackIfStressed == true)
assert(AnimalDefinitions.animals.wolfpup.attackIfStressed == true)
assert(AnimalDefinitions.animals.wolfmale.fleeZombies == false)
assert(AnimalDefinitions.animals.wolffemale.fleeZombies == false)
assert(AnimalDefinitions.animals.wolfpup.fleeZombies == false)
assert(AnimalDefinitions.animals.hen.attackIfStressed == false)
assert(UndeadWildlife.LivingToUndead.wolfmale ~= nil)
assert(UndeadWildlife.LivingToUndead.wolffemale ~= nil)
assert(UndeadWildlife.LivingToUndead.wolfpup ~= nil)
assert(UndeadWildlife.pickUndeadType("wolfmale") == nil)
assert(UndeadWildlife.pickUndeadType("wolffemale") == nil)
assert(UndeadWildlife.pickUndeadType("wolfpup") == nil)
assert(UndeadWildlife.pickUndeadType("hen") == "infectedchicken")
assert(UndeadWildlife.LivingToUndead.infectedwolf == "infectedwolf")
assert(type(onTick) == "function")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "wolf-zombie-hostility-"));
  try {
    const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "wolf-zombie-hostility.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath, "--execute"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /passed|success|completed/i);
    const syntax = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", luaPath, "--compile-only"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(syntax, /compiled|success|passed/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("single-player wolf defense requests the nearest same-floor zombie without replacing active combat", () => {
  const isoAnimalBytecode = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", gameJar, "-p", "-c", "zombie.characters.animals.IsoAnimal"],
    { encoding: "utf8" },
  );
  const behaviorApi = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", gameJar, "-p", "zombie.characters.animals.behavior.BaseAnimalBehavior"],
    { encoding: "utf8" },
  );
  const cellApi = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", gameJar, "-p", "zombie.iso.IsoCell"],
    { encoding: "utf8" },
  );
  assert.match(isoAnimalBytecode, /public zombie\.characters\.animals\.behavior\.BaseAnimalBehavior getBehavior\(\);/);
  assert.match(isoAnimalBytecode, /public boolean isAnimalAttacking\(\);/);
  assert.match(isoAnimalBytecode, /GameServer\.server[\s\S]*AnimalDefinitions\.attackBack[\s\S]*BaseAnimalBehavior\.goAttack/);
  assert.match(behaviorApi, /public void goAttack\(zombie\.characters\.IsoGameCharacter\);/);
  assert.match(cellApi, /public java\.util\.List<zombie\.characters\.animals\.IsoAnimal> getAnimals\(\);/);
  assert.match(cellApi, /public java\.util\.ArrayList<zombie\.characters\.IsoZombie> getZombieList\(\);/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "wolf-defense-sp-"));
  try {
    const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "wolf-defense-sp.lua");
    fs.writeFileSync(fixturePath, String.raw`
local onBoot, onTick
local function list(values)
  function values:size() return #self end
  function values:get(index) return self[index + 1] end
  return values
end
local function wolf(kind, x, z, alreadyAttacking)
  local animal = { kind = kind, x = x, z = z, attacking = alreadyAttacking, requested = nil }
  function animal:getAnimalType() return self.kind end
  function animal:isDead() return false end
  function animal:getZ() return self.z end
  function animal:isAnimalAttacking() return self.attacking end
  local behavior = {}
  function behavior:goAttack(target)
    animal.requested = target
    animal.attacking = true
  end
  function animal:getBehavior() return behavior end
  return animal
end
local function zombie(x, z)
  local target = { x = x, z = z }
  function target:isDead() return false end
  function target:getZ() return self.z end
  function target:DistTo(animal)
    local dx = self.x - animal.x
    local dy = 0 - (animal.y or 0)
    return math.sqrt(dx * dx + dy * dy)
  end
  return target
end
local pup = wolf("wolfpup", 0, 0, false)
local female = wolf("wolffemale", 20, 0, false)
local busyMale = wolf("wolfmale", 40, 0, true)
local distantMale = wolf("wolfmale", 60, 0, false)
local hen = wolf("hen", 0, 0, false)
local z1, z2, wrongFloor = zombie(2.5, 0), zombie(21, 0), zombie(0.5, 1)
local cell = { animals = list({ pup, female, busyMale, distantMale, hen }), zombies = list({ z1, z2, wrongFloor }) }
function cell:getAnimals() return self.animals end
function cell:getZombieList() return self.zombies end
function getCell() return cell end
function require(_) return true end
function print(_) end
AnimalDefinitions = { animals = {
  wolfpup = { maxWeight = 9, attackDist = 1, baseDmg = 0.1 },
  wolfmale = { maxWeight = 20, attackDist = 1, baseDmg = 0.1 },
  wolffemale = { maxWeight = 18, attackDist = 1, baseDmg = 0.1 },
} }
UndeadWildlife = { HostileTypes = {}, LivingToUndead = {}, pickUndeadType = function() return nil end }
Events = {
  OnGameBoot = { Add = function(callback) onBoot = callback end },
  OnTick = { Add = function(callback) onTick = callback end },
}
` + lua + String.raw`
onBoot()
for _ = 1, 14 do onTick() end
assert(pup.requested == nil)
onTick()
assert(pup.requested == z1)
assert(female.requested == z2)
assert(busyMale.requested == nil)
assert(distantMale.requested == nil)
assert(hen.requested == nil)
print("Wolf single-player defense Kahlua contract passed")
`, "utf8");
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Kahlua contract passed:.*wolf-defense-sp\.lua/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("nearby player priority keeps wolf hunting but preserves player targets", () => {
  assert.match(predationVisuals, /WolfPriority\.shouldYieldToPlayer\(playerDistance, PLAYER_PRIORITY_RANGE, animal:getAnimalType\(\)\)/);
  assert.match(predationVisuals, /WolfPriority\.shouldAcquireWolfNearPlayer\([\s\S]*?targetIsNonAnimal, currentAnimalType\)/);
  assert.match(predationVisuals, /findNearest\(zombie, animals, range, targetCounts, playerNear\)/);
  assert.match(predationVisuals, /\[ChilaSeda_AnimalBalance\]\[WolfCombatTrace\]/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "wolf-player-priority-"));
  try {
    const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "wolf-player-priority.lua");
    fs.writeFileSync(fixturePath, wolfPriority + String.raw`
assert(ChilaSedaAnimalBalanceWolfPriority.isWolfType("wolfmale"))
assert(ChilaSedaAnimalBalanceWolfPriority.isWolfType("wolffemale"))
assert(not ChilaSedaAnimalBalanceWolfPriority.isWolfType("hen"))
assert(not ChilaSedaAnimalBalanceWolfPriority.shouldYieldToPlayer(2, 3, "wolfmale"))
assert(not ChilaSedaAnimalBalanceWolfPriority.shouldYieldToPlayer(2, 3, "wolffemale"))
assert(ChilaSedaAnimalBalanceWolfPriority.shouldYieldToPlayer(2, 3, "hen"))
assert(not ChilaSedaAnimalBalanceWolfPriority.shouldYieldToPlayer(4, 3, "hen"))
assert(ChilaSedaAnimalBalanceWolfPriority.shouldAcquireWolfNearPlayer(2, 3, false, nil))
assert(ChilaSedaAnimalBalanceWolfPriority.shouldAcquireWolfNearPlayer(2, 3, false, "wolfmale"))
assert(not ChilaSedaAnimalBalanceWolfPriority.shouldAcquireWolfNearPlayer(2, 3, true, nil))
assert(not ChilaSedaAnimalBalanceWolfPriority.shouldAcquireWolfNearPlayer(2, 3, false, "hen"))
assert(not ChilaSedaAnimalBalanceWolfPriority.shouldAcquireWolfNearPlayer(4, 3, false, nil))
print("Wolf player-priority Kahlua contract passed")
`, "utf8");
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Kahlua contract passed:.*wolf-player-priority\.lua/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
