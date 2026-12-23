import { resolveJdkBin } from "./contract-paths.mjs";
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
const jdkBin = resolveJdkBin(modRoot);

test("Rune Exp Halo routing preserves its tracked skill progress bar", () => {
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*RUNE-EXP/m);
  assert.match(haloLua, /require "ChilaSeda_ViewpointRuneExpRouting"/);
  assert.match(haloLua, /showFixed\([\s\S]*?"RuneExp"\)/);
  assert.match(haloLua, /routing\.shouldSuppressOriginalDrop/);
  assert.match(haloLua, /routing\.syncProgressBar, self, perk/);
  assert.match(haloLua, /result=progress-synced/);
  assert.match(haloLua, /result=original-fallback reason=progress-sync-failed/);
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
local routing = ChilaSedaViewpointRuneExpRouting
local route = routing.shouldSuppressOriginalDrop
assert(route(true, true) == true, "successful custom notice replaces duplicate XP drop")
assert(route(false, true) == false, "failed custom notice preserves Rune Exp fallback")
assert(route(true, false) == false, "disabled custom notices preserve Rune Exp fallback")
assert(route(false, false) == false, "disabled and failed routes preserve fallback")

local selectedSkill = "Woodwork"
local bar = {
    button_mode = false,
    getTrackSkill = function(self, skill) return skill == "Axe" end,
    setSkill = function(self, skill) selectedSkill = skill end,
}
local perk = { getType = function() return "Axe" end }
assert(routing.syncProgressBar(bar, perk) == true, "tracked skill is selected on the progress bar")
assert(selectedSkill == "Axe", "progress bar follows the skill that gained XP")
bar.getTrackSkill = function() return false end
assert(routing.syncProgressBar(bar, perk) == false, "untracked skill does not replace the current bar")
bar.getTrackSkill = function() return true end
bar.button_mode = true
assert(routing.syncProgressBar(bar, perk) == false, "hidden bar mode is left unchanged")
bar.button_mode = false
bar.setSkill = nil
assert(routing.syncProgressBar(bar, perk) == false, "missing API enables the original Rune Exp fallback")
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
