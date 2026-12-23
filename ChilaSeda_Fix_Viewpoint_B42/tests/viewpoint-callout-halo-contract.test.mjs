import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_ViewpointHaloNotifications.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("Shout key, shout emote and D-pad callouts enter Halo Notes once", () => {
  const start = lua.indexOf("local calloutTraceCount = 0");
  const end = lua.indexOf("\ninstallHaloTextHelperHook()", start);
  assert.ok(start >= 0 && end > start, "callout hooks must be present in the notification module");
  const hooks = lua.slice(start, end).replace(/\ninstallCalloutHaloHooks\(\)[\s\S]*$/, "");
  assert.match(lua, /source=IsoGameCharacter\.Callout/);
  assert.match(lua, /"Shout-key"/);
  assert.match(lua, /"Shout-emote"/);
  assert.match(lua, /"DPad-Shout"/);

  const fixture = String.raw`
local player = { line = "" }
TAG = "[Halo] "
function player:getPlayerNum() return 0 end
function player:getSayLine() return self.line end
function getSpecificPlayer(index) if index == 0 then return player end end
function isLocalPlayer(value) return value == player end
DISPLAY_MS = 6000
local notices = {}
ChilaSeda_ViewpointHaloNotifications = {
  showProtected = function(line, color, icon, duration, source)
    notices[#notices + 1] = { line=line, source=source, duration=duration }
    return true
  end,
}
Events = { OnGameStart = { Add = function() end }, OnTick = { Add = function() end, Remove = function() end } }
ISEmoteRadialMenu = {
  onKeyReleased = function() player.line = "pssst!" end,
  emote = function(_, emote) if emote == "shout" then player.line = "Hey!" end end,
}
ISDPadWheels = { onShout = function(value) value.line = "Here!" end }
` + hooks + String.raw`
assert(installCalloutHaloHooks() == true)
ISEmoteRadialMenu.onKeyReleased(1)
assert(#notices == 1 and notices[1].line == "pssst!", "short shout must be captured")
ISEmoteRadialMenu.onKeyReleased(1)
assert(#notices == 1, "unchanged stale say line must not duplicate")
ISEmoteRadialMenu.emote({ character = player }, "shout")
assert(#notices == 2 and notices[2].line == "Hey!", "radial shout must be captured")
ISDPadWheels.onShout(player)
assert(#notices == 3 and notices[3].line == "Here!", "D-pad shout must be captured")
assert(notices[1].source == "Player.Callout", "callout note must identify its source")
installCalloutHaloHooks()
assert(ISEmoteRadialMenu.chilaSedaCalloutKeyHooked == true, "reinstall must not wrap twice")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-callout-halo-"));
  try {
    const harness = path.join(modRoot, "tests/TraitHaloSemanticsKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "callout.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "TraitHaloSemanticsKahluaContract", fixturePath,
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(result, /Trait Halo Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
