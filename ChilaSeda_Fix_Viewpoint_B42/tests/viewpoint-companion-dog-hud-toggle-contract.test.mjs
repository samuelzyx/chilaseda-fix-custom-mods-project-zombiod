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
  "42/media/lua/client/zzzzzzzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointCompanionDogHudToggle.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const jdkBin = resolveJdkBin(modRoot);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? path.join(process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid", "projectzomboid.jar");

test("Toggle UI overrides the animal radial only for a nearby Companion Dogs target", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-companion-dog-hud-"));
  const fixturePath = path.join(tempDir, "viewpoint-companion-dog-hud.lua");
  const fixture = `
local startCallbacks, pressedCallbacks, gameStartCallbacks = {}, {}, {}
local startCalls, pressedCalls, toggleCalls = 0, 0, 0
local currentAnimal, currentVehicle, drivingVehicle
local player = { isDead = function() return false end, getVehicle = function() return drivingVehicle end }
local function event(callbacks)
    return {
        Add = function(callback) callbacks[#callbacks + 1] = callback end,
        Remove = function(callback)
            for i = #callbacks, 1, -1 do
                if callbacks[i] == callback then table.remove(callbacks, i) end
            end
        end,
    }
end
Events = {
    OnGameStart = { Add = function(callback) gameStartCallbacks[#gameStartCallbacks + 1] = callback end },
    OnKeyStartPressed = event(startCallbacks),
    OnKeyPressed = event(pressedCallbacks),
}
KeybindId = { TOGGLE_UI = 1 }
local core = {
    isKey = function(self, bind, key) return bind == key end,
    isTutorial = function() return false end,
}
function getCore() return core end
function getSpecificPlayer(index) assert(index == 0); return player end
ISVehicleMenu = { getVehicleToInteractWith = function() return currentVehicle end }
AnimalContextMenu = { getAnimalToInteractWith = function() return currentAnimal end }
CompanionDogs = { isDog = function(animal) return animal.kind == "dog" end }
ISUIHandler = {
    onKeyStartPressed = function() startCalls = startCalls + 1 end,
    onKeyPressed = function(key)
        pressedCalls = pressedCalls + 1
        if key == KeybindId.TOGGLE_UI and not currentAnimal and not currentVehicle then toggleCalls = toggleCalls + 1 end
    end,
    toggleUI = function() toggleCalls = toggleCalls + 1 end,
}
gameStartCallbacks[#gameStartCallbacks + 1] = function()
    Events.OnKeyStartPressed.Add(ISUIHandler.onKeyStartPressed)
    Events.OnKeyPressed.Add(ISUIHandler.onKeyPressed)
end
${lua}
for _, callback in ipairs(gameStartCallbacks) do callback() end
local function pressToggle()
    for _, callback in ipairs(startCallbacks) do callback(KeybindId.TOGGLE_UI) end
    for _, callback in ipairs(pressedCallbacks) do callback(KeybindId.TOGGLE_UI) end
end
currentAnimal = { kind = "dog" }
pressToggle()
assert(startCalls == 0 and pressedCalls == 0 and toggleCalls == 1,
    "nearby Companion Dog should suppress radial input and toggle UI exactly once")
currentAnimal = { kind = "cat" }
pressToggle()
assert(startCalls == 1 and pressedCalls == 1 and toggleCalls == 1,
    "other animals must retain vanilla key handling")
currentAnimal = nil
pressToggle()
assert(startCalls == 2 and pressedCalls == 2 and toggleCalls == 2,
    "no nearby animal must retain vanilla Toggle UI")
currentAnimal = { kind = "dog" }
currentVehicle = {}
pressToggle()
assert(startCalls == 3 and pressedCalls == 3 and toggleCalls == 2,
    "vehicle interactions must retain vanilla key handling")
currentVehicle = nil
drivingVehicle = {}
pressToggle()
assert(startCalls == 3 and pressedCalls == 3 and toggleCalls == 3,
    "Toggle UI must work while driving and must suppress the dog radial")
assert(ISUIHandler.ChilaSedaCompanionDogHudToggleInstalled, "key handlers must be re-registered")
`;

  try {
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", gameJar,
      "-d", tempDir,
      path.join(modRoot, "tests/TraitHaloSemanticsKahluaContract.java"),
    ]);
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`,
      "TraitHaloSemanticsKahluaContract",
      fixturePath,
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /Trait Halo Kahlua contract passed/);
  } finally {
    const tempRoot = `${path.resolve(os.tmpdir())}${path.sep}`;
    assert.ok(path.resolve(tempDir).startsWith(tempRoot), "contract cleanup must remain under the OS temp directory");
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("the local Viewpoint patch keeps the Toggle UI override bounded and after Companion Dogs", () => {
  assert.match(modInfo, /^modversion=2.0.293$/m);
  assert.match(modInfo, /^loadModAfter=.+CompanionDogs/m);
  assert.match(lua, /local animalMenu = AnimalContextMenu[\s\S]*getAnimalToInteractWith/);
  assert.match(lua, /local vehicleMenu = ISVehicleMenu[\s\S]*getVehicleToInteractWith/);
  assert.match(lua, /MAX_TRACE_LINES = 16/);
  assert.match(lua, /ChilaSedaViewpointCompanionDogHudToggleTraceEnabled = true/);
});
