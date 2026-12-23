import { resolveJdkBin, resolveModArtifact } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  assertInjectedBooleanCallbackDelegatesPublicly,
  assertInjectedCallbackInvokesOnlyPublicBridge,
} from "./patch-injected-public-bridge-contract.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const modInfoPath = path.join(modRoot, "42/mod.info");
const modInfo = fs.readFileSync(modInfoPath, "utf8");
const javaPath = path.join(
  modRoot,
  "Source/chilaseda/viewpointhalo/BatteryCharger3DModel.java",
);
const javaSource = fs.readFileSync(javaPath, "utf8");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzz_ChilaSeda_ViewpointBatteryCharger.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const packRoot = path.join(
  modRoot,
  "42/media/viewpoint/resourcepacks/chilaseda-battery-charger",
);
const propertiesPath = path.join(packRoot, "pack.properties");
const properties = fs.readFileSync(propertiesPath, "utf8");
const manifestPath = path.join(packRoot, "models/manifest.txt");
const manifest = fs.readFileSync(manifestPath, "utf8");
const modelRoot = path.join(packRoot, "models/battery_charger");
const vanillaTextureRoot = path.join(modelRoot, "vanilla");
const chargerModelPath = path.join(modelRoot, "charger_empty/model.obj");
const connectedModelPath = path.join(modelRoot, "charger_connected/model.obj");
const chargerMtlPath = path.join(modelRoot, "charger_empty/model.mtl");
const connectedMtlPath = path.join(modelRoot, "charger_connected/model.mtl");
const javaJarRelativePath = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
assert.ok(javaJarRelativePath, "mod.info must select the active Java archive");
const javaJarPath = resolveModArtifact(modRoot, path.join("42", javaJarRelativePath));
const viewpointJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/java/client/Viewpoint.jar";
const zombieBuddyJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const vanillaAssetRoot = path.join(path.dirname(gameJar), "media");
const jdkBin = resolveJdkBin(modRoot);
const vanillaContextMenuPath = path.join(
  path.dirname(gameJar),
  "media/lua/client/ISUI/ISWorldObjectContextMenu.lua",
);
const vanillaContextMenu = fs.readFileSync(vanillaContextMenuPath, "utf8");
const viewpointRoot =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint";
const viewpointInteract = fs.readFileSync(
  path.join(viewpointRoot, "42/media/lua/client/Viewpoint_Interact.lua"),
  "utf8",
);
const viewpointForage = fs.readFileSync(
  path.join(viewpointRoot, "42/media/lua/client/Viewpoint_Forage.lua"),
  "utf8",
);
const viewpointGround = fs.readFileSync(
  path.join(viewpointRoot, "42/media/lua/client/Viewpoint_Ground.lua"),
  "utf8",
);
const viewpointFurniture = fs.readFileSync(
  path.join(viewpointRoot, "42/media/lua/client/Viewpoint_Furniture.lua"),
  "utf8",
);
const vanillaChargerHandlerStart = vanillaContextMenu.indexOf(
  "local function onCarBatteryCharger_Activate",
);
const vanillaChargerHandlerEnd = vanillaContextMenu.indexOf(
  "ISWorldObjectContextMenu.onGetCompost =",
  vanillaChargerHandlerStart,
);
assert.ok(vanillaChargerHandlerStart >= 0 && vanillaChargerHandlerEnd > vanillaChargerHandlerStart,
  "could not locate the installed vanilla charger menu callbacks");
const vanillaChargerMenu = vanillaContextMenu.slice(vanillaChargerHandlerStart, vanillaChargerHandlerEnd);

function compileAndRunKahlua() {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid archive not found: ${gameJar}`);
  const fixture = String.raw`
local bootHandlers, startHandlers = {}, {}
local traceOutput = {}
print = function(message) table.insert(traceOutput, tostring(message)) end
Events = {
    OnGameBoot = { Add = function(callback) table.insert(bootHandlers, callback) end },
    OnGameStart = { Add = function(callback) table.insert(startHandlers, callback) end },
}

local charger, square, cell
local function javaList(values)
    local list = { values = values }
    function list:size() return #self.values end
    function list:get(index) return self.values[index + 1] end
    return list
end

charger = { kind = "IsoCarBatteryCharger" }
function charger:getSquare() return square end
function charger:getTexture() return nil end
function charger:getBattery() return self.battery end
function charger:isActivated() return self.activated == true end
square = {
    kind = "IsoGridSquare", getX = function() return 10 end, getY = function() return 10 end,
    getZ = function() return 0 end, getCell = function() return cell end,
    haveElectricity = function() return charger.hasElectricity == true end,
    hasGridPower = function() return charger.hasGridPower == true end,
    getRoom = function() return charger.hasRoom == true end,
    getObjects = function() return javaList({ charger }) end,
}
local emptySquare = { getObjects = function() return javaList({}) end }
cell = { getGridSquare = function(_, x, y, z)
    if x == 10 and y == 10 and z == 0 then return square end
    return emptySquare
end }
local floor = { kind = "IsoObject" }
function floor:getSquare() return square end
local adjacentFloor = { kind = "IsoObject" }
function adjacentFloor:getSquare()
    return { getX = function() return 11 end, getY = function() return 10 end,
        getZ = function() return 0 end, getCell = function() return cell end,
        getObjects = function() return javaList({ adjacentFloor }) end }
end
local generator = { kind = "IsoObject" }
function generator:getSquare() return square end
local other = { kind = "IsoObject" }
function other:getSquare() return { getObjects = function() return javaList({ other }) end } end

local batteryItems, queuedActions = {}, {}
local function makeList(values)
    local list = javaList(values)
    function list:isEmpty() return #values == 0 end
    return list
end
local inventory = {}
function inventory:getAllTypeEvalRecurse(fullType, predicate, existing)
    local list = existing or makeList({})
    for _, battery in ipairs(batteryItems) do
        if battery.fullType == fullType and predicate(battery) then table.insert(list.values, battery) end
    end
    return list
end
function inventory:getAllTagEvalRecurse() end
local player = { getPlayerNum = function() return 0 end, getInventory = function() return inventory end }
local function actionClass(name)
    return { new = function(_, ...) return { name = name, args = { ... } } end }
end
ISActivateCarBatteryChargerAction = actionClass("activate")
ISConnectCarBatteryToChargerAction = actionClass("connect")
ISRemoveCarBatteryFromChargerAction = actionClass("remove")
ISTakeCarBatteryChargerAction = actionClass("take")
ISTimedActionQueue = { add = function(action) table.insert(queuedActions, action) end }
ISWorldObjectContextMenu = {
    fetchVars = {},
    transferIfNeeded = function(_, item) ISWorldObjectContextMenu.transferred = item end,
    addToolTip = function() return { setVisible = function() end } end,
}
ItemTag = { CAR_BATTERY = "CAR_BATTERY" }
ISContextMenu = {
    onGetUpAndThen = function(_, callback, ...)
        return callback(...)
    end,
}
luautils = { walkAdj = function() return true end }
getText = function(key) return key end
local function predicateNotFull(item) return item:getCurrentUsesFloat() < 1 end
local function predicateNotFullModItem(item) return item:getCurrentUsesFloat() < 1 end

${vanillaChargerMenu}

instanceof = function(object, className)
    return object ~= nil and object.kind == className
end

ViewpointInteract = { actions = {} }
ViewpointInteract.state = function(object)
    return { object = object, everything = false, skip = {}, first = {}, rank = {}, own = {} }
end
ViewpointInteract.harvest = function(player, object)
    ViewpointInteract.lastObject = object
    ViewpointInteract.lastState = ViewpointInteract.state(object, { object }, player)
    if object.kind == "IsoCarBatteryCharger" then return { labels = {} } end
    ViewpointInteract.actions = { { name = "Recoger objeto" } }
    return { labels = { "Recoger objeto" } }
end
ViewpointInteract.collect = function(menu, depth, prefix, out, state)
    for index = 1, menu.numOptions - 1 do
        local option = menu.options[index]
        if option.subOption then
            local submenu = menu:getSubMenu(option.subOption)
            if submenu and not submenu:isEmpty() then
                ViewpointInteract.collect(submenu, depth + 1, prefix, out, state)
            end
        elseif option.onSelect then
            local args = { option.target, option.param1, option.param2, option.param3, option.param4,
                option.param5, option.param6, option.param7, option.param8, option.param9, option.param10,
                n = 11 }
            if not state.skip[option.onSelect] then
                table.insert(out, { name = option.name, fn = option.onSelect, args = args,
                    n = args.n, enabled = not option.notAvailable and not option.isDisabled, menu = true })
            end
        end
    end
end
ViewpointInteract.label = function(action) return action.name end
ViewpointInteract.finish = function(actions, title, seen)
    ViewpointInteract.actions = actions
    local labels, enabled = {}, {}
    for index, action in ipairs(actions) do
        labels[index] = action.name
        enabled[index] = action.enabled
    end
    return { labels = labels, enabled = enabled, title = title, seen = seen }
end
ViewpointInteract.harvestVehicle = function()
    local available = { name = "Start engine", fn = function() return "started" end, enabled = true }
    local unavailable = { name = "Need hose", fn = nil, enabled = false }
    ViewpointInteract.actions = { available, unavailable }
    return { labels = { available.name, unavailable.name }, enabled = { true, false },
        title = "Vanilla vehicle", seen = 2 }
end
ViewpointInteractIcons = { thing = function() return nil end }
ViewpointInteract.run = function(playerObj, index)
    local action = ViewpointInteract.actions[index]
    if action then return action.fn(unpack(action.args, 1, action.n)) end
end
`;
  const suffix = String.raw`
assert(#bootHandlers == 1 and #startHandlers == 1)
bootHandlers[1]()
startHandlers[1]()

local filtered = ViewpointInteract.finish({
    { name = "Available action", enabled = true },
    { name = "Missing resources", enabled = false },
    { name = "Vanilla disabled", enabled = false },
    { name = "Missing availability state" },
}, "contract", 3, nil)
assert(#ViewpointInteract.actions == 1 and ViewpointInteract.actions[1].name == "Available action",
    "unavailable vanilla actions must be omitted from the floating menu")
assert(#filtered.labels == 1 and filtered.labels[1] == "Available action",
    "finish result labels must match the filtered action list")

local chargerState = ViewpointInteract.state(charger, {}, {})
assert(chargerState.everything == true)
local otherState = ViewpointInteract.state(other, {}, {})
assert(otherState.everything == false)

local battery = {
    fullType = "Base.CarBattery1", uses = 0.45,
    getCurrentUsesFloat = function(self) return self.uses end,
    getName = function() return "Test Battery" end,
    getIcon = function() return { splitIcon = function() return "battery-icon" end } end,
}
batteryItems[1] = battery

local fallbackResult = ViewpointInteract.harvest(player, floor)
assert(ViewpointInteract.lastObject == floor,
    "a floor object on the charger's square must remain the selected target")
assert(ViewpointInteract.lastState.everything == false,
    "charger-only scope must not be applied to another object on the same square")
local function actionNamed(fragment)
    for index, action in ipairs(ViewpointInteract.actions) do
        if string.find(action.name, fragment, 1, true) then return action, index end
    end
end
assert(not actionNamed("Test Battery"), "a non-charger target must not inherit charger actions")

local _, connectIndex
batteryItems[1] = battery
local emptyChargerResult = ViewpointInteract.harvest(player, charger)
assert(ViewpointInteract.lastObject == charger)
assert(ViewpointInteract.lastState.everything == true)
assert(actionNamed("Test Battery"), "empty charger must expose vanilla battery-connect choice")
local takeAction = actionNamed("ContextMenu_CarBatteryCharger_Take")
assert(takeAction, "empty charger must expose vanilla take action")
_, connectIndex = actionNamed("Test Battery")
ViewpointInteract.run(player, connectIndex)
assert(ISWorldObjectContextMenu.transferred == battery)
assert(queuedActions[#queuedActions].name == "connect")
assert(queuedActions[#queuedActions].args[2] == charger)
assert(queuedActions[#queuedActions].args[3] == battery)

charger.battery, charger.activated = battery, true
local directResult = ViewpointInteract.harvest(player, charger)
assert(ViewpointInteract.lastObject == charger)
assert(actionNamed("ContextMenu_Turn_Off"), "connected and active charger must expose vanilla turn-off")
assert(actionNamed("ContextMenu_CarBatteryCharger_RemoveBattery"),
    "connected charger must expose vanilla remove-battery action")
assert(not actionNamed("ContextMenu_CarBatteryCharger_Take"),
    "connected charger must not expose the empty-charger take action")
local _, turnOffIndex = actionNamed("ContextMenu_Turn_Off")
ViewpointInteract.run(player, turnOffIndex)
assert(queuedActions[#queuedActions].name == "activate")
assert(queuedActions[#queuedActions].args[3] == false)
local _, removeIndex = actionNamed("ContextMenu_CarBatteryCharger_RemoveBattery")
ViewpointInteract.run(player, removeIndex)
assert(queuedActions[#queuedActions].name == "remove")

charger.activated, charger.hasElectricity, charger.hasGridPower = false, false, false
local connectedResult = ViewpointInteract.harvest(player, charger)
assert(not actionNamed("ContextMenu_Turn_On"),
    "vanilla turn-on action must be omitted without grid power")
assert(actionNamed("ContextMenu_CarBatteryCharger_RemoveBattery"))

charger.battery = nil
batteryItems = {}
local noBatteryResult = ViewpointInteract.harvest(player, charger)
assert(not actionNamed("Test Battery"), "empty charger must not offer batteries absent from inventory")
local _, takeIndex = actionNamed("ContextMenu_CarBatteryCharger_Take")
assert(takeIndex)
ViewpointInteract.run(player, takeIndex)
assert(queuedActions[#queuedActions].name == "take")

local adjacentResult = ViewpointInteract.harvest(player, adjacentFloor)
assert(ViewpointInteract.lastObject == adjacentFloor,
    "an adjacent floor target must not be replaced by a charger outside its footprint")
assert(ViewpointInteract.lastState.everything == false)
assert(not actionNamed("ContextMenu_CarBatteryCharger_Take"),
    "adjacent target must not receive charger options")
charger.battery, charger.activated = battery, true
local generatorResult = ViewpointInteract.harvest(player, generator)
assert(ViewpointInteract.lastObject == generator,
    "the generator remains the selected object beside a connected charger")
assert(not actionNamed("ContextMenu_CarBatteryCharger_RemoveBattery"),
    "pointing at the generator cannot expose connected charger options")
local trace = table.concat(traceOutput, "\n")
assert(string.find(trace, "event=menu-vanilla state=empty result=actions", 1, true))
assert(string.find(trace, "event=menu-vanilla state=connected result=actions", 1, true))
assert(string.find(trace, "event=menu route=direct target=charger result=actions", 1, true))
assert(string.find(trace, "event=menu route=unchanged target=other result=actions", 1, true), tostring(trace))
assert(string.find(trace, "event=unavailable-options result=hidden", 1, true), tostring(trace))
local vehicleResult = ViewpointInteract.harvestVehicle(player, {})
assert(#ViewpointInteract.actions == 1 and ViewpointInteract.actions[1].name == "Start engine",
    "vehicle radial placeholders without actions must not appear in Viewpoint")
assert(#vehicleResult.labels == 1 and vehicleResult.labels[1] == "Start engine",
    "vehicle labels must be rebuilt from available actions only")
assert(vehicleResult.enabled[1] == true and vehicleResult.seen == 2,
    "vehicle action state and native seen count must survive filtering")
assert(string.find(table.concat(traceOutput, "\n"),
    "event=vehicle-unavailable-options result=hidden count=1 remaining=1", 1, true),
    "vehicle-specific availability fallback must be traceable")
assert(#fallbackResult.labels > 0 and #directResult.labels > 0
    and #connectedResult.labels > 0 and #noBatteryResult.labels > 0
    and #adjacentResult.labels > 0 and #generatorResult.labels > 0)
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-battery-charger-"));
  try {
    const fixturePath = path.join(tempDir, "battery-charger-contract.lua");
    fs.writeFileSync(fixturePath, `${fixture}\n${lua}\n${suffix}`, "utf8");
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    return execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath, "--execute"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("charger models resolve through the registered Viewpoint resource pack id", () => {
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  assert.match(javaJarRelativePath, /^media\/java\/client\/ChilaSedaViewpointHalo-\d+\.\d+\.\d+\.jar$/);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.match(properties, /^format=1$/m);
  assert.match(properties, /^id=chilaseda-battery-charger$/m);
  assert.match(properties, /^models=models\/manifest\.txt$/m);
  assert.match(manifest, /^format=2$/m);
  assert.match(manifest, /^model\.charger_empty=/m);
  assert.match(manifest, /^model\.charger_connected=/m);
  assert.match(javaSource, /PACK_ID = "chilaseda-battery-charger"/);
  assert.match(javaSource, /ModelPacks\.model\(PACK_ID, modelId\)/);
  assert.match(javaSource, /event=bind result=fallback reason=resource-pack-missing-or-inactive pack=/);
  assert.match(javaSource, /TRACE_BIND_SUCCESS = true/);
  assert.match(javaSource, /event=bind state=/);
  assert.doesNotMatch(javaSource, /ModelPacks\.register\(/);
  assert.ok(fs.existsSync(javaJarPath), `current Viewpoint Java archive not found: ${javaJarPath}`);
  const jarEntries = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", javaJarPath], { encoding: "utf8" });
  assert.match(jarEntries, /chilaseda\/viewpointhalo\/BatteryCharger3DModel\.class/);
  const bytecodeDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-charger-bytecode-"));
  let chargerBytecode;
  try {
    execFileSync(
      path.join(jdkBin, "jar.exe"),
      ["xf", javaJarPath, "chilaseda/viewpointhalo/BatteryCharger3DModel.class"],
      { cwd: bytecodeDir },
    );
    chargerBytecode = execFileSync(
      path.join(jdkBin, "javap.exe"),
      ["-classpath", `${bytecodeDir};${viewpointJar};${gameJar}`, "-p", "-c", "chilaseda.viewpointhalo.BatteryCharger3DModel"],
      { encoding: "utf8" },
    );
  } finally {
    fs.rmSync(bytecodeDir, { recursive: true, force: true });
  }
  assert.match(chargerBytecode, /ModelPacks\.model/);
  assert.match(chargerBytecode, /public static viewpoint\.packs\.PackBind bindFor\(zombie\.iso\.objects\.IsoCarBatteryCharger\)/);
  assert.doesNotMatch(chargerBytecode, /private static viewpoint\.packs\.PackBind bindFor/);
  assert.match(chargerBytecode, /reportBind/);
  assert.doesNotMatch(chargerBytecode, /registerPack/);

  for (const line of manifest.split(/\r?\n/)) {
    const match = line.match(/^model\.[^=]+=([^\s]+)$/);
    if (!match) continue;
    const asset = path.resolve(path.dirname(manifestPath), match[1]);
    assert.ok(asset.startsWith(`${path.resolve(packRoot)}${path.sep}`), `model escapes resource pack folder: ${asset}`);
    assert.ok(fs.existsSync(asset), `missing charger model: ${asset}`);
    const material = asset.replace(/model\.obj$/, "model.mtl");
    assert.ok(fs.existsSync(material), `missing material file: ${asset}`);
    for (const textureRef of fs.readFileSync(material, "utf8").matchAll(/^map_Kd\s+(.+)$/gm)) {
      const texture = path.resolve(path.dirname(material), textureRef[1]);
      assert.ok(texture.startsWith(`${path.resolve(packRoot)}${path.sep}`), `texture escapes resource pack folder: ${texture}`);
      assert.ok(fs.existsSync(texture), `missing charger texture: ${texture}`);
    }
  }

  const viewpointApi = execFileSync(
    path.join(jdkBin, "javap.exe"),
    ["-classpath", viewpointJar, "-p", "viewpoint.packs.ModelPacks"],
    { encoding: "utf8" },
  );
  assert.match(viewpointApi, /public static viewpoint\.render\.PackModel model\(java\.lang\.String, java\.lang\.String\)/);
  assert.match(viewpointApi, /public static boolean register\(java\.lang\.String, java\.lang\.String\)/);
  assert.match(viewpointApi, /public static viewpoint\.packs\.PackBind bind\(zombie\.iso\.IsoObject, zombie\.iso\.sprite\.IsoSprite\)/);
});

test("empty and connected charger models preserve the vanilla model and texture", () => {
  const chargerObj = fs.readFileSync(chargerModelPath, "utf8");
  const connectedObj = fs.readFileSync(connectedModelPath, "utf8");
  const chargerMtl = fs.readFileSync(chargerMtlPath, "utf8");
  const connectedMtl = fs.readFileSync(connectedMtlPath, "utf8");
  const count = (source, prefix) => (source.match(new RegExp(`^${prefix} `, "gm")) ?? []).length;
  const vanillaMesh = (obj) => ({ vertices: count(obj, "v"), faces: count(obj, "f") });

  assert.deepEqual(vanillaMesh(chargerObj), { vertices: 1272, faces: 424 },
    "empty model must contain the complete vanilla CarBatteryCharger mesh");
  assert.deepEqual(vanillaMesh(connectedObj), { vertices: 1416, faces: 472 },
    "connected model must add the complete vanilla CarBattery mesh to the charger");
  assert.match(chargerMtl, /map_Kd \.\.\/vanilla\/CarBatteryCharger\.png/);
  assert.match(connectedMtl, /map_Kd \.\.\/vanilla\/CarBatteryCharger\.png/);
  assert.match(connectedMtl, /map_Kd \.\.\/vanilla\/CarBattery\.png/);
  assert.equal(count(connectedObj, "usemtl"), 2, "connected model must keep charger and battery materials separate");

  for (const [assetName, vanillaPath] of [
    ["CarBatteryCharger.png", path.join(vanillaAssetRoot, "textures/WorldItems/CarBatteryCharger.png")],
    ["CarBattery.png", path.join(vanillaAssetRoot, "textures/WorldItems/CarBattery.png")],
  ]) {
    assert.deepEqual(
      fs.readFileSync(path.join(vanillaTextureRoot, assetName)),
      fs.readFileSync(vanillaPath),
      `${assetName} must match the installed vanilla asset`,
    );
  }
});

test("sprite-less chargers bind through PackGather's private object-aware path", () => {
  assert.match(javaSource, /@Patch\(className = "viewpoint\.world\.PackGather", methodName = "bind"/);
  assert.match(javaSource, /skipSpriteBindingForChargerBridge\(IsoObject object\)/);
  assert.match(javaSource, /provideChargerModelBridge\(IsoObject object, PackBind result\)/);

  for (const archive of [gameJar, viewpointJar, zombieBuddyJar]) {
    assert.ok(fs.existsSync(archive), `required archive missing: ${archive}`);
  }
  assert.ok(fs.existsSync(javaJarPath), `packaged charger patch missing: ${javaJarPath}`);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-charger-bridge-contract-"));
  try {
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", `${gameJar};${viewpointJar};${zombieBuddyJar}`,
      "-d", tempDir, javaPath,
    ]);
    const compiled = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", tempDir, "-p", "-c", "chilaseda.viewpointhalo.BatteryCharger3DModel",
    ], { encoding: "utf8" });
    assertInjectedBooleanCallbackDelegatesPublicly(
      compiled, "skipSpriteBindingForCharger", "skipSpriteBindingForChargerBridge",
    );
    assertInjectedCallbackInvokesOnlyPublicBridge(
      compiled, "provideChargerModel", "provideChargerModelBridge",
    );

    const helperApi = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", tempDir, "-public", "chilaseda.viewpointhalo.BatteryCharger3DModel",
    ], { encoding: "utf8" });
    assert.match(helperApi, /public static boolean skipSpriteBindingForChargerBridge\(zombie\.iso\.IsoObject\);/);
    assert.match(helperApi, /public static viewpoint\.packs\.PackBind provideChargerModelBridge\(zombie\.iso\.IsoObject, viewpoint\.packs\.PackBind\);/);

    const privateTarget = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", viewpointJar, "-p", "viewpoint.world.PackGather",
    ], { encoding: "utf8" });
    assert.match(privateTarget, /private static viewpoint\.packs\.PackBind bind\(zombie\.iso\.IsoObject, zombie\.iso\.sprite\.IsoSprite\);/);

    const packagedDir = path.join(tempDir, "packaged-classes");
    fs.mkdirSync(packagedDir);
    execFileSync(path.join(jdkBin, "jar.exe"), [
      "xf", javaJarPath, "chilaseda/viewpointhalo/BatteryCharger3DModel.class",
    ], { cwd: packagedDir });
    const packagedBytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", packagedDir, "-p", "-c", "chilaseda.viewpointhalo.BatteryCharger3DModel",
    ], { encoding: "utf8" });
    assertInjectedBooleanCallbackDelegatesPublicly(
      packagedBytecode, "skipSpriteBindingForCharger", "skipSpriteBindingForChargerBridge",
    );
    assertInjectedCallbackInvokesOnlyPublicBridge(
      packagedBytecode, "provideChargerModel", "provideChargerModelBridge",
    );

    const externalCaller = path.join(tempDir, "external", "contract", "BridgeCaller.java");
    fs.mkdirSync(path.dirname(externalCaller), { recursive: true });
    fs.writeFileSync(externalCaller, String.raw`
package contract;
import chilaseda.viewpointhalo.BatteryCharger3DModel;
import viewpoint.packs.PackBind;
import zombie.iso.IsoObject;
public final class BridgeCaller {
    public static boolean canBind(IsoObject object) {
        return BatteryCharger3DModel.skipSpriteBindingForChargerBridge(object);
    }
    public static PackBind bind(IsoObject object, PackBind fallback) {
        return BatteryCharger3DModel.provideChargerModelBridge(object, fallback);
    }
}
`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", `${gameJar};${viewpointJar};${zombieBuddyJar}`,
      "-d", tempDir, javaPath, externalCaller,
    ]);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("Viewpoint shows charger actions only when the charger itself is the selected target", () => {
  assert.match(lua, /state\.everything = true/);
  assert.match(lua, /if isCharger\(object\) then return object, "direct" end/);
  assert.doesNotMatch(lua, /chargerInVisibleFootprint|chargerOnSquare/);
  assert.match(lua, /buildVanillaChargerMenu/);
  assert.match(lua, /hideUnavailableActions/);
  assert.match(lua, /source=vanilla-enabled-state/);
  assert.match(lua, /action\.enabled ~= true/);
  assert.match(lua, /vehicle-radial/);
  assert.match(lua, /view\.harvestVehicle = function\(player, vehicle, \.\.\.\)/);
  assert.match(lua, /vehicle-unavailable-options/);
  assert.match(viewpointInteract, /enabled = not o\.notAvailable and not o\.isDisabled/);
  assert.match(viewpointInteract, /enabled\[i\] = a\.enabled/);
  assert.match(viewpointInteract, /if not a or not a\.enabled or not a\.fn then return end/);
  assert.match(viewpointInteract, /return W\.createMenu\(playerNum, worldobjects, x, y\)/);
  assert.match(viewpointForage, /ViewpointInteract\.finish\(list/,
    "forage menus must share the generic availability filter");
  assert.match(viewpointGround, /ViewpointInteract\.finish\(list/,
    "ground menus must share the generic availability filter");
  assert.match(viewpointFurniture, /enabled = can\(player, mode, sq, e\)/,
    "furniture actions must be gated by native material/tool validity");
  assert.match(viewpointFurniture, /ViewpointInteract\.finish\(list/,
    "furniture menus must share the generic availability filter");
  assert.match(viewpointInteract, /return finish\(list, ISVehicleMenu\.getVehicleDisplayName\(vehicle\)\)/,
    "vehicle radial menus use a private finish path and require their own guard");
  assert.match(vanillaChargerMenu, /ISConnectCarBatteryToChargerAction:new/);
  assert.match(vanillaChargerMenu, /ISTakeCarBatteryChargerAction:new/);
  assert.match(lua, /pcall\(originalHarvest, player, target, \.\.\.\)/);
  assert.match(lua, /MAX_TRACE_LINES = 24/);
  const output = compileAndRunKahlua();
  assert.match(output, /Kahlua contract passed/);
});
