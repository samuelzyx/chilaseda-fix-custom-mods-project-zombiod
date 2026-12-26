import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_CheckAroundVoiceLineLists.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const configuredJdk = process.env.PZ_JDK_HOME;
const jdkCandidates = [...(configuredJdk ? [path.join(configuredJdk, "bin"), configuredJdk] : []),
  "../.tools/jdk-25.0.5/bin", "../../.tools/jdk-25.0.5/bin", "../../../.tools/jdk-25.0.5/bin"]
  .map((candidate) => path.resolve(modRoot, candidate));
const jdkBin = jdkCandidates.find((candidate) => fs.existsSync(path.join(candidate, "javap.exe"))) ?? jdkCandidates[0];
const harness = path.resolve(modRoot, "../ChilaSeda_Fix_Viewpoint_B42/tests/ForageCalibrationKahluaContract.java");
const actionPath = process.env.PZ_CHECKAROUND_TIMED_ACTION_PATH
  ?? "J:/SteamLibrary/steamapps/workshop/content/108600/3300688173/mods/Check Around/42/media/lua/shared/CheckAroundTimedActions/ISCheckBehindObject.lua";

test("rollCreek uses B42.23 CharacterStat API and leaves start free to initialize its beam", () => {
  assert.match(lua, /stats:get\(CharacterStat\.PANIC\)/);
  assert.match(lua, /stats:get\(CharacterStat\.STRESS\)/);
  assert.match(lua, /stats:get\(CharacterStat\.PAIN\)/);
  assert.doesNotMatch(lua, /stats:get(Panic|Stress|Pain)\(/);
  const statsApi = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", gameJar, "-p",
    "zombie.characters.Stats", "zombie.characters.CharacterStat"], { encoding: "utf8" });
  assert.match(statsApi, /public float get\(zombie\.characters\.CharacterStat\)/);
  for (const stat of ["PANIC", "STRESS", "PAIN"]) assert.match(statsApi, new RegExp(`public static final .* ${stat};`));
  assert.doesNotMatch(statsApi, /getPanic\(|getStress\(|getPain\(/);
  const action = fs.readFileSync(actionPath, "utf8");
  const startAt = action.indexOf("function ISCheckBehindObject:start()");
  const voiceAt = action.indexOf("self:setVoicelines()", startAt);
  const beamAt = action.indexOf("self:setStartingBeam()", startAt);
  assert.ok(startAt >= 0 && voiceAt > startAt && beamAt > voiceAt, "voice line setup precedes beam initialization");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "check-around-stats-contract-"));
  try {
    const script = path.join(tempDir, "contract.lua");
    const checks = [
      "local logs = {}",
      "print = function(message) logs[#logs + 1] = tostring(message) end",
      "CheckAround = { ApplyVoiceline = function() return true end, Voicelines_BehindDoorNoZombies = {'quiet'}, Voicelines_zombiesBehindDoor = {'zombie'} }",
      "WorldTools = { IsDoor = function() return true end, IsWindow = function() return false end }",
      "ISCheckBehindObject = { setVoicelines = function() end, perform = function() end }",
      "Perks = { Lightfoot = 1, Nimble = 2, Sneak = 3 }",
      "CharacterTrait = { GRACEFUL = 1, INCONSPICUOUS = 2, CONSPICUOUS = 3, CLUMSY = 4 }",
      "CharacterStat = { PANIC = 11, STRESS = 12, PAIN = 13 }",
      "local reads = {}",
      "local stats = { get = function(self, stat) reads[#reads + 1] = stat; return ({[11]=0,[12]=0,[13]=0})[stat] end }",
      "local character = { getPerkLevel = function() return 0 end, isSneaking = function() return false end, getStats = function() return stats end, hasTrait = function() return false end }",
      "local object = { getHealth = function() return 10 end, getMaxHealth = function() return 10 end }",
      "GENERAL_RANDOM = { random = function() return 100 end }",
      "getWorld = function() return { getFreeEmitter = function() return { playSoundImpl = function() end } end } end",
      "addSound = function() end",
      "SandboxVars = { CheckAround = { Radius = 3 } }",
      "local function require(name) if name == 'CheckAround_module' then return CheckAround elseif name == 'DoggyTools/WorldTools' then return WorldTools end end",
      lua,
      "ISCheckBehindObject.rollCreek({character=character}, object)",
      "assert(#reads == 3 and reads[1] == 11 and reads[2] == 12 and reads[3] == 13, 'PANIC/STRESS/PAIN are read using CharacterStat constants')",
      "assert(logs[1] == '[ChilaSeda CheckAroundVoiceLineLists] Loaded v0.1.3', 'patch loaded')",
      "assert(logs[2] == '[ChilaSeda CheckAroundVoiceLineLists] rollCreek stats=CharacterStat result=ready', 'rollCreek success trace is emitted')",
    ].join("\n");
    fs.writeFileSync(script, checks, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`,
      "ForageCalibrationKahluaContract", script], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
