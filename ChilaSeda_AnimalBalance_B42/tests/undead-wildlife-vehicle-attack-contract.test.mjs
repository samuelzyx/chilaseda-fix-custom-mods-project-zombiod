import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { resolveJdkBin } from "../../ChilaSeda_Fix_Viewpoint_B42/tests/contract-paths.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/server/UndeadWildlife_Aggro.lua");
const source = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("Undead Wildlife server attacks cannot hit vehicle occupants or targets on another floor", () => {
  assert.match(modInfo, /^modversion=2\.3\.18$/m);
  const guard = source.match(/isVehicleProtectedOccupant = function\(player\)[\s\S]*?\nend/)?.[0];
  assert.ok(guard, "vehicle occupancy guard must exist");
  assert.match(guard, /pcall\(function\(\)[\s\S]*?player:getVehicle\(\)/);
  assert.match(guard, /return true, "vehicle-check-error"/);
  assert.match(guard, /return true, "inside-vehicle"/);
  assert.match(guard, /return false, "on-foot"/);
  assert.match(source, /vehicle-check-error/);
  assert.match(source, /attackProtectionTraceCount >= 12/);
  assert.match(source, /ChilaSedaAnimalBalanceAttackProtectionTraceEnabled/);
  assert.match(source, /\[ChilaSeda_AnimalBalance\]\[AttackProtection\] result=blocked/);

  const begin = source.slice(source.indexOf("local function beginCommittedAttack"), source.indexOf("if ChilaSedaAnimalBalanceFenceAttackTraceEnabled"));
  assert.ok(begin.indexOf("isVehicleProtectedOccupant(player)") < begin.indexOf("local animalType"),
    "vehicle protection must prevent committing an attack against an occupant");
  assert.match(begin, /vehicleAttackTrace\(animal, protectionReason, "start"\)/);

  const process = source.slice(source.indexOf("local function processCommittedAttack"), source.indexOf("local function checkSkeletonRaccoonAggro"));
  assert.match(process, /target:getZ\(\) ~= animal:getZ\(\)/,
    "an attack must be cancelled when target and animal are on different floors");
  assert.match(process, /vehicleAttackTrace\(animal, "different-floor", "impact"\)/,
    "the vertical-level rejection must leave a bounded diagnostic marker");
  const serverImpact = process.slice(process.indexOf("if isServer() and not state.impacted"), process.indexOf("if not isServer() and not state.impacted"));
  assert.ok(serverImpact.indexOf("isVehicleProtectedOccupant(target)") < serverImpact.indexOf("applyCommittedHit"),
    "the server must recheck occupancy immediately before damage");
  assert.match(serverImpact, /cancelCommittedAttack\(animal\)/);
  assert.match(serverImpact, /vehicleAttackTrace\(animal, protectionReason, "impact"\)/);

  const fixture = String.raw`
local isVehicleProtectedOccupant
` + guard + String.raw`
local onFoot, onFootReason = isVehicleProtectedOccupant({ getVehicle = function() return nil end })
assert(not onFoot and onFootReason == "on-foot")
local inVehicle, vehicleReason = isVehicleProtectedOccupant({ getVehicle = function() return {} end })
assert(inVehicle and vehicleReason == "inside-vehicle")
local unavailable, unavailableReason = isVehicleProtectedOccupant({ getVehicle = function() error("not ready") end })
assert(unavailable and unavailableReason == "vehicle-check-error")
`;
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "uw-vehicle-attack-"));
  try {
    const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "vehicle-attack-contract.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const java = path.join(jdkBin, "java.exe");
    const classpath = `${gameJar};${tempDir}`;
    const executed = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", fixturePath, "--execute"], {
      cwd: path.dirname(gameJar), encoding: "utf8",
    });
    assert.match(executed, /passed|success|completed/i);
    const syntax = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", luaPath, "--compile-only"], {
      cwd: path.dirname(gameJar), encoding: "utf8",
    });
    assert.match(syntax, /compiled|success|passed/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
