import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/zzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointMinimapVisibility.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");

test("startup restores an existing detached minimap and respects user preference", () => {
  assert.match(lua, /ISMiniMap\.IsAllowed/);
  assert.match(lua, /MiniMap\.StartVisible/);
  assert.match(lua, /user-preference-hidden/);
  assert.match(lua, /MAX_TRACE_LINES = 8/);
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*MinimapStyleOptions/m);

  const fixturePath = path.join(os.tmpdir(), `viewpoint-minimap-${process.pid}.lua`);
  const fixture = `
do
local onTick
Events = { OnTick = { Add = function(callback) onTick = callback end } }
local settings = { getBoolean = function(_, key) return key == "MiniMap.StartVisible" end }
WorldMapSettings = { getInstance = function() return settings end }
ISUIHandler = { allUIVisible = true }
local allowed = false
local addCount, positionCount = 0, 0
local minimap = {
  visible = false,
  isReallyVisible = function(self) return self.visible end,
  setPosition = function(self) positionCount = positionCount + 1 end,
  addToUIManager = function(self) self.visible = true; addCount = addCount + 1 end,
}
local playerData = { miniMap = nil }
function getPlayerData(playerNum) assert(playerNum == 0); return playerData end
ISMiniMap = {
  IsAllowed = function() return allowed end,
  InitPlayer = function(playerNum) assert(playerNum == 0); return minimap end,
}
${lua}
onTick()
assert(playerData.miniMap == nil, "sandbox-disabled minimap must wait")
allowed = true
onTick()
assert(playerData.miniMap == minimap, "missing minimap must be initialized after enabling sandbox option")
assert(minimap.visible and addCount == 1, "visible preference must register the minimap")
assert(positionCount == 0, "initialized minimap must keep its restored position")
onTick()
assert(addCount == 1, "minimap initialization must happen only once")
end
do
local onTick
Events = { OnTick = { Add = function(callback) onTick = callback end } }
local settings = { getBoolean = function(_, key) return key == "MiniMap.StartVisible" end }
WorldMapSettings = { getInstance = function() return settings end }
ISUIHandler = { allUIVisible = true }
local addCount, visibleCount, positionCount, initCount = 0, 0, 0, 0
local minimap = {
  visible = false,
  isReallyVisible = function(self) return self.visible end,
  addToUIManager = function(self) addCount = addCount + 1; self.visible = true end,
  setVisible = function(self, visible) visibleCount = visibleCount + 1; self.visible = visible end,
  setPosition = function() positionCount = positionCount + 1 end,
}
local playerData = { miniMap = minimap }
function getPlayerData(playerNum) assert(playerNum == 0); return playerData end
ISMiniMap = { IsAllowed = function() return true end, InitPlayer = function() initCount = initCount + 1 end }
${lua}
onTick()
assert(initCount == 0, "an existing detached minimap must not be recreated")
assert(minimap.visible and addCount == 1 and visibleCount == 1, "existing detached minimap must be reattached and shown")
assert(positionCount == 0, "restoration must preserve the user's saved minimap position")
onTick()
assert(addCount == 1, "restoration must happen only once")
end
do
local onTick
Events = { OnTick = { Add = function(callback) onTick = callback end } }
local settings = { getBoolean = function() return false end }
WorldMapSettings = { getInstance = function() return settings end }
ISUIHandler = { allUIVisible = true }
local minimap = { visible = false, addToUIManager = function(self) self.visible = true end,
  setVisible = function(self, visible) self.visible = visible end,
  isReallyVisible = function(self) return self.visible end }
local playerData = { miniMap = minimap }
function getPlayerData(playerNum) assert(playerNum == 0); return playerData end
local initCount = 0
ISMiniMap = { IsAllowed = function() return true end, InitPlayer = function() initCount = initCount + 1 end }
${lua}
onTick()
assert(initCount == 0 and not minimap.visible, "manual-close preference must keep the minimap hidden")
end
`;
  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? path.join(process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid", "projectzomboid.jar");
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const jdkBin = resolveJdkBin(modRoot);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-minimap-"));
  try {
    const harness = path.join(modRoot, "tests/TraitHaloSemanticsKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`, "TraitHaloSemanticsKahluaContract", fixturePath], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /Trait Halo Kahlua contract passed/);
  } finally {
    if (fs.existsSync(fixturePath)) fs.rmSync(fixturePath);
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
