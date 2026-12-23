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
const projectionStart = lua.indexOf("local function safeMethodValue(");
const projectionEnd = lua.indexOf("\nlocal function perkIconFor(", projectionStart);
const drawStart = lua.indexOf("local function drawInlineLine(");
const drawEnd = lua.indexOf("\nlocal function isLocalPlayer(", drawStart);
const installStart = lua.indexOf("local function installCompanionDogHaloAnchor(");
const installEnd = lua.indexOf("\ninstallCompanionDogHaloAnchor()", installStart);
assert.ok(projectionStart >= 0 && projectionEnd > projectionStart, "dog projection helpers exist");
assert.ok(drawStart >= 0 && drawEnd > drawStart, "Halo line renderer exists");
assert.ok(installStart >= 0 && installEnd > installStart, "Companion Dogs notify hook exists");
const projectionLua = lua.slice(projectionStart, projectionEnd);
const drawLua = lua.slice(drawStart, drawEnd);
const installLua = lua.slice(installStart, installEnd);
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("the complete Halo notification module compiles with the B42.23 Kahlua compiler", () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-dog-halo-lua-compile-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`,
      "ForageCalibrationKahluaContract",
      luaPath,
      "--compile-only",
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Viewpoint Lua compiled/);
  } finally {
    assert.ok(path.resolve(tempDir).startsWith(`${path.resolve(os.tmpdir())}${path.sep}`),
      "temporary cleanup remains under the OS temp directory");
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("Companion Dogs Halo notes use dog world position projected by Viewpoint and preserve vanilla notify returns", () => {
  assert.match(lua, /worldAnchor\s*=\s*anchor/);
  assert.match(lua, /activeCompanionDogHaloAnchor/);
  assert.match(lua, /projectDogHaloAnchor\(entry\.worldAnchor\)/);
  assert.match(lua, /arrow, entry\.arrowColor, entry\.iconColor, anchorX/);
  assert.match(lua, /prepareNativeForagePins/);
  assert.match(lua, /projectNativeForagePin, x, y, z, 1\.05/);
  assert.match(lua, /worldAnchor=\" \.\. tostring\(entry\.worldAnchorId or \"none\"\)/);

  const fixture = String.raw`
local notices = {}
TAG = "[Halo] "
local player = { getPlayerNum = function() return 0 end }
local dog = {
  getX = function() return 11.25 end,
  getY = function() return 22.5 end,
  getZ = function() return 0 end,
  getAnimalID = function() return 77 end,
}
local cat = { getX = function() return 4 end, getY = function() return 5 end, getZ = function() return 0 end }
local bridgeCalls = {}
ChilaSedaViewpointFogJ = {
  active = function() return true end,
  prepareNativeForagePins = function(index) bridgeCalls.player = index; return true end,
  projectNativeForagePin = function(x, y, z, lift)
    bridgeCalls.coords = { x, y, z, lift }
    return true
  end,
  nativeForagePinScreenX = function() return 640 end,
  nativeForagePinScreenY = function() return 420 end,
}
function getSpecificPlayer(index) if index == 0 then return player end end
local dogProjectionTraceCount, MAX_DOG_PROJECTION_TRACE_LINES = 0, 8
local dogProjectionDiagnostics = {}
local function traceDogProjection(reason) dogProjectionDiagnostics[reason] = true end
` + projectionLua + String.raw`
local sx, sy = projectDogHaloAnchor(dog)
assert(sx == 640 and sy == 420, "dog coordinates project to Viewpoint screen coordinates")
assert(bridgeCalls.player == 0, "projection uses the local player's camera")
assert(bridgeCalls.coords[1] == 11.25 and bridgeCalls.coords[2] == 22.5
  and bridgeCalls.coords[3] == 0 and bridgeCalls.coords[4] == 1.05,
  "projection uses the dog's current world position and the above-dog lift")
ChilaSedaViewpointFogJ.projectNativeForagePin = function() return false end
local rejectedX, rejectedY, rejectedReason = projectDogHaloAnchor(dog)
assert(rejectedX == nil and rejectedY == nil and rejectedReason == "anchor-not-in-front",
  "projection failure is reported so the overlay can use its fallback")

local activeCompanionDogHaloAnchor
local owner = player
local originalCalls = 0
CompanionDogs = {
  isDog = function(animal) return animal == dog end,
  clientNotify = function(command, args, notifyOwner, extra)
    originalCalls = originalCalls + 1
    assert(activeCompanionDogHaloAnchor == dog, "dog identity is active while Companion Dogs creates Halo text")
    assert(command == "fed" and args.id == 77 and notifyOwner == owner and extra == "preserved",
      "the original Companion Dogs notification receives its full argument list")
    return "original-result", false, "extra-result"
  end,
}
function getAnimal(id) if id == 77 then return dog end end
` + installLua + String.raw`
assert(installCompanionDogHaloAnchor() == true, "the Companion Dogs notifier is wrapped")
local first, second, third = CompanionDogs.clientNotify("fed", { id = 77 }, owner, "preserved")
assert(first == "original-result" and second == false and third == "extra-result",
  "the notifier's multiple return values remain unchanged")
assert(originalCalls == 1 and activeCompanionDogHaloAnchor == nil,
  "the temporary dog anchor is restored after the notification")

local font = 1
UIFont = { Small = font }
function getTextManager()
  return {
    getFontHeight = function() return 20 end,
    MeasureStringX = function(_, _, text) return #text * 10 end,
  }
end
local drawnX = {}
local overlay = { width = 1280, drawText = function(_, _, x) drawnX[#drawnX + 1] = x end }
` + drawLua + String.raw`
drawInlineLine(overlay, "dog note", 10, font, { r = 1, g = 1, b = 1 }, {}, nil, nil, nil, 640)
assert(drawnX[1] == 601 and drawnX[2] == 600,
  "the note line is centered at the dog's projected screen x")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-dog-halo-projection-"));
  try {
    const harness = path.join(modRoot, "tests/TraitHaloSemanticsKahluaContract.java");
    const fixturePath = path.join(tempDir, "dog-halo-projection.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`,
      "TraitHaloSemanticsKahluaContract",
      fixturePath,
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Trait Halo Kahlua contract passed/);
  } finally {
    assert.ok(path.resolve(tempDir).startsWith(`${path.resolve(os.tmpdir())}${path.sep}`),
      "temporary cleanup remains under the OS temp directory");
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
