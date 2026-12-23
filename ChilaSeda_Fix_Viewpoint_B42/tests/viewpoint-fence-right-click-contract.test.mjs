import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/zzzzzzzzz_ChilaSeda_ViewpointGardenFencePriority.lua");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const lua = fs.readFileSync(luaPath, "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("right-click offers vanilla fence climbing before gardening and dismantle options", () => {
  assert.match(modInfo, /^id=ChilaSeda_Fix_Viewpoint_B42$/m);
  assert.match(modInfo, /^versionMin=42\.21$/m);
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(lua, /ContextMenu_Climb_over/);
  assert.match(lua, /onClimbOverFence/);
  assert.ok(fs.existsSync(gameJar));

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-fence-right-click-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixture = `local logs, callback = {}, nil
print = function(message) logs[#logs + 1] = tostring(message) end
local player = { id = 0 }
getSpecificPlayer = function(id) assert(id == 0); return player end
getText = function(key) assert(key == "ContextMenu_Climb_over"); return "Pasar por encima" end
local traversed = nil
ISWorldObjectContextMenu = {
  onClimbOverFence = function(worldobjects, fence, direction, playerNum)
    traversed = { worldobjects = worldobjects, fence = fence, direction = direction, playerNum = playerNum }
  end,
}
Events = {
  OnPreFillWorldObjectContextMenu = { Add = function(fn) callback = fn end },
  OnGameStart = { Add = function() end },
}
local fence = { hoppable = true, canClimb = true }
function fence:isHoppable() return self.hoppable end
function fence:canClimbOver(playerObj) assert(playerObj == player); return self.canClimb end
local other = { isHoppable = function() return false end }
`;
    const checks = `
assert(type(callback) == "function", "pre-fill vanilla context event was not registered")
local worldobjects = { fence }
local context = { options = {
  { name = "JARDINERIA", onSelect = nil },
  { name = "Desmontar", onSelect = nil },
} }
function context:addOptionOnTop(name, target, onSelect, param1, param2, param3)
  table.insert(self.options, 1, { name = name, target = target, onSelect = onSelect,
    param1 = param1, param2 = param2, param3 = param3 })
end
callback(0, context, worldobjects, false)
assert(context.options[1].name == "Pasar por encima", "traverse option is not first")
assert(context.options[2].name == "JARDINERIA" and context.options[3].name == "Desmontar",
  "existing vanilla/gardening options were removed or reordered")
assert(context.options[1].target == worldobjects and context.options[1].param1 == fence
  and context.options[1].param2 == nil and context.options[1].param3 == 0,
  "vanilla callback arguments are not preserved")
context.options[1].onSelect(context.options[1].target, context.options[1].param1,
  context.options[1].param2, context.options[1].param3)
assert(traversed and traversed.worldobjects == worldobjects and traversed.fence == fence
  and traversed.direction == nil and traversed.playerNum == 0,
  "the exact vanilla climb callback was not invoked")

local blockedContext = { options = {} }
function blockedContext:addOptionOnTop(name, target, onSelect, ...)
  self.options[1] = { name = name, onSelect = onSelect }
end
fence.canClimb = false
callback(0, blockedContext, { fence }, false)
assert(#blockedContext.options == 0, "blocked fence must not offer traversal")
fence.canClimb = true
local testContext = { options = {} }
function testContext:addOptionOnTop(name) self.options[1] = name end
callback(0, testContext, { fence }, true)
assert(#testContext.options == 0, "menu test pass must remain untouched")

local duplicateContext = { options = {
  { name = "Pasar por encima", onSelect = ISWorldObjectContextMenu.onClimbOverFence,
    param1 = fence },
} }
function duplicateContext:addOptionOnTop(name) self.options[#self.options + 1] = name end
callback(0, duplicateContext, { fence }, false)
assert(#duplicateContext.options == 1, "existing vanilla climb option must not be duplicated")

local unrelatedContext = { options = {} }
function unrelatedContext:addOptionOnTop(name, target, onSelect, param1, param2, param3)
  self.options[1] = { name = name, target = target, onSelect = onSelect,
    param1 = param1, param2 = param2, param3 = param3 }
end
callback(0, unrelatedContext, { {}, fence }, false)
assert(unrelatedContext.options[1] and unrelatedContext.options[1].name == "Pasar por encima",
  "nearby world objects without fence methods must be skipped without raising a Lua error")

callback(0, blockedContext, { other }, false)
assert(#logs <= 24, "fence traces must remain bounded")
assert(table.concat(logs, "\\n"):find("right-click=vanilla-climb callback=vanilla", 1, true),
  "vanilla traversal result marker was not emitted")
print("Viewpoint vanilla fence right-click fixture passed")
`;
    const fixturePath = path.join(tempDir, "FenceRightClickFixture.lua");
    fs.writeFileSync(fixturePath, `${fixture}\n${lua}\n${checks}`, "utf8");
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "ForageCalibrationKahluaContract", fixturePath,
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
