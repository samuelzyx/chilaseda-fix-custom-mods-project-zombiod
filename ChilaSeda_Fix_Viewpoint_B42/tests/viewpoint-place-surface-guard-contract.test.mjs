import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointPlaceSurfaceGuard.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("surface toggle safely waits for the placement cursor surface list", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  const prelude = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
local originalCalls = 0
local tickCallbacks = {}
local function removeTick(callback)
    for index, current in ipairs(tickCallbacks) do
        if current == callback then table.remove(tickCallbacks, index); return end
    end
end
Events = { OnTick = {
    Add = function(callback) tickCallbacks[#tickCallbacks + 1] = callback end,
    Remove = removeTick,
} }
ISPlace3DItemCursor = nil
`;
  const checks = String.raw`
assert(#tickCallbacks == 1,
    "guard retries installation instead of requiring the unloaded vanilla module")
ISPlace3DItemCursor = {
    checkSelectSurfaceKey = function(self)
        originalCalls = originalCalls + 1
        self.surfaceSelected = self.surfaceSelected + 1
    end,
}
tickCallbacks[1]()
assert(#tickCallbacks == 0,
    "retry callback removes itself after installing the guard")

local missing = { surfaceSelected = 1, surfacesPossible = nil }
ISPlace3DItemCursor.checkSelectSurfaceKey(missing)
assert(originalCalls == 0 and missing.surfaceSelected == 1,
    "missing surfaces skip only this frame's vanilla key handling")
assert(#logs == 3 and logs[3]:find("surface-toggle skipped", 1, true),
    "missing-list fallback is diagnosed once")

local nonTableList = { surfaceSelected = 1, surfacesPossible = "not-a-lua-table" }
ISPlace3DItemCursor.checkSelectSurfaceKey(nonTableList)
assert(originalCalls == 0 and nonTableList.surfaceSelected == 1,
    "non-table surface lists skip unsafe length evaluation")

local ready = { surfaceSelected = 1, surfacesPossible = { 0, 0.5 } }
ISPlace3DItemCursor.checkSelectSurfaceKey(ready)
ISPlace3DItemCursor.checkSelectSurfaceKey(ready)
assert(originalCalls == 2 and ready.surfaceSelected == 3,
    "vanilla key handling continues once surfaces are available")
assert(logs[2]:find("patch installed", 1, true),
    "installation is reported once")
`;

  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-place-surface-"));
  try {
    const contractPath = path.join(tempDir, "viewpoint-place-surface-guard.lua");
    fs.writeFileSync(contractPath, prelude + lua + checks, "utf8");
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
