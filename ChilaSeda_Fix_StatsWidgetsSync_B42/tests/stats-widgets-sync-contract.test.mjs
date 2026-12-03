import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const patchPath = path.join(modRoot, "42/media/lua/client/zzzz_ChilaSeda_StatsWidgetsSync.lua");
const patch = fs.readFileSync(patchPath, "utf8");
const workshopRoot = process.env.PZ_WORKSHOP_ROOT
  ?? "J:/SteamLibrary/steamapps/workshop/content/108600";
const wkcsMain = fs.readFileSync(
  path.join(workshopRoot, "3674605106/mods/WKCS/common/media/lua/client/WKCS_Main.lua"),
  "utf8",
);
const briefingCard = fs.readFileSync(
  path.join(workshopRoot, "3808944882/mods/SurvivorBriefing/common/media/lua/client/SurvivorBriefing/Card.lua"),
  "utf8",
);
const briefingGames = fs.readFileSync(
  path.join(workshopRoot, "3808944882/mods/SurvivorBriefing/common/media/lua/client/SurvivorBriefing/LooksGames.lua"),
  "utf8",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("contract targets installed WKCS and Cyberpunk briefing code paths", () => {
  assert.match(wkcsMain, /function WKCSUI\.getTotalZombieKills\(player\)/);
  assert.match(wkcsMain, /return math\.max\(\s*tracked,\s*vanilla\s*\)/);
  assert.match(wkcsMain, /data\.totalZombieKills\s*=\s*\(tonumber\(data\.totalZombieKills\) or 0\) \+ 1/);
  assert.match(wkcsMain, /local kills\s*=\s*WKCSUI\.getTotalZombieKills\(\s*player\s*\)/);
  assert.match(briefingCard, /function Card:liveClock\(\)/);
  assert.match(briefingCard, /SB\.Data\.timeText, self\.exactTime/);
  assert.match(briefingGames, /SB\.Looks\.cyberpunk\s*=\s*\{/);
  assert.match(patch, /return tonumber\(player:getZombieKills\(\)\)/);
  assert.match(patch, /originalGetTotalZombieKills\(player\)/);
  assert.match(patch, /card\.sub = clock \..*card\.date/);
  assert.match(patch, /\[ChilaSeda_StatsWidgetsSync\]/);
});

test("runtime contract displays the character stat, refreshes the Cyberpunk clock, and falls back safely", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const harnessSource = path.join(modRoot, "tests/StatsWidgetsSyncKahluaContract.java");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "stats-widgets-sync-"));
  try {
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harnessSource]);
    const setup = [
      `local logs = {}`,
      `print = function(message) logs[#logs + 1] = message end`,
      `WKCSUI = { getTotalZombieKills = function() return 8944 end }`,
      `SurvivorBriefing = { Looks = { cyberpunk = { render = function(card) return card.sub end } } }`,
      `local originalCalls = 0`,
      `local fallbackWKCS = WKCSUI.getTotalZombieKills`,
      `WKCSUI.getTotalZombieKills = function(player) originalCalls = originalCalls + 1; return fallbackWKCS(player) end`,
      patch,
    ].join("\n");
    const successContract = [
      setup,
      `local player = { getZombieKills = function() return 8863 end }`,
      `assert(WKCSUI.getTotalZombieKills(player) == 8863, "widget must display the character's authoritative kill statistic")`,
      `assert(originalCalls == 0, "the stale WKCS getter must not override the character statistic")`,
      `local card = { clock = "11:39 PM", date = "SATURDAY, 13 NOVEMBER 1993", liveClock = function(self) self.clock = "11:40 PM"; return self.clock end }`,
      `assert(SurvivorBriefing.Looks.cyberpunk.render(card, 1, 1) == "11:40 PM  SATURDAY, 13 NOVEMBER 1993", "Cyberpunk subtitle must use the live card clock")`,
      `assert(string.find(table.concat(logs, "\\n"), "source=player-stat value=8863", 1, true), "trace must identify the authoritative kill source")`,
      `assert(string.find(table.concat(logs, "\\n"), "source=game-time value=11:40 PM", 1, true), "trace must identify the live clock source")`,
    ].join("\n");
    const fallbackContract = [
      setup,
      `local brokenPlayer = { getZombieKills = function() error("stat unavailable") end }`,
      `assert(WKCSUI.getTotalZombieKills(brokenPlayer) == 8944, "missing character API must use the original WKCS getter")`,
      `assert(originalCalls == 1, "fallback must delegate exactly once")`,
      `assert(string.find(table.concat(logs, "\\n"), "event=kill-counter-fallback", 1, true), "fallback must be traceable")`,
      `local card = { clock = "11:39 PM", date = "DATE" }`,
      `assert(SurvivorBriefing.Looks.cyberpunk.render(card, 1, 1) == nil, "original render result must pass through when the live card API is missing")`,
      `assert(string.find(table.concat(logs, "\\n"), "event=clock-fallback", 1, true), "clock fallback must be traceable")`,
    ].join("\n");

    for (const [name, lua] of [["success", successContract], ["fallback", fallbackContract]]) {
      const contractPath = path.join(tempDir, `${name}-contract.lua`);
      fs.writeFileSync(contractPath, lua, "utf8");
      execFileSync(
        path.join(jdkBin, "java.exe"),
        ["-classpath", `${gameJar};${tempDir}`, "StatsWidgetsSyncKahluaContract", contractPath],
        { cwd: path.dirname(gameJar), encoding: "utf8" },
      );
    }
    const patchSyntaxPath = path.join(tempDir, "patch.lua");
    fs.writeFileSync(patchSyntaxPath, patch, "utf8");
    execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "StatsWidgetsSyncKahluaContract", patchSyntaxPath, "--compile-only"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
