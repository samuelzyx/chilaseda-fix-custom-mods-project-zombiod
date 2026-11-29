import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzz_ChilaSeda_ViewpointCarryWeightTrace.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const viewpointRoot = process.env.PZ_VIEWPOINT_ROOT
  ?? "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42";
const zeroWeightRoot = process.env.PZ_ZERO_WEIGHT_ROOT
  ?? "J:/SteamLibrary/steamapps/workshop/content/108600/3776502124/mods/ZeroWeightKeysOnDemand/42";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("Viewpoint carry-weight diagnostics record load and key transitions safely", () => {
  assert.match(modInfo, /^modversion=0\.1\.0$/m);
  assert.match(modInfo, /^require=Viewpoint$/m);
  assert.match(modInfo, /^loadModAfter=Viewpoint$/m);
  assert.doesNotMatch(modInfo, /^javaJarFile=/m);
  assert.match(lua, /ChilaSedaViewpointCarryWeightTraceEnabled/);
  assert.match(lua, /MAX_TRACE_LINES = 512/);
  assert.match(lua, /\["zero-key-apply"\] = 16/);
  assert.match(lua, /\["zero-key-container-apply"\] = 8/);
  assert.match(lua, /\["heavy-load"\] = 128/);
  assert.match(lua, /\["inventory-weight"\] = 128/);
  assert.match(lua, /\["key-weight"\] = 16/);
  assert.match(lua, /NATIVE_UI_RESTACK_SAMPLE_INTERVAL = 60/);
  assert.match(lua, /MAX_PLAYER_UPDATES = 108000/);
  assert.match(lua, /moodleTypes\.HEAVY_LOAD/);
  assert.match(lua, /viewOn/);
  assert.match(lua, /trace\("view-mode"/);
  assert.match(lua, /trace\("native-inventory-read"/);
  assert.match(lua, /trace\(eventName/);
  assert.match(lua, /GetPlayerInventoryFingerprint/);
  assert.match(lua, /getKeys/);
  assert.match(lua, /getWeight/);
  assert.match(lua, /isCustomWeight/);
  assert.match(lua, /trace\("key-weight"/);
  assert.match(lua, /trace\("heavy-load"/);
  assert.match(lua, /trace\("zero-key-container-apply"/);

  const zeroWeightCore = fs.readFileSync(
    path.join(zeroWeightRoot, "media/lua/shared/ZWKOnDemand_Core.lua"),
    "utf8",
  );
  const zeroWeightClient = fs.readFileSync(
    path.join(zeroWeightRoot, "media/lua/client/ZWKOnDemand_Client.lua"),
    "utf8",
  );
  assert.match(zeroWeightCore, /function M\.ProcessDirectContainer\(/);
  assert.match(zeroWeightCore, /function M\.ProcessPlayer\(/);
  assert.match(zeroWeightCore, /function M\.ProcessPlayerAndGetFingerprint\(/);
  assert.match(zeroWeightCore, /setCustomWeight\(true\)[\s\S]*setActualWeight\(weight\)[\s\S]*setWeight\(weight\)/);
  assert.match(zeroWeightClient, /CLIENT_LIGHT_CHECK_INTERVAL/);
  assert.match(zeroWeightClient, /CLIENT_FORCE_SCAN_INTERVAL/);
  assert.match(zeroWeightClient, /ZWKOnDemand\.ProcessDirectContainer\(container\)/);

  const javap = path.join(jdkBin, "javap.exe");
  const gameCharacterApi = execFileSync(
    javap,
    ["-classpath", gameJar, "zombie.characters.IsoGameCharacter"],
    { encoding: "utf8" },
  );
  const moodlesApi = execFileSync(
    javap,
    ["-classpath", gameJar, "zombie.characters.Moodles.Moodles"],
    { encoding: "utf8" },
  );
  const moodleTypeApi = execFileSync(
    javap,
    ["-classpath", gameJar, "zombie.scripting.objects.MoodleType"],
    { encoding: "utf8" },
  );
  const containerApi = execFileSync(
    javap,
    ["-classpath", gameJar, "zombie.inventory.ItemContainer"],
    { encoding: "utf8" },
  );
  const inventoryContainerApi = execFileSync(
    javap,
    ["-classpath", gameJar, "zombie.inventory.types.InventoryContainer"],
    { encoding: "utf8" },
  );
  const itemApi = execFileSync(
    javap,
    ["-classpath", gameJar, "zombie.inventory.InventoryItem"],
    { encoding: "utf8" },
  );
  const keyRingApi = execFileSync(
    javap,
    ["-classpath", gameJar, "zombie.inventory.types.KeyRing"],
    { encoding: "utf8" },
  );
  const viewpointJar = process.env.PZ_VIEWPOINT_JAR
    ?? path.join(viewpointRoot, "media/java/client/Viewpoint.jar");
  const viewpointApi = execFileSync(
    javap,
    ["-classpath", viewpointJar, "viewpoint.core.View"],
    { encoding: "utf8" },
  );
  const fixedTickApi = execFileSync(
    javap,
    ["-classpath", viewpointJar, "viewpoint.game.FixedTick"],
    { encoding: "utf8" },
  );
  assert.match(gameCharacterApi, /getInventoryWeight\(\)/);
  assert.match(gameCharacterApi, /getMaxWeight\(\)/);
  assert.match(gameCharacterApi, /getMoodles\(\)/);
  assert.match(moodlesApi, /getMoodleLevel\(zombie\.scripting\.objects\.MoodleType\)/);
  assert.match(moodleTypeApi, /MoodleType HEAVY_LOAD/);
  assert.match(containerApi, /getItems\(\)/);
  assert.match(inventoryContainerApi, /getInventory\(\)/);
  assert.match(itemApi, /getFullType\(\)/);
  assert.match(itemApi, /getActualWeight\(\)/);
  assert.match(keyRingApi, /getKeys\(\)/);
  assert.match(itemApi, /getWeight\(\)/);
  assert.match(itemApi, /isCustomWeight\(\)/);
  assert.match(viewpointApi, /public static volatile boolean enabled/);
  assert.match(viewpointApi, /public static volatile boolean thirdPerson/);
  assert.match(fixedTickApi, /public static boolean running\(\)/);
  assert.match(fixedTickApi, /public static boolean updating\(\)/);
  assert.match(fixedTickApi, /public static float multiplier\(\)/);

  const invDataPath = path.join(viewpointRoot, "media/lua/client/Viewpoint_InvData.lua");
  const invGridPath = path.join(viewpointRoot, "media/lua/client/Viewpoint_InvGrid.lua");
  const invScreenPath = path.join(viewpointRoot, "media/lua/client/Viewpoint_InvScreen.lua");
  const invActionsPath = path.join(viewpointRoot, "media/lua/client/Viewpoint_InvActions.lua");
  const invDataSource = fs.readFileSync(invDataPath, "utf8");
  const invGridSource = fs.readFileSync(invGridPath, "utf8");
  const invScreenSource = fs.readFileSync(invScreenPath, "utf8");
  const invActionsSource = fs.readFileSync(invActionsPath, "utf8");
  assert.match(invDataSource, /if s\.main then return player:getInventoryWeight\(\), player:getMaxWeight\(\) end/);
  assert.match(invGridSource, /local load, capacity = D\.load\(s, view\.player\)/);
  assert.match(invScreenSource, /local RESTACK_MS = 1000/);
  assert.match(invScreenSource, /D\.restack\(self\.inventory\.sections, player, every\)/);
  assert.match(invDataSource, /s\.container:getContentsWeight\(\)/);
  assert.match(invActionsSource, /dest:hasRoomFor\(player, weight\)/);
  assert.doesNotMatch(
    `${invDataSource}\n${invGridSource}\n${invScreenSource}\n${invActionsSource}`,
    /setActualWeight\(|setWeight\(|setCustomWeight\(/,
    "Viewpoint inventory weight display/checks must not rewrite item weights",
  );

  const gameCharacterBytecode = execFileSync(
    javap,
    ["-classpath", gameJar, "-p", "-c", "zombie.characters.IsoGameCharacter"],
    { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
  );
  const getterStart = gameCharacterBytecode.indexOf("public float getInventoryWeight();");
  const getterEnd = gameCharacterBytecode.indexOf("\n  public ", getterStart + 10);
  assert.ok(getterStart >= 0 && getterEnd > getterStart, "installed getInventoryWeight bytecode found");
  const getterBytecode = gameCharacterBytecode.slice(getterStart, getterEnd);
  assert.match(getterBytecode, /getUnequippedWeight/);
  assert.match(getterBytecode, /getHotbarEquippedWeight/);
  assert.doesNotMatch(getterBytecode, /setActualWeight|setWeight|setCustomWeight/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-carry-weight-"));
  try {
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixture = String.raw`
local callback
local logs = {}
local foreignMethodCalls = 0
local heavyLevel = 0
local inventoryWeight = 15.8
local keyActualWeight, keyStoredWeight, keyCustomWeight = 0, 0.009, false
local carKeyActualWeight, carKeyStoredWeight, carKeyCustomWeight = 0, 0.012, false
local externalKeyActualWeight, externalKeyStoredWeight, externalKeyCustomWeight = 0.008, 0.008, false
local screenUp = true
local fixedRunning = true
local fixedUpdating = false
local fixedMultiplier = 1.0
Events = { OnPlayerUpdate = { Add = function(value) callback = value end } }
MoodleType = { HEAVY_LOAD = "HEAVY_LOAD" }
print = function(message) table.insert(logs, tostring(message)) end
local viewEnabled = true
Viewpoint = { Loot = { viewOn = function() return viewEnabled end } }
local viewJava = { enabled = true, thirdPerson = false }
local fixedTickJava = {
    running = function() return fixedRunning end,
    updating = function() return fixedUpdating end,
    multiplier = function() return fixedMultiplier end,
}
luajava = { bindClass = function(name)
    if name == "viewpoint.core.View" then return viewJava end
    if name == "viewpoint.game.FixedTick" then return fixedTickJava end
    error("unexpected Java class " .. tostring(name))
end }
local function list(values)
    return {
        size = function() return #values end,
        get = function(_, index) return values[index + 1] end,
    }
end
local function item(fullType, getActualWeight, getWeight, isCustomWeight)
    local result = {}
    function result:getFullType() return fullType end
    function result:getActualWeight() return getActualWeight() end
    function result:getWeight() return getWeight() end
    function result:isCustomWeight() return isCustomWeight() end
    return result
end
local key1 = item("Base.Key1", function() return keyActualWeight end,
    function() return keyStoredWeight end, function() return keyCustomWeight end)
local carKey = item("Base.CarKey", function() return carKeyActualWeight end,
    function() return carKeyStoredWeight end, function() return carKeyCustomWeight end)
local keyring = item("Base.KeyRing_Bass", function() return 0.05 end,
    function() return 0.05 end, function() return false end)
function keyring:getKeys() return list({ key1, carKey }) end
local mainInventory = { getItems = function() return list({ keyring }) end }
local externalKey = item("Base.Key1", function() return externalKeyActualWeight end,
    function() return externalKeyStoredWeight end, function() return externalKeyCustomWeight end)
local externalKeyring = item("Base.KeyRing_Bass", function() return 0.05 end,
    function() return 0.05 end, function() return false end)
function externalKeyring:getKeys() return list({ externalKey }) end
local externalContainer = {
    getItems = function() return list({ externalKeyring }) end,
    isInCharacterInventory = function() return false end,
}
local moodles = { getMoodleLevel = function(_, moodleType)
    assert(moodleType == MoodleType.HEAVY_LOAD)
    return heavyLevel
end }
local player = {}
function player:getMoodles() return moodles end
function player:getInventoryWeight() return inventoryWeight end
function player:getMaxWeight() return 16 end
function player:getInventory() return mainInventory end
ViewpointInvData = {
    load = function(section, target)
        assert(section.main and target == player)
        return inventoryWeight, 16
    end,
    restack = function(sections, target, every)
        assert(target == player and sections[1].main and every == true)
        return "restacked"
    end,
}
ViewpointInvScreen = { isUp = function() return screenUp end }
local zeroKeyProcessCalls = 0
ZWKOnDemand = {
    GetPlayerInventoryFingerprint = function(target)
        return target == player and "66:2:2:5381" or "npc-fingerprint"
    end,
    ProcessPlayer = function(target)
        assert(target == player)
        zeroKeyProcessCalls = zeroKeyProcessCalls + 1
        keyActualWeight, keyStoredWeight, keyCustomWeight = 0, 0, true
        carKeyActualWeight, carKeyStoredWeight, carKeyCustomWeight = 0, 0, true
        return 2
    end,
    ProcessPlayerAndGetFingerprint = function(target)
        assert(target == player)
        keyActualWeight, keyStoredWeight, keyCustomWeight = 0, 0, true
        carKeyActualWeight, carKeyStoredWeight, carKeyCustomWeight = 0, 0, true
        return 0, "66:2:2:5381"
    end,
    ProcessDirectContainer = function(container)
        assert(container == externalContainer)
        externalKeyActualWeight, externalKeyStoredWeight, externalKeyCustomWeight = 0, 0, true
        return 1
    end,
}
local npc = {}
function npc:getPlayerNum() foreignMethodCalls = foreignMethodCalls + 1; error("NPC method must not be called") end
local remote = {}
function remote:getMoodles() foreignMethodCalls = foreignMethodCalls + 1; error("remote player must be skipped") end
getSpecificPlayer = function(playerNum) assert(playerNum == 0); return player end
` + lua + String.raw`
assert(type(callback) == "function", "OnPlayerUpdate callback registered")
callback(npc)
callback(remote)
assert(foreignMethodCalls == 0, "non-local players skipped before player APIs")
callback(player)
local traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=baseline player=0 heavyLoad=0", 1, true), "baseline moodle logged")
assert(string.find(traceText,
    "Base.Key1=1/actual=0.000/weight=0.009/custom=0/1,Base.CarKey=1/actual=0.000/weight=0.012/custom=0/1",
    1, true), "actual, stored and custom key weights are distinguished")
assert(string.find(traceText, "viewEnabled=true thirdPerson=false fixedTick=true", 1, true),
    "Viewpoint mode and fixed-tick state captured")
assert(string.find(traceText, "zero-key-hooks result=wrapped", 1, true),
    "ZeroWeightKeys instrumentation installed after its module became available")

local section = { main = true }
local load, capacity = ViewpointInvData.load(section, player)
assert(load == inventoryWeight and capacity == 16, "native UI wrapper preserves its original results")
assert(ViewpointInvData.restack({ section }, player, true) == "restacked",
    "native UI restack wrapper preserves its original result")
for i = 1, 179 do ViewpointInvData.restack({ section }, player, true) end
for i = 1, 299 do ViewpointInvData.load(section, player) end
traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=native-inventory-read calls=1 ui=up inventory=15.800/16.000", 1, true),
    "first Viewpoint native inventory weight read logged")
assert(string.find(traceText, "event=native-inventory-read calls=300", 1, true),
    "repeated Viewpoint native inventory reads are counted")
assert(string.find(traceText, "event=native-inventory-restack calls=1 every=true sections=1", 1, true),
    "first native inventory restack is traced")
assert(string.find(traceText, "event=native-inventory-restack calls=180 every=true sections=1", 1, true),
    "restack sampling stays sparse instead of logging every second")
local restackTraceLines = 0
for _, line in ipairs(logs) do
    if string.find(line, "event=native-inventory-restack", 1, true) then
        restackTraceLines = restackTraceLines + 1
    end
end
assert(restackTraceLines == 4, "native restacks have a strict event line cap")

local fingerprint = ZWKOnDemand.GetPlayerInventoryFingerprint(player)
assert(fingerprint == "66:2:2:5381", "fingerprint hook preserves ZeroWeightKeys return value")
traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=zero-key-check method=GetPlayerInventoryFingerprint", 1, true),
    "periodic key fingerprint checks are traced")

keyActualWeight = 0.756
keyStoredWeight = 0.756
keyCustomWeight = true
carKeyActualWeight = 0.684
carKeyStoredWeight = 0.684
carKeyCustomWeight = true
for i = 1, 29 do callback(player) end
traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=key-weight", 1, true), "key-weight transition logged")
assert(string.find(traceText,
    "after=Base.Key1=1/actual=0.756/weight=0.756/custom=1/1,Base.CarKey=1/actual=0.684/weight=0.684/custom=1/1",
    1, true), "KeyRing.getKeys nested key weights aggregated")

ZWKOnDemand.ProcessPlayer(player)
assert(zeroKeyProcessCalls == 1, "ZeroWeightKeys processing remains callable")
traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=zero-key-apply method=ProcessPlayer", 1, true),
    "key changes caused by ZeroWeightKeys are traced around the call")
assert(string.find(traceText,
    "before=Base.Key1=1/actual=0.756/weight=0.756/custom=1/1,Base.CarKey=1/actual=0.684/weight=0.684/custom=1/1",
    1, true), "pre-apply nested key weights are recorded")
assert(string.find(traceText,
    "after=Base.Key1=1/actual=0.000/weight=0.000/custom=1/1,Base.CarKey=1/actual=0.000/weight=0.000/custom=1/1",
    1, true), "post-apply nested key weights are recorded")

assert(ZWKOnDemand.ProcessDirectContainer(externalContainer) == 1,
    "direct-container processing preserves its return value")
traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=zero-key-container-apply", 1, true)
    and string.find(traceText, "inPlayerInventory=false", 1, true),
    "non-player container changes are distinguished from carried inventory")
assert(string.find(traceText,
    "before=Base.Key1=1/actual=0.008/weight=0.008/custom=0/1",
    1, true), "direct-container key state is captured before the mod changes it")

viewEnabled = false
viewJava.enabled = false
viewJava.thirdPerson = false
fixedRunning = false
fixedUpdating = false
fixedMultiplier = 0
heavyLevel = 1
inventoryWeight = 16.4
callback(player)
traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=heavy-load player=0 level=0->1", 1, true), "overload onset logged")
assert(string.find(traceText, "inventory=16.400/16.000", 1, true), "weight at overload logged")
local heavyLine, weightLine
for _, line in ipairs(logs) do
    if string.find(line, "event=heavy-load", 1, true) then heavyLine = line end
    if string.find(line, "event=inventory-weight", 1, true) then weightLine = line end
end
assert(heavyLine and weightLine and string.find(heavyLine, "mode=isometric", 1, true)
    and string.find(weightLine, "mode=isometric", 1, true)
    and string.match(heavyLine, "updates=(%d+)") == string.match(weightLine, "updates=(%d+)"),
    "weight and moodle events correlate to the same mode/update")
assert(string.find(traceText, "event=view-mode", 1, true)
    and string.find(traceText, "after=isometric", 1, true), "mode transition is traced without luajava binding")
assert(string.find(traceText, "event=viewpoint-state", 1, true)
    and string.find(traceText, "viewEnabled=false thirdPerson=false fixedTick=false", 1, true),
    "Viewpoint failure/fallback state change is correlated with the moodle event")
heavyLevel = 0
inventoryWeight = 15.8
callback(player)
traceText = table.concat(logs, "\n")
assert(string.find(traceText, "event=heavy-load player=0 level=1->0", 1, true), "overload recovery logged")
for i = 1, 40 do
    heavyLevel = i % 2 == 0 and 0 or 1
    inventoryWeight = heavyLevel == 0 and 15.8 or 16.4
    callback(player)
end
local heavyLoadLines = 0
local inventoryWeightLines = 0
for _, line in ipairs(logs) do
    if string.find(line, "event=heavy-load", 1, true) then heavyLoadLines = heavyLoadLines + 1 end
    if string.find(line, "event=inventory-weight", 1, true) then inventoryWeightLines = inventoryWeightLines + 1 end
end
assert(heavyLoadLines <= 128, "heavy-load trace event cap respected")
assert(inventoryWeightLines <= 128, "inventory-weight trace event cap respected")
assert(#logs <= 512, "trace line bound respected")
print("Viewpoint carry-weight trace fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointCarryWeightTraceFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath, "--execute"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
