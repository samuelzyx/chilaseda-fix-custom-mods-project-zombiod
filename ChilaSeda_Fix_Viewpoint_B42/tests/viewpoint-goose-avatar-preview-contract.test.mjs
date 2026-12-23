import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const previewPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzzzzzz_ChilaSeda_GooseAvatarPreview.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("Canada goose Animal Info portrait uses trailer pose and camera per window", () => {
  const preview = fs.readFileSync(previewPath, "utf8");
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  const loadOrder = modInfo.match(/^loadModAfter=(.+)$/m)?.[1]?.split(",") ?? [];
  assert.ok(loadOrder.includes("AnimalRemasterApproved"), "patch loads after RRAR definitions");
  assert.ok(loadOrder.indexOf("AnimalRemasterApproved") > loadOrder.indexOf("ChilaSeda_Translations_ES_B42"),
    "the preview patch loads after RRAR and local animal labels");
  assert.match(preview, /MAX_TRACE_LINES = 12/);
  assert.match(preview, /setState\("trailer"\)/);
  assert.match(preview, /setVariable\("TrailerAnimation", "idle1"\)/);
  assert.match(preview, /modelTrace\.capture, "animal-info-avatar", self\.animal/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);

  const fixture = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
local modelTraceCalls = {}
ChilaSedaViewpointGooseModelTrace = { capture = function(source, animal)
    modelTraceCalls[#modelTraceCalls + 1] = { source = source, animal = animal }
end }
require = function(name)
    assert(name == "ISUI/Animal/ISAnimalUI", "only the native animal info UI is required")
end
AnimalAvatarDefinition = {
    rrar_canadagoose_goose = {
        zoom = 15, xoffset = 0, yoffset = -0.1, avatarDir = "SE",
        trailerZoom = 12, trailerXoffset = 0.2, trailerYoffset = -0.3, trailerDir = "SW",
    },
}
local originalCalls = 0
ISAnimalUI = { updateAvatar = function(self)
    originalCalls = originalCalls + 1
    return "native-update", originalCalls
end }
local function avatar()
    return {
        setState = function(self, value) self.state = value end,
        setDirection = function(self, value) self.direction = value end,
        setVariable = function(self, key, value) self.variables = self.variables or {}; self.variables[key] = value end,
    }
end
local function window(animalType)
    return {
        animal = { getAnimalType = function() return animalType end },
        avatarPanel = avatar(),
        avatarDefinition = AnimalAvatarDefinition[animalType],
    }
end
`;
  const checks = String.raw`
local goose = window("rrar_canadagoose_goose")
local first, second = ISAnimalUI.updateAvatar(goose)
assert(first == "native-update" and second == 1, "native avatar refresh result is preserved")
assert(goose.avatarDefinition ~= AnimalAvatarDefinition.rrar_canadagoose_goose,
    "preview settings are copied onto the UI instance")
assert(goose.avatarDefinition.zoom == 12 and goose.avatarDefinition.xoffset == 0.2
    and goose.avatarDefinition.yoffset == -0.3 and goose.avatarDefinition.avatarDir == "SW",
    "Canada goose portrait uses its trailer camera values")
assert(goose.avatarPanel.state == "trailer" and goose.avatarPanel.direction == "SW"
    and goose.avatarPanel.variables.TrailerAnimation == "idle1",
    "Canada goose portrait requests RRAR's standing preview pose")
assert(AnimalAvatarDefinition.rrar_canadagoose_goose.zoom == 15
    and AnimalAvatarDefinition.rrar_canadagoose_goose.avatarDir == "SE",
    "shared avatar settings remain unchanged")

local chicken = window("amr_chicken_hen")
local chickenDefinition = chicken.avatarDefinition
local a, b = ISAnimalUI.updateAvatar(chicken)
assert(a == "native-update" and b == 2, "other animals keep the native update path")
assert(chicken.avatarDefinition == chickenDefinition and chicken.avatarPanel.state == nil,
    "other animal portraits are not modified")
assert(originalCalls == 2, "the native update runs once per window")
assert(logs[1]:find("event=install result=ready", 1, true), "install result is logged")
assert(logs[2]:find("event=apply result=ready", 1, true), "preview result is logged")
assert(#modelTraceCalls == 1 and modelTraceCalls[1].source == "animal-info-avatar"
    and modelTraceCalls[1].animal == goose.animal,
    "the actual Animal Info update reports the selected model")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-goose-avatar-preview-"));
  try {
    const contractPath = path.join(tempDir, "viewpoint-goose-avatar-preview.lua");
    fs.writeFileSync(contractPath, fixture + preview + checks, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", gameJar, "-d", tempDir,
      path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java"),
    ]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`,
      "LuaCompileContract", contractPath,
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
