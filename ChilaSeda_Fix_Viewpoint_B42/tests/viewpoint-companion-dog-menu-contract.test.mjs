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
  "42/media/lua/client/zzzzzzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointCompanionDogs.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const jdkBin = resolveJdkBin(modRoot);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? path.join(process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid", "projectzomboid.jar");

test("Viewpoint dispatches the native Companion Dogs event for target dogs only and preserves build returns", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-companion-dog-menu-"));
  const fixturePath = path.join(tempDir, "viewpoint-companion-dog-menu.lua");
  const fixture = `
local fired = 0
local receivedDogs
local receivedContext
local dog = { kind = "dog" }
local cat = { kind = "cat" }
local context = { options = {} }
local gameStart
Events = {
    OnGameStart = { Add = function(callback) gameStart = callback end },
}
ViewpointInteract = {
    build = function(playerNum, worldobjects, square)
        return true, context, "preserved-extra-return"
    end,
}
CompanionDogs = {
    isDog = function(animal) return animal.kind == "dog" end,
}
function triggerEvent(name, playerNum, menu, animals, test)
    assert(name == "OnClickedAnimalForContext")
    assert(playerNum == 0 and menu == context and test == false)
    fired = fired + 1
    receivedDogs = animals
    receivedContext = menu
    menu.options[#menu.options + 1] = "Companion Dogs"
end
${lua}
local ok, menu, extra = ViewpointInteract.build(0, { dog, dog, cat }, {})
assert(ok and menu == context and extra == "preserved-extra-return", "build results must remain intact")
assert(fired == 1 and receivedContext == context, "the native animal context event must run once")
assert(#receivedDogs == 1 and receivedDogs[1] == dog, "only unique Companion Dogs targets are dispatched")
assert(context.options[1] == "Companion Dogs", "the event handler must be able to add dog options")
ViewpointInteract.build(0, { cat }, {})
assert(fired == 1, "non-dog targets must not dispatch Companion Dogs menu events")
assert(type(gameStart) == "function", "late install retry must be registered")
gameStart()
assert(ViewpointInteract.ChilaSedaCompanionDogMenuInstalled, "retry must leave the wrapper installed once")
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

test("the local patch loads after Viewpoint and Companion Dogs with a bounded opt-in trace", () => {
  assert.match(modInfo, /^modversion=2\.0\.291$/m);
  const loadAfter = modInfo.match(/^loadModAfter=(.+)$/m)?.[1] ?? "";
  assert.match(loadAfter, /(?:^|,)Viewpoint(?:,|$)/);
  assert.match(loadAfter, /(?:^|,)CompanionDogs(?:,|$)/);
  assert.match(lua, /OnClickedAnimalForContext/);
  assert.match(lua, /MAX_TRACE_LINES = 16/);
  assert.match(lua, /ChilaSedaViewpointCompanionDogsTraceEnabled = true/);
});
