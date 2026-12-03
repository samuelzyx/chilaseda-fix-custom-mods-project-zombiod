import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const modRoot = path.resolve(testDir, "..");
const luaPath = path.join(modRoot, "42", "media", "lua", "client", "ChilaSeda_WayMoreCarsSkeletonFix.lua");
const modInfoPath = path.join(modRoot, "42", "mod.info");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("patch loads after WayMoreCars and its bounded runtime marker compiles", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  const modInfo = fs.readFileSync(modInfoPath, "utf8");
  assert.match(modInfo, /^id=ChilaSeda_Fix_WayMoreCars_B42$/m);
  assert.match(modInfo, /^loadModAfter=WayMoreCars$/m);
  assert.match(modInfo, /^versionMin=42\.21$/m);
  assert.match(lua, /local TRACE_ENABLED = true/);
  assert.match(lua, /\[ChilaSeda_WayMoreCarsSkeletonFix\] loaded; sanitizedAssets=2/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "waymorecars-kahlua-"));
  try {
    const javac = path.join(jdkBin, "javac.exe");
    const java = path.join(jdkBin, "java.exe");
    const harness = path.join(testDir, "LuaCompileContract.java");
    execFileSync(javac, ["-classpath", gameJar, "-d", tempDir, harness], { encoding: "utf8" });
    const output = execFileSync(
      java,
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", luaPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /WayMoreCars Lua compiled by Kahlua/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
