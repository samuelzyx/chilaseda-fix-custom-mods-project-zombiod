import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { resolveJdkBin } from "../../ChilaSeda_Fix_Viewpoint_B42/tests/contract-paths.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/shared/ChilaSeda_ZombieClimbMoodlesGuard.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("climb guard only clears targets with missing Moodles before window/fence attack events", () => {
  assert.match(modInfo, /modversion=2\.3\.19/);
  assert.match(modInfo, /id=ChilaSeda_AnimalBalance_B42/);
  assert.match(readme, /Guardia de trepada zombi/);
  assert.match(lua, /Events\.OnAIStateChange\.Add\(onAIStateChange\)/);
  assert.match(lua, /TRACE_LIMIT = 16/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);

  const fixture = String.raw`
local callback
Events = { OnAIStateChange = { Add = function(fn) callback = fn end } }
ClimbThroughWindowState = { instance = function() return "window" end }
ClimbOverFenceState = { instance = function() return "fence" end }
instanceof = function(value, className) return type(value) == "table" and value.kind == className end
` + lua + String.raw`
assert(type(callback) == "function", "AI state listener must be registered")

local clearCount = 0
local normalTarget = { getMoodles = function() return {} end }
local zombie = {
    kind = "IsoZombie",
    target = normalTarget,
    getTarget = function(self) return self.target end,
    setTarget = function(self, target) clearCount = clearCount + 1; self.target = target end,
}
callback(zombie, "other")
assert(clearCount == 0 and zombie.target == normalTarget, "other AI states must be untouched")
callback(zombie, "window")
assert(clearCount == 0 and zombie.target == normalTarget, "valid Moodles target must be preserved")

local missingTarget = { getMoodles = function() return nil end }
zombie.target = missingTarget
callback(zombie, "fence")
assert(clearCount == 1 and zombie.target == nil, "target without Moodles must be cleared")

local throwingTarget = { getMoodles = function() error("getter failed") end }
zombie.target = throwingTarget
callback(zombie, "window")
assert(clearCount == 2 and zombie.target == nil, "failed Moodle read must clear unsafe target")

local nonZombie = { kind = "IsoPlayer", target = missingTarget }
callback(nonZombie, "window")
assert(clearCount == 2 and nonZombie.target == missingTarget, "players must not be modified")

local failingZombie = {
    kind = "IsoZombie",
    getTarget = function() return missingTarget end,
    setTarget = function() error("setter failed") end,
}
local ok = pcall(callback, failingZombie, "fence")
assert(ok, "guard must contain a failed clear and use its fallback")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zombie-climb-moodles-"));
  try {
    const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "zombie-climb-moodles-contract.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const java = path.join(jdkBin, "java.exe");
    const classpath = `${gameJar};${tempDir}`;
    const executed = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", fixturePath], {
      cwd: gameRoot,
      encoding: "utf8",
    });
    assert.match(executed, /Kahlua contract passed/);

    const syntax = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", luaPath, "--compile-only"], {
      cwd: gameRoot,
      encoding: "utf8",
    });
    assert.match(syntax, /Kahlua syntax compile passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
