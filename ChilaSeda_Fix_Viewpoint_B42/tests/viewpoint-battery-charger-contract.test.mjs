import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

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
const javaJarRelativePath = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
assert.ok(javaJarRelativePath, "mod.info must select the active Java archive");
const javaJarPath = path.resolve(modRoot, "42", javaJarRelativePath);
const viewpointJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/java/client/Viewpoint.jar";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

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
    return {
        size = function() return #values end,
        get = function(_, index) return values[index + 1] end,
    }
end

charger = { kind = "IsoCarBatteryCharger" }
function charger:getSquare() return square end
square = {
    kind = "IsoGridSquare", getX = function() return 10 end, getY = function() return 10 end,
    getZ = function() return 0 end, getCell = function() return cell end,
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
local other = { kind = "IsoObject" }
function other:getSquare() return { getObjects = function() return javaList({ other }) end } end

instanceof = function(object, className)
    return object ~= nil and object.kind == className
end

ViewpointInteract = { actions = {} }
ViewpointInteract.state = function(object)
    return { object = object, everything = false }
end
ViewpointInteract.harvest = function(player, object)
    ViewpointInteract.lastObject = object
    ViewpointInteract.lastState = ViewpointInteract.state(object, {}, player)
    ViewpointInteract.actions = { { name = "Recoger cargador" } }
    return { labels = { "Recoger cargador" } }
end
`;
  const suffix = String.raw`
assert(#bootHandlers == 1 and #startHandlers == 1)
bootHandlers[1]()
startHandlers[1]()

local chargerState = ViewpointInteract.state(charger, {}, {})
assert(chargerState.everything == true)
local otherState = ViewpointInteract.state(other, {}, {})
assert(otherState.everything == false)

local fallbackResult = ViewpointInteract.harvest({}, floor)
assert(ViewpointInteract.lastObject == charger)
assert(ViewpointInteract.lastState.everything == true)
assert(fallbackResult.labels[1] == "Recoger cargador")

local directResult = ViewpointInteract.harvest({}, charger)
assert(ViewpointInteract.lastObject == charger)
assert(directResult.labels[1] == "Recoger cargador")
local footprintResult = ViewpointInteract.harvest({}, adjacentFloor)
assert(ViewpointInteract.lastObject == charger,
    "a charger covered from an adjacent reticle tile must replace the unrelated selected object")
assert(ViewpointInteract.lastState.everything == true)
assert(footprintResult.labels[1] == "Recoger cargador")
local trace = table.concat(traceOutput, "\n")
assert(string.find(trace, "event=menu route=same-square target=charger result=actions actionCount=1", 1, true))
assert(string.find(trace, "event=menu route=direct target=charger result=actions actionCount=1", 1, true))
assert(string.find(trace, "event=menu route=model-footprint target=charger result=actions actionCount=1", 1, true))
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

test("Viewpoint keeps native charger actions and can recover a same-square charger target", () => {
  assert.match(lua, /state\.everything = true/);
  assert.match(lua, /chargerOnSquare\(square\)/);
  assert.match(lua, /chargerInVisibleFootprint\(square\)/);
  assert.match(lua, /"model-footprint"/);
  assert.match(lua, /originalHarvest\(player, target, \.\.\.\)/);
  assert.match(lua, /MAX_TRACE_LINES = 24/);
  const output = compileAndRunKahlua();
  assert.match(output, /Kahlua contract passed/);
});
