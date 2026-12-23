import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { resolveJdkBin } from "../../ChilaSeda_Fix_Viewpoint_B42/tests/contract-paths.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/UndeadWildlife_PredationVisuals.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);
const helperMatch = lua.match(/local function discardInvalidState\(zombie, state, context\)[\s\S]*?\nend/);

test("invalid Undead Wildlife pursuit state is discarded without indexing a missing target", () => {
  assert.ok(helperMatch, "invalid-state guard helper must exist in the local override");
  assert.match(modInfo, /modversion=2\.3\.18/);
  assert.match(lua, /local invalidStateTraceLines = 0/);
  assert.match(helperMatch[0], /type\(state\) == "table" then return false/);
  assert.match(helperMatch[0], /states\[zombie\] = nil/);
  assert.match(helperMatch[0], /state-invalid context=/);
  assert.match(helperMatch[0], /invalidStateTraceLines < 8/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);

  const fixture = String.raw`
local states = {}
local invalidStateTraceLines = 0
local logs, clearCount = {}, 0
local function clearTarget(_) clearCount = clearCount + 1 end
local function debugLog(message) logs[#logs + 1] = message end
` + helperMatch[0] + String.raw`
local zombie = {}
states[zombie] = false
assert(discardInvalidState(zombie, false, "update"))
assert(states[zombie] == nil and clearCount == 1)
assert(string.find(logs[1], "state-invalid context=update type=boolean result=discarded", 1, true))

local valid = { animal = {} }
states[zombie] = valid
assert(not discardInvalidState(zombie, valid, "update"))
assert(states[zombie] == valid and clearCount == 1, "valid pursuit state must be preserved")

states[zombie] = nil
assert(discardInvalidState(zombie, nil, "stale-update"), "nil state must be handled safely")
assert(clearCount == 2)
for _ = 1, 10 do discardInvalidState(zombie, false, "repeat") end
assert(invalidStateTraceLines == 8 and #logs == 8, "invalid-state logging must stay bounded")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "undead-invalid-state-"));
  try {
    const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "invalid-state-contract.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const java = path.join(jdkBin, "java.exe");
    const classpath = `${gameJar};${tempDir}`;
    const executed = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", fixturePath, "--execute"], {
      cwd: gameRoot,
      encoding: "utf8",
    });
    assert.match(executed, /passed|success|completed/i);

    const syntax = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", luaPath, "--compile-only"], {
      cwd: gameRoot,
      encoding: "utf8",
    });
    assert.match(syntax, /compiled|success|passed/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
