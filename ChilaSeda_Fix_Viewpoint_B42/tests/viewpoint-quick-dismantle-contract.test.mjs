import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_ViewpointQuickDismantle_B42.lua");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("Viewpoint keeps the vanilla disassembly handler available for its target actions", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  assert.match(lua, /state\.skip\[handler\] = nil/);
  assert.match(lua, /local MAX_TRACE_LINES = 8/);
  assert.match(lua, /result=enabled previouslySkipped=/);

  const prelude = String.raw`
local logs, otherHandlerCalls, dismantleCalls = {}, 0, 0
print = function(value) logs[#logs + 1] = tostring(value) end
require = function() return true end
local function disassemble(player, part)
    dismantleCalls = dismantleCalls + 1
    assert(player == testPlayer and part == testPart, "vanilla args must be preserved")
end
local function otherHandler() otherHandlerCalls = otherHandlerCalls + 1 end
ISDisassembleMenu = { disassemble = disassemble }
ISContextMenu = { globalPlayerContext = -1 }
getText = function(key)
    assert(key == "ContextMenu_Disassemble")
    return "Desmontar"
end
ISMoveableSpriteProps = { fromObject = function(object)
    if object.moveable then return {} end
    return nil
end }
testPlayer = { getPlayerNum = function() return 1 end }
testPart = { moveable = true }
local installedArranger
local registry = { arrangers = {} }
ViewpointUI = { Interaction = { Registry = registry }, Bridge = { KIND = { OBJECT = 1, THING = 2 } } }
ViewpointInteract = {
    state = function()
        return { skip = { [disassemble] = true, [otherHandler] = true } }
    end,
    actions = {
        [4] = { enabled = true, fn = disassemble, args = { testPlayer, testPart }, n = 2, menu = true },
        [5] = { enabled = true, fn = disassemble, args = { testPlayer, testPart }, n = 2, menu = true },
    },
}
`;
  const checks = String.raw`
local state = ViewpointInteract.state()
assert(state.skip[disassemble] == nil, "the vanilla disassembly handler must be harvestable")
assert(state.skip[otherHandler] == true, "unrelated Viewpoint exclusions stay intact")
assert(#registry.arrangers == 1, "the target arranger is registered")
local targetAction = {
    id = "viewpoint.context:4", provider = "viewpoint.context", enabled = true,
    label = "Desmontar: Troncos", primary = false,
}
local secondAction = {
    id = "viewpoint.context:5", provider = "viewpoint.context", enabled = true,
    label = "Desmontar: Segunda pila", primary = false,
}
registry.arrangers[1]({ kind = ViewpointUI.Bridge.KIND.OBJECT, object = testPart },
    { actions = { targetAction, secondAction } })
assert(type(targetAction.run) == "function" and type(secondAction.run) == "function",
    "every harvested vanilla dismantle option gets a runner")
assert(targetAction.primary == true, "vanilla disassembly becomes primary when no action already owns it")
assert(secondAction.primary == false, "only the first vanilla dismantle option becomes primary")
targetAction.run(testPlayer)
secondAction.run(testPlayer)
assert(dismantleCalls == 2, "each captured vanilla disassembly handler runs")
assert(ISContextMenu.globalPlayerContext == 1, "the vanilla handler receives its local player context")

local logsForFilter = 0
for _, line in ipairs(logs) do
    if string.find(line, "event=disassemble-filter result=enabled", 1, true) then logsForFilter = logsForFilter + 1 end
end
assert(logsForFilter == 1, "the filter change has an execution trace")
`;

  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-quick-dismantle-"));
  try {
    const harness = path.join(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    const fixturePath = path.join(tempDir, "viewpoint-quick-dismantle.lua");
    fs.writeFileSync(fixturePath, `${prelude}\n${lua}\n${checks}`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(result, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
