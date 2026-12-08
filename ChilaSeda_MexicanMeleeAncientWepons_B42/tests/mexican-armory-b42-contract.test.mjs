import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const shimRoot = path.resolve(modRoot, "../MexicanMeleeAncientWepons_B42Shim");
const luaPath = path.join(
  modRoot,
  "42/media/lua/shared/Foraging/ChilaSedaMexicanArmoryB42.lua",
);
const actionLuaPath = path.join(
  modRoot,
  "42/media/lua/client/Foraging/ChilaSedaMexicanArmoryB42Action.lua",
);
const distributionLuaPath = path.join(
  modRoot,
  "42/media/lua/server/Items/ChilaSedaMexicanArmoryB42Distributions.lua",
);
const lua = `${fs.readFileSync(luaPath, "utf8")}\n${fs.readFileSync(actionLuaPath, "utf8")}\n${fs.readFileSync(distributionLuaPath, "utf8")}`;
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const shimInfo = fs.readFileSync(path.join(shimRoot, "42/mod.info"), "utf8");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const workshopModRoot = process.env.PZ_MEXICAN_WORKSHOP_MOD ?? "J:/SteamLibrary/steamapps/workshop/content/108600/2861943662/mods/Mexiox's - Mexican Melee Ancient Weapons";
const gameLuaRoot = path.join(gameRoot, "media/lua");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("B42 bootstrap restores native foraging and normalizes legacy definitions", () => {
  assert.match(modInfo, /^id=ChilaSeda_MexicanMeleeAncientWepons_B42$/m);
  assert.match(modInfo, /^require=ZombieBuddy,Viewpoint$/m);
  assert.match(modInfo, /^loadModBefore=\\MexicanMeleeAncientWepons$/m);
  assert.match(modInfo, /^loadModAfter=ZombieBuddy,Viewpoint$/m);
  assert.match(shimInfo, /^id=MexicanMeleeAncientWepons$/m);
  assert.match(shimInfo, /^versionMin=42\.22$/m);
  assert.match(shimInfo, /^versionMax=42\.22\.2$/m);
  assert.match(shimInfo, /^loadModAfter=ZombieBuddy,Viewpoint$/m);
  assert.match(lua, /ChilaSedaMexicanArmoryB42TraceEnabled = false/);
  assert.match(lua, /traceLimit = 24/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const workshopInfo = path.join(workshopModRoot, "mod.info");
  const linkedMedia = path.join(shimRoot, "common/media");
  assert.match(fs.readFileSync(workshopInfo, "utf8"), /^id=MexicanMeleeAncientWepons$/m);
  assert.equal(fs.existsSync(path.join(workshopModRoot, "42/mod.info")), false);
  assert.equal(fs.realpathSync(linkedMedia), fs.realpathSync(path.join(workshopModRoot, "media")));
  assert.ok(fs.existsSync(path.join(linkedMedia, "scripts/MexicanMeleeAncientWepons_items.txt")));
  assert.ok(fs.existsSync(path.join(linkedMedia, "lua/shared/Foraging/MexicanMeleeAncientWepons_forageDefinitions.lua")));
  const vanillaAction = fs.readFileSync(
    path.join(gameLuaRoot, "shared/Foraging/ISForageAction.lua"),
    "utf8",
  );
  const vanillaForageSystem = fs.readFileSync(
    path.join(gameLuaRoot, "shared/Foraging/forageSystem.lua"),
    "utf8",
  );
  const workshopAction = fs.readFileSync(
    path.join(linkedMedia, "lua/client/Foraging/MexicanMeleeAncientWeponsBaseIcon.lua"),
    "utf8",
  );
  const workshopDistributions = fs.readFileSync(
    path.join(linkedMedia, "lua/server/items/MexicanMeleeAncientWepons_Distributions.lua"),
    "utf8",
  );
  const vanillaDistributions = fs.readFileSync(
    path.join(gameLuaRoot, "server/Items/ProceduralDistributions.lua"),
    "utf8",
  );
  const vanillaHairDefinitions = fs.readFileSync(
    path.join(gameLuaRoot, "shared/Definitions/HairOutfitDefinitions.lua"),
    "utf8",
  );
  const vanillaZombieDefinitions = fs.readFileSync(
    path.join(gameLuaRoot, "shared/NPCs/ZombiesZoneDefinition.lua"),
    "utf8",
  );
  const vanillaSuburbDistributions = fs.readFileSync(
    path.join(gameLuaRoot, "server/Items/SuburbsDistributions.lua"),
    "utf8",
  );
  const vanillaTutorial = fs.readFileSync(
    path.join(gameLuaRoot, "client/Tutorial/Steps.lua"),
    "utf8",
  );
  const actionAdapter = fs.readFileSync(actionLuaPath, "utf8");
  assert.match(vanillaAction, /function ISForageAction:new\(character, iconID, itemDataList, targetContainer, itemType\)/);
  assert.doesNotMatch(vanillaAction, /function ISForageAction:forage\(/);
  assert.match(workshopAction, /function ISForageAction:new\(_forageIcon, _targetContainer, _discardItems\)/);
  assert.match(workshopAction, /forageSystem\.giveItemXP\(/);
  assert.match(workshopAction, /addOrDropItems\(self\.character, self\.targetContainer, self\.forageIcon\.itemList, self\.discardItems\)/);
  assert.match(vanillaForageSystem, /function forageSystem\.addOrDropItems\(_character, _inventory, _items\)/);
  assert.doesNotMatch(vanillaForageSystem, /^[ \t]*function forageSystem\.giveItemXP\(/m);
  assert.match(actionAdapter, /ISForageAction\.forage = nil/);
  assert.match(vanillaForageSystem, /triggerEvent\("preAddCatDefs", forageSystem\)/);
  assert.match(vanillaForageSystem, /triggerEvent\("preAddItemDefs", forageSystem\)/);
  assert.match(vanillaForageSystem, /function forageSystem\.getPerkLevel\(_character, _itemDef\)/);
  assert.match(workshopDistributions, /require ['"]Items\/ProceduralDistributions['"]/);
  assert.ok(fs.existsSync(path.join(gameLuaRoot, "server/Items/ProceduralDistributions.lua")));
  assert.ok(fs.existsSync(path.join(gameLuaRoot, "shared/Definitions/HairOutfitDefinitions.lua")));
  assert.ok(fs.existsSync(path.join(gameLuaRoot, "shared/NPCs/ZombiesZoneDefinition.lua")));
  assert.match(vanillaHairDefinitions, /HairOutfitDefinitions\.haircutOutfitDefinition\s*=\s*\{\}/);
  assert.match(vanillaZombieDefinitions, /ZombiesZoneDefinition\.Default/);
  assert.match(vanillaSuburbDistributions, /Events\.OnPostDistributionMerge\.Add\(/);
  assert.match(vanillaTutorial, /Events\.OnZombieDead\.Add\(/);
  const lootKeys = [...workshopDistributions.matchAll(/ProceduralDistributions\["list"\]\["([^"]+)"\]/g)]
    .map((match) => match[1]);
  assert.equal(new Set(lootKeys).size, 27);
  for (const key of lootKeys) {
    const b42Key = key === "BedroomSideTable" ? "BedroomSidetable" : key;
    assert.match(
      vanillaDistributions,
      new RegExp(`(?:^|\\n)\\s*(?:\\["${b42Key}"\\]|${b42Key})\\s*=`, "m"),
      `B42 procedural distribution missing key: ${b42Key}`,
    );
  }

  const prelude = String.raw`
require = function() return true end
local function event()
  local value = { callbacks = {} }
  value.Add = function(callback) value.callbacks[#value.callbacks + 1] = callback end
  return value
end
Events = {
  preAddCatDefs = event(),
  preAddItemDefs = event(),
  OnGameBoot = event(),
}
ProceduralDistributions = { list = { BedroomSidetable = { items = {} } } }
local nativeNew = function() return "B42-new" end
local nativeStart = function() return "B42-start" end
local nativePerform = function() return "B42-perform" end
local nativeComplete = function() return "B42-complete" end
ISForageAction = {
  new = nativeNew, start = nativeStart,
  perform = nativePerform, complete = nativeComplete,
}
CONTRACT_NATIVE = { nativeNew, nativeStart, nativePerform, nativeComplete }
forageSystem = {
  defaultDefinitions = { defaultItemDef = {} },
  categoryDefinitions = {},
  forageDefinitions = {},
  zoneDefinitions = { DeepForest = {}, ForagingNav = {} },
}
`;

  const assertions = String.raw`
assert(forageDefaultDefs == forageSystem.defaultDefinitions)
assert(forageCategories == forageSystem.categoryDefinitions)
assert(forageDefs == forageSystem.forageDefinitions)
assert(ChilaSedaMexicanArmoryB42TraceEnabled == false)
assert(#Events.preAddCatDefs.callbacks == 1)
assert(#Events.preAddItemDefs.callbacks == 1)
assert(#Events.OnGameBoot.callbacks == 1)
assert(ProceduralDistributions.list.BedroomSideTable == ProceduralDistributions.list.BedroomSidetable)

forageCategories.CraftStones = {
  name = "CraftStones",
  zoneChance = { DeepForest = 60, Nav = 1, UnknownZone = 2 },
}
forageDefs.Obsidiana = {
  type = "MexicanMeleeAncientWepons.obsidiana",
  categories = { "CraftStones" },
  zones = { DeepForest = 60, Nav = 1, UnknownZone = 2 },
}
forageDefs.Silex = {
  type = "MexicanMeleeAncientWepons.silex",
  categories = { "CraftStones" },
  zones = { DeepForest = 60, Nav = 1 },
}

local legacyNew = function() return "B41-new" end
local legacyStart = function() return "B41-start" end
local legacyForage = function() return "B41-forage" end
ISForageAction.new = legacyNew
ISForageAction.start = legacyStart
ISForageAction.forage = legacyForage

Events.preAddCatDefs.callbacks[1](forageSystem)
Events.preAddItemDefs.callbacks[1](forageSystem)
local category = forageSystem.categoryDefinitions.CraftStones
assert(category.zones.DeepForest == 60)
assert(category.zones.ForagingNav == 1)
assert(category.zones.Nav == nil and category.zones.UnknownZone == nil)
assert(category.zoneChance == nil)
assert(category.chanceToMoveIcon == nil)
assert(category.chanceToCreateIcon == nil)
assert(forageSystem.forageDefinitions.Obsidiana.zones.ForagingNav == 1)
assert(forageSystem.forageDefinitions.Obsidiana.zones.UnknownZone == nil)
assert(forageSystem.forageDefinitions.Silex.zones.Nav == nil)

Events.OnGameBoot.callbacks[1]()
assert(ISForageAction.new == CONTRACT_NATIVE[1])
assert(ISForageAction.start == CONTRACT_NATIVE[2])
assert(ISForageAction.forage == nil)
assert(ISForageAction.perform == CONTRACT_NATIVE[3])
assert(ISForageAction.complete == CONTRACT_NATIVE[4])
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "mexican-armory-b42-"));
  try {
    const harness = path.join(modRoot, "tests/MexicanArmoryB42KahluaContract.java");
    const fixturePath = path.join(tempDir, "MexicanArmoryB42Fixture.lua");
    fs.writeFileSync(
      fixturePath,
      `${prelude}\n${lua}\nlocal contractOk, contractError = pcall(function()\n${assertions}\nend)\nCONTRACT_RESULT = contractOk\nCONTRACT_ERROR = contractError and tostring(contractError) or ""\nCONTRACT_DIAGNOSTICS = "B42 forage aliases, zones, and native client action restoration verified"`,
      "utf8",
    );
    execFileSync(
      path.join(jdkBin, "javac.exe"),
      ["-classpath", gameJar, "-d", tempDir, harness],
      { cwd: gameRoot, encoding: "utf8" },
    );
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      [
        "-classpath",
        `${gameJar};${tempDir}`,
        "MexicanArmoryB42KahluaContract",
        fixturePath,
        path.join(shimRoot, "common/media"),
        path.join(shimRoot, "42/media"),
      ],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(output, /Mexican Armory B42 Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
