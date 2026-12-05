import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const tracePath = path.join(modRoot, "42/media/lua/client/zzzzz_ChilaSeda_WaterFillRuntimeTrace.lua");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("water fill trace preserves vanilla callback/action returns and caps output", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const source = fs.readFileSync(tracePath, "utf8");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "water-fill-runtime-trace-"));
  try {
    const fixture = `
local logs = {}
print = function(line) logs[#logs + 1] = line end
require = function() end
local callbackArgs
ISWorldObjectContextMenu = { onTakeWater = function(...)
    callbackArgs = {...}
    return "vanilla-result", 17
end }
local actionCalls = {}
ISTakeWaterAction = {}
for _, name in ipairs({"start", "isValid", "transferFluid", "complete", "perform", "stop"}) do
    ISTakeWaterAction[name] = function(self, ...)
        actionCalls[name] = (actionCalls[name] or 0) + 1
        if name == "isValid" then return true, "valid-extra" end
        if name == "transferFluid" then return 0.25, "transfer-extra" end
        return name .. "-result", name .. "-extra"
    end
end
local function object(name, amount)
    return { getName = function() return name end,
        getFullType = function() return name end,
        getFluidAmount = function() return amount end,
        getFluidContainer = function(self) return self end,
        getAmount = function() return amount end }
end
local water = object("WaterSource", 1.5)
local bottle = object("Base.Bottle", 0.1)
local selected = { bottle }
` + source + `
local callbackResult, callbackExtra = ISWorldObjectContextMenu.onTakeWater("world", water, selected, bottle, 0)
assert(callbackResult == "vanilla-result" and callbackExtra == 17, "callback returns preserved")
assert(callbackArgs[1] == "world" and callbackArgs[2] == water and callbackArgs[3] == selected
    and callbackArgs[4] == bottle and callbackArgs[5] == 0, "callback arguments preserved")
local action = { item = bottle, waterObject = water, waterUnit = 1,
    startUsedAmount = 0.1, endUsedAmount = 1 }
for _, name in ipairs({"start", "isValid", "transferFluid", "complete", "perform", "stop"}) do
    local a, b = ISTakeWaterAction[name](action, 0.25)
    assert(a ~= nil and b ~= nil, name .. " returns preserved")
end
assert(actionCalls.start == 1 and actionCalls.isValid == 1 and actionCalls.transferFluid == 1
    and actionCalls.complete == 1 and actionCalls.perform == 1 and actionCalls.stop == 1,
    "each vanilla action method called exactly once")
assert(#logs > 0 and #logs <= 32, "trace emits bounded water diagnostics")
for index = 1, 80 do ISWorldObjectContextMenu.onTakeWater("w", water, selected, bottle, 0) end
assert(#logs == 32, "trace stops at its 32-line cap")
`;
    const fixturePath = path.join(tempDir, "water-fill-runtime-trace.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir,
      path.join(modRoot, "tests/LuaCompileContract.java")]);
    const result = execFileSync(path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
