import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzz_ChilaSeda_TrapBaitMenuFilter.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const viewpointInteract = fs.readFileSync(
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/lua/client/Viewpoint_Interact.lua",
  "utf8",
);

test("trap bait filter keeps unsupported baits visible but disabled", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const lua = fs.readFileSync(luaPath, "utf8");
  assert.match(viewpointInteract, /enabled = not o\.notAvailable and not o\.isDisabled/,
    "Viewpoint must preserve the vanilla unavailable state as a disabled action");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trap-bait-filter-"));
  try {
    const harness = [
      "local callback, logs = nil, {}",
      "local originalType, fakeBait = type, nil",
      "type = function(value) if value == fakeBait then return 'userdata' end return originalType(value) end",
      "print = function(message) logs[#logs + 1] = tostring(message) end",
      "Events = { OnFillWorldObjectContextMenu = { Add = function(fn) callback = fn end } }",
      lua,
      "logs = {}",
      "local bad = { param1 = function() end, param2 = true, onSelect = function() end }",
      "local context = { options = { bad }, numOptions = 1 }",
      "callback(0, context, nil, false)",
      "assert(#context.options == 1, 'invalid callback argument must not remove the bait option')",
      "assert(context.numOptions == 1, 'invalid callback argument must not change menu count')",
      "assert(#logs == 1 and string.find(logs[1], 'paramType=function', 1, true), 'invalid callback is logged once')",
      "local tableParam = { param1 = {}, param2 = true, onSelect = function() end }",
      "context.options = { tableParam }; context.numOptions = 1",
      "callback(0, context, nil, false)",
      "assert(#context.options == 1 and context.numOptions == 1, 'non-item table must be ignored')",
      "assert(#logs == 1, 'invalid-parameter trace stays bounded')",
      "fakeBait = { getFullType = function() return 'Base.Fat' end }",
      "local baitAction = { param1 = fakeBait, param2 = true, onSelect = function() end }",
      "local baitSubmenu = { options = { baitAction }, numOptions = 1 }",
      "local baitRoot = { name = 'Add Bait', subOption = 1 }",
      "local baitContext = { options = { baitRoot }, numOptions = 2, getSubMenu = function() return baitSubmenu end }",
      "callback(0, baitContext, nil, false)",
      "assert(#baitSubmenu.options == 1 and baitSubmenu.numOptions == 1, 'unsupported bait remains in the submenu')",
      "assert(baitAction.notAvailable == true, 'unsupported bait remains disabled for vanilla and Viewpoint')",
      "assert(baitAction.onSelect ~= nil, 'the vanilla bait callback is preserved')",
      "assert(#baitContext.options == 1, 'the Add Bait parent remains visible when its bait is disabled')",
      "assert(#logs == 2 and string.find(logs[2], 'result=disabled', 1, true), 'disabled bait is traced')",
    ].join("\n");
    const harnessPath = path.join(tempDir, "trap-bait-filter-contract.lua");
    fs.writeFileSync(harnessPath, harness, "utf8");
    const javaHarness = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, javaHarness]);
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", harnessPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
