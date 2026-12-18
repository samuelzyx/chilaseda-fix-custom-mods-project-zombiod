import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_SmartRadialNativeOptions_B42.lua");
const luaSource = fs.readFileSync(luaPath, "utf8");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const harnessPath = path.join(modRoot, "tests/SmartRadialQueueGuardKahluaContract.java");

test("queue rejects actions without characters and preserves valid actions", () => {
  assert.match(luaSource, /local QUEUE_GUARD_TRACE_ENABLED = true/);
  assert.match(luaSource, /local QUEUE_GUARD_TRACE_MAX = 16/);
  assert.match(luaSource, /character-null/);
  assert.match(luaSource, /fallback=skip/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "smart-radial-queue-guard-"));
  try {
    const setupPath = path.join(tempDir, "setup.lua");
    const assertionsPath = path.join(tempDir, "assertions.lua");
    fs.writeFileSync(setupPath, String.raw`
queueGuardBoot, queueGuardStart, queueGuardTraces, queueGuardForwarded = {}, {}, {}, {}
require = function() return true end
print = function(value) queueGuardTraces[#queueGuardTraces + 1] = tostring(value) end
Events = {
  OnGameBoot = { Add = function(callback) queueGuardBoot[#queueGuardBoot + 1] = callback end },
  OnGameStart = { Add = function(callback) queueGuardStart[#queueGuardStart + 1] = callback end },
}
SRMMenuObject = { addSlice = function() return true end }
ISInventoryPaneContextMenu = {}
ISTimedActionQueue = {
  add = function(action)
    queueGuardForwarded[#queueGuardForwarded + 1] = action
    return "queued", action
  end,
}
` , "utf8");
    const sourceAssertions = String.raw`
assert(#queueGuardBoot == 1, "Smart Radial should install one boot callback")
queueGuardBoot[1]()
local result = ISTimedActionQueue.add(nil)
assert(result == nil and #queueGuardForwarded == 0, "nil actions must be rejected")
result = ISTimedActionQueue.add({ Type = "ISForageAction", character = nil })
assert(result == nil and #queueGuardForwarded == 0, "forage without character must be rejected")
result = ISTimedActionQueue:add({ Type = "ISForageAction", character = nil })
assert(result == nil and #queueGuardForwarded == 0, "colon-style forage without character must be rejected")
local valid = { Type = "ISForageAction", character = {} }
local queued, queuedAction = ISTimedActionQueue.add(valid)
assert(queued == "queued" and queueGuardForwarded[1] == valid and #queueGuardForwarded == 1,
    "valid action should retain original queue behavior")
local rejectedTraces = 0
for _, line in ipairs(queueGuardTraces) do
  if string.find(line, "event=queue-action-rejected", 1, true)
      and string.find(line, "fallback=skip", 1, true) then
    rejectedTraces = rejectedTraces + 1
  end
end
assert(rejectedTraces == 3, "each invalid action should emit a bounded fallback trace")
`;
    fs.writeFileSync(assertionsPath, sourceAssertions, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harnessPath]);
    execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "SmartRadialQueueGuardKahluaContract",
      setupPath, luaPath, assertionsPath,
    ], { cwd: gameRoot, encoding: "utf8" });
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
