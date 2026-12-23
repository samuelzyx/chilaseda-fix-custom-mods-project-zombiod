import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const workshopRoot = "J:/SteamLibrary/steamapps/workshop/content/108600/3816442251/mods/ViewpointLivingProps";
const workshopPath = path.join(workshopRoot, "42/media/lua/client/ViewpointLivingPropsDoorCurtains.lua");
const overridePath = path.join(modRoot, "42/media/lua/client/ViewpointLivingPropsDoorCurtains.lua");
const guardPath = path.join(modRoot, "42/media/lua/client/zzzzzzzzzzz_ChilaSeda_ViewpointLivingPropsDoorCurtainsGuard.lua");
const workshopSource = fs.readFileSync(workshopPath, "utf8");
const override = fs.readFileSync(overridePath, "utf8");
const guard = fs.readFileSync(guardPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);
const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");

test("door curtain host scans use stable snapshots and replace only the Workshop tick", () => {
  assert.match(workshopSource, /local objs = sq:getObjects\(\)/);
  assert.match(workshopSource, /local ob = objs:get\(i\)/);
  assert.match(override, /ArrayList\.new\(objects\)/);
  assert.match(override, /copyObjects\(sq:getObjects\(\)\)/);
  assert.match(override, /copyObjects\(s:getSpecialObjects\(\)\)/);
  assert.match(override, /if ob == nil then return false end/);
  assert.match(override, /if ob ~= nil and ob ~= door and not isDoorLike\(ob\)/);
  assert.match(override, /if type\(ViewpointLivingPropsIsActive\) ~= "function" then return end/);
  assert.match(guard, /LuaEventManager\.OnTickCallbacks/);
  assert.match(guard, /origin:modId\(\)/);
  assert.match(guard, /origin:filename\(\)/);
  assert.match(guard, /TRACE_INSTALL = true/);
  assert.match(guard, /if type\(ViewpointLivingPropsIsActive\) ~= "function" then return end/);
  assert.match(guard, /event=install result=/);
  assert.match(modInfo, /^loadModAfter=.*ViewpointLivingProps/m);
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);

  const eventApi = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", gameJar, "-p", "zombie.Lua.LuaEventManager"], { encoding: "utf8" });
  assert.match(eventApi, /public static final java\.util\.ArrayList<se\.krka\.kahlua\.vm\.LuaClosure> OnTickCallbacks/);
  const closureApi = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", gameJar, "-p", "se.krka.kahlua.vm.LuaClosure"], { encoding: "utf8" });
  assert.match(closureApi, /public final se\.krka\.kahlua\.vm\.Prototype prototype/);
  const prototypeApi = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", gameJar, "-p", "se.krka.kahlua.vm.Prototype"], { encoding: "utf8" });
  assert.match(prototypeApi, /public se\.krka\.kahlua\.vm\.ChunkOrigin origin/);
  const originApi = execFileSync(path.join(jdkBin, "javap.exe"), ["-classpath", gameJar, "-p", "se.krka.kahlua.vm.ChunkOrigin"], { encoding: "utf8" });
  assert.match(originApi, /public java\.lang\.String modId\(\)/);
  assert.match(originApi, /public java\.lang\.String filename\(\)/);

  const fixture = String.raw`
local function list(values)
    local result = { values = values }
    function result:size() return #self.values end
    function result:get(index) return self.values[index + 1] end
    function result:remove(value)
        for i = #self.values, 1, -1 do
            if self.values[i] == value then table.remove(self.values, i); return true end
        end
        return false
    end
    return result
end
ArrayList = { new = function(values)
    local copy = {}
    if values then for i = 0, values:size() - 1 do copy[#copy + 1] = values:get(i) end end
    return list(copy)
end }
local boot
local function callback(modId)
    local origin = { modId = function() return modId end,
        filename = function() return "ViewpointLivingPropsDoorCurtains.lua" end }
    return { prototype = { origin = origin } }
end
local workshopCallback, localCallback, otherCallback = callback("ViewpointLivingProps"), callback("ChilaSeda_Fix_Viewpoint_B42"), callback("OtherMod")
LuaEventManager = { OnTickCallbacks = list({ workshopCallback, localCallback, otherCallback }) }
Events = { OnTick = { Add = function() end }, OnGameBoot = { Add = function(f) boot = f end } }
ViewpointLivingPropsPerf = { tag = function() end, fn = function(_, f) return f end,
    pcall = function(_, f, ...) return pcall(f, ...) end, count = function() end, gauge = function() end }
ViewpointLivingPropsIsActive = function() return true end
`;
  const checks = String.raw`
local live = list({ "wall", "frame" })
local snapshot = ChilaSedaLivingPropsDoorCurtains.copyObjects(live)
live.values = {}
assert(snapshot:size() == 2 and snapshot:get(0) == "wall" and snapshot:get(1) == "frame")
assert(type(boot) == "function")
boot()
local callbacks = LuaEventManager.OnTickCallbacks
assert(callbacks:size() == 2)
assert(callbacks:get(0) == localCallback and callbacks:get(1) == otherCallback)
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "living-props-curtains-"));
  try {
    const luaPath = path.join(tempDir, "living-props-curtains-contract.lua");
    fs.writeFileSync(luaPath, `${fixture}\n${override}\n${guard}\n${checks}`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", luaPath, "--execute"], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
