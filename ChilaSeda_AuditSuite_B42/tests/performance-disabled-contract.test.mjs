import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const source = fs.readFileSync(
  path.resolve(import.meta.dirname, "../42/media/lua/client/ChilaPerformance.lua"),
  "utf8",
);

test("performance recorder is disabled before registering runtime hooks", () => {
  const flag = source.indexOf("local PERFORMANCE_CAPTURE_ENABLED = false");
  const guard = source.indexOf("if not PERFORMANCE_CAPTURE_ENABLED then return end");
  assert.ok(flag >= 0 && guard > flag, "explicit disabled flag and early return are present");
  for (const sideEffect of ["Events.OnTick.Add", "Events.OnRenderTick.Add", "Events.OnAIStateChange.Add", "ChilaPerfJ.startGame()"])
    assert.ok(source.indexOf(sideEffect) > guard, `${sideEffect} must remain behind the disabled guard`);
});

test("performance recorder Lua compiles with the installed Kahlua compiler", () => {
  const modRoot = path.resolve(import.meta.dirname, "..");
  const workspaceRoot = path.resolve(modRoot, "..");
  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  const jdkBin = path.join(workspaceRoot, ".tools/jdk-25.0.5/bin");
  const helper = path.join(
    workspaceRoot,
    "ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
  );
  const luaPath = path.join(modRoot, "42/media/lua/client/ChilaPerformance.lua");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-perf-disabled-kahlua-"));
  try {
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, helper]);
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", luaPath, "--compile-only"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Kahlua syntax compile passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
