import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const routingPath = path.join(
  modRoot,
  "42/media/lua/client/ChilaSeda_ViewpointRuneExpRouting.lua",
);
const routingLua = fs.readFileSync(routingPath, "utf8");
const haloPath = path.join(
  modRoot,
  "42/media/lua/client/ChilaSeda_ViewpointHaloNotifications.lua",
);
const haloLua = fs.readFileSync(haloPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("Rune Exp floating XP is suppressed only when its fixed Halo replacement succeeds", () => {
  assert.match(modInfo, /^modversion=2\.0\.219$/m);
  assert.match(haloLua, /require "ChilaSeda_ViewpointRuneExpRouting"/);
  assert.match(haloLua, /showFixed\([\s\S]*?"RuneExp"\)/);
  assert.match(haloLua, /routing\.shouldSuppressOriginalDrop/);
  assert.match(haloLua, /if okSuppress and suppress then[\s\S]*?return[\s\S]*?end/);
  assert.match(haloLua, /return original\(self, perk, amount, \.\.\.\)/);

  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "rune-exp-duplicate-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    for (const luaFile of [routingPath, haloPath]) {
      execFileSync(
        path.join(jdkBin, "java.exe"),
        ["-classpath", `${tempDir};${gameJar}`, "ForageCalibrationKahluaContract", luaFile, "--compile-only"],
        { cwd: gameRoot },
      );
    }
    const fixturePath = path.join(tempDir, "RuneExpDuplicateSuppression.lua");
    fs.writeFileSync(fixturePath, `${routingLua}\n${String.raw`
local route = ChilaSedaViewpointRuneExpRouting.shouldSuppressOriginalDrop
assert(route(true, true) == true, "successful custom notice replaces Rune Exp floating XP")
assert(route(false, true) == false, "failed custom notice preserves Rune Exp fallback")
assert(route(true, false) == false, "disabled custom notices preserve Rune Exp fallback")
assert(route(false, false) == false, "disabled and failed routes preserve fallback")
print("Rune Exp duplicate suppression fixture passed")
`}`, "utf8");
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${tempDir};${gameJar}`, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(result, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
