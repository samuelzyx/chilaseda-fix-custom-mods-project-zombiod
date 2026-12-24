import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const shimRoot = path.resolve(modRoot, "../MexicanMeleeAncientWepons_B42Shim");
const normalizeText = (value) => value.replace(/\r\n/g, "\n");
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
const bootstrapLua = fs.readFileSync(luaPath, "utf8");
const actionLua = fs.readFileSync(actionLuaPath, "utf8");
const distributionLua = fs.readFileSync(distributionLuaPath, "utf8");
const lua = `${bootstrapLua}\n${actionLua}\n${distributionLua}`;
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const shimInfo = fs.readFileSync(path.join(shimRoot, "42/mod.info"), "utf8");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const vanillaWeaponScript = fs.readFileSync(
  path.join(gameRoot, "media/scripts/generated/items/weapon.txt"),
  "utf8",
);
const vanillaWeaponModels = fs.readFileSync(
  path.join(gameRoot, "media/scripts/generated/models_weapons.txt"),
  "utf8",
);
const workshopModRoot = process.env.PZ_MEXICAN_WORKSHOP_MOD ?? "J:/SteamLibrary/steamapps/workshop/content/108600/2861943662/mods/Mexiox's - Mexican Melee Ancient Weapons";
const workshopWeaponScript = fs.readFileSync(
  path.join(workshopModRoot, "media/scripts/MexicanMeleeAncientWepons_armas.txt"),
  "utf8",
);
const workshopWeaponModels = fs.readFileSync(
  path.join(workshopModRoot, "media/scripts/MexicanMeleeAncientWepons_modelos.txt"),
  "utf8",
);
const viewpointGearPreview = fs.readFileSync(
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/lua/client/Viewpoint_InvGear.lua",
  "utf8",
);
const gameLuaRoot = path.join(gameRoot, "media/lua");
const vanillaAttachedWeaponDefinitions = fs.readFileSync(
  path.join(gameLuaRoot, "shared/Definitions/AttachedWeaponDefinitions.lua"),
  "utf8",
);
const vanillaHotbarAttach = fs.readFileSync(path.join(gameLuaRoot, "client/Hotbar/ISHotbarAttachDefinition.lua"), "utf8");
const vanillaAttachedLocations = fs.readFileSync(path.join(gameLuaRoot, "shared/NPCs/AttachedLocations.lua"), "utf8");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = process.env.PZ_JDK_BIN ?? path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

function scriptBlock(source, type, name) {
  const match = new RegExp(`\\b${type}\\s+${name}\\s*\\{`, "m").exec(source);
  if (!match) return null;
  const open = source.indexOf("{", match.index);
  let depth = 1;
  for (let index = open + 1; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(match.index, index + 1);
  }
  return null;
}

function attachmentTransform(block, attachmentId) {
  const attachment = block.match(new RegExp(
    `attachment\\s+${attachmentId}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`,
  ))?.[1];
  assert.ok(attachment, `model has ${attachmentId} attachment`);
  const vector = (field) => attachment.match(new RegExp(
    `\\b${field}\\s*=\\s*([^,]+),`, "i",
  ))?.[1].trim().split(/\s+/).map(Number);
  const result = { offset: vector("offset"), rotate: vector("rotate") };
  assert.equal(result.offset?.length, 3, `${attachmentId} offset has 3 axes`);
  assert.equal(result.rotate?.length, 3, `${attachmentId} rotation has 3 axes`);
  assert.ok([...result.offset, ...result.rotate].every(Number.isFinite),
    `${attachmentId} transform values are finite`);
  return result;
}

function matchingBraceEnd(source, openIndex) {
  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return index;
  }
  return -1;
}

function multiplyMatrix(a, b) {
  const result = Array(16).fill(0);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      for (let index = 0; index < 4; index += 1) {
        result[row * 4 + column] += a[row * 4 + index] * b[index * 4 + column];
      }
    }
  }
  return result;
}

function xModelBounds(source) {
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const frames = [];
  for (const match of source.matchAll(/\bFrame\s+[A-Za-z0-9_]+\s*\{/g)) {
    const open = source.indexOf("{", match.index);
    const end = matchingBraceEnd(source, open);
    assert.ok(end > open, "X model frame has balanced braces");
    const body = source.slice(open + 1, end);
    const matrixText = body.match(/FrameTransformMatrix\s*\{([^}]*)\}/)?.[1];
    let matrix = identity;
    if (matrixText !== undefined) {
      matrix = [...matrixText.matchAll(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)]
        .map(([value]) => Number(value));
      assert.equal(matrix.length, 16, "X frame transform has 16 matrix values");
      assert.ok(matrix.every(Number.isFinite), "X frame transform values are finite");
    }
    frames.push({ start: match.index, end, matrix });
  }

  const points = [];
  let meshCount = 0;
  for (const match of source.matchAll(/\bMesh\s+[A-Za-z0-9_.]+\s*\{\s*(\d+)\s*;/g)) {
    const open = source.indexOf("{", match.index);
    const end = matchingBraceEnd(source, open);
    assert.ok(end > open, "X mesh has balanced braces");
    const vertexCount = Number(match[1]);
    const meshBody = source.slice(open + 1, end);
    const vertexStart = match.index + match[0].length;
    const tail = source.slice(vertexStart, end);
    const faceStart = /^\s*(\d+)\s*;\s*(?:\r?\n\s*)+(\d+)\s*;/m.exec(tail);
    assert.ok(faceStart, "X mesh has face and first-face counts after its vertices");
    const vertexText = tail.slice(0, faceStart.index);
    const vertices = [...vertexText.matchAll(/(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);/g)]
      .slice(0, vertexCount)
      .map((vertex) => vertex.slice(1).map(Number));
    assert.equal(vertices.length, vertexCount, "X mesh vertex count matches its vertex table");
    assert.ok(vertices.flat().every(Number.isFinite), "X mesh vertices are finite");
    const faceHeader = /^\s*(\d+)\s*;\s*/.exec(tail.slice(faceStart.index));
    assert.ok(faceHeader, "X mesh has a face table");
    const faceCount = Number(faceHeader[1]);
    let faceCursor = faceStart.index + faceHeader[0].length;
    const faceSizes = [];
    for (let faceIndex = 0; faceIndex < faceCount; faceIndex += 1) {
      const face = /^\s*(\d+)\s*;\s*([\d,\s]+);\s*,?/.exec(tail.slice(faceCursor));
      assert.ok(face, `X mesh face ${faceIndex} has an index row`);
      const polygonSize = Number(face[1]);
      const indices = face[2].split(",").map((value) => Number(value.trim()));
      assert.ok(polygonSize >= 3, `X mesh face ${faceIndex} has at least 3 vertices`);
      assert.equal(indices.length, polygonSize, `X mesh face ${faceIndex} index count matches`);
      assert.ok(indices.every((index) => Number.isInteger(index) && index >= 0 && index < vertexCount),
        `X mesh face ${faceIndex} indices resolve to mesh vertices`);
      faceSizes.push(polygonSize);
      faceCursor += face[0].length;
    }
    const normalMatch = /MeshNormals\s*\{([\s\S]*?)\}/.exec(meshBody);
    assert.ok(normalMatch, "X mesh has a normals block");
    const normalBody = normalMatch[1];
    const normalCountHeader = /^\s*(\d+)\s*;\s*/.exec(normalBody);
    const normalCount = Number(normalCountHeader?.[1]);
    assert.ok(Number.isInteger(normalCount) && normalCount > 0, "normal count is positive");
    const normalVectorText = normalBody.slice(normalCountHeader[0].length);
    const normalVectorPattern = /(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);/g;
    const normalVectors = [...normalVectorText.matchAll(normalVectorPattern)];
    assert.equal(normalVectors.length, normalCount, "normal count matches its vector table");
    for (const [, rawX, rawY, rawZ] of normalVectors) {
      const vector = [Number(rawX), Number(rawY), Number(rawZ)];
      assert.ok(vector.every(Number.isFinite), "normal vector components are finite");
      const length = Math.hypot(...vector);
      assert.ok(length > 0.98 && length < 1.02,
        `normal vector is normalized and nonzero (length=${length} vector=${vector.join(",")})`);
    }
    const lastNormalVector = normalVectors.at(-1);
    const normalFaceTail = normalVectorText.slice(lastNormalVector.index + lastNormalVector[0].length).replace(/^[\s;,]*/, "");
    const normalFaceHeader = /^(\d+)\s*;\s*/.exec(normalFaceTail);
    assert.ok(normalFaceHeader, "normal face table has a count");
    const normalFaceCount = Number(normalFaceHeader[1]);
    assert.equal(normalFaceCount, faceCount, "normal face count matches geometry face count");
    let normalFaceCursor = lastNormalVector.index + lastNormalVector[0].length +
      (normalVectorText.slice(lastNormalVector.index + lastNormalVector[0].length).length - normalFaceTail.length) + normalFaceHeader[0].length;
    for (let faceIndex = 0; faceIndex < normalFaceCount; faceIndex += 1) {
      const normalFace = /^\s*(\d+)\s*;\s*([\d,\s]+);\s*,?/.exec(normalVectorText.slice(normalFaceCursor));
      assert.ok(normalFace, `normal face ${faceIndex} has an index row`);
      const polygonSize = Number(normalFace[1]);
      const indices = normalFace[2].split(",").map((value) => Number(value.trim()));
      assert.equal(polygonSize, faceSizes[faceIndex], `normal face ${faceIndex} matches geometry polygon size`);
      assert.equal(indices.length, polygonSize, `normal face ${faceIndex} has one normal per vertex`);
      assert.ok(indices.every((index) => Number.isInteger(index) && index >= 0 && index < normalCount),
        `normal face ${faceIndex} indices resolve to normal vectors`);
      normalFaceCursor += normalFace[0].length;
    }
    const uvText = meshBody.match(/MeshTextureCoords\s*\{\s*(\d+)\s*;([\s\S]*?)\}/)?.[2];
    if (uvText !== undefined) {
      const uvCount = Number(meshBody.match(/MeshTextureCoords\s*\{\s*(\d+)\s*;/)?.[1]);
      const uvs = [...uvText.matchAll(/(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?);/g)];
      assert.equal(uvs.length, uvCount, "X mesh UV count matches its UV table");
      assert.ok(uvs.every((uv) => uv.slice(1).every((value) => Number.isFinite(Number(value)))),
        "X mesh UV coordinates are finite");
    }
    const ancestors = frames.filter((frame) => match.index > frame.start && end < frame.end)
      .sort((a, b) => a.start - b.start);
    const world = ancestors.reduce((parent, frame) => multiplyMatrix(frame.matrix, parent), identity);
    for (const vertex of vertices) {
      points.push([
        vertex[0] * world[0] + vertex[1] * world[4] + vertex[2] * world[8] + world[12],
        vertex[0] * world[1] + vertex[1] * world[5] + vertex[2] * world[9] + world[13],
        vertex[0] * world[2] + vertex[1] * world[6] + vertex[2] * world[10] + world[14],
      ]);
    }
    meshCount += 1;
  }
  assert.ok(meshCount > 0, "X model contains at least one mesh");
  const bounds = [0, 1, 2].map((axis) => [
    Math.min(...points.map((point) => point[axis])),
    Math.max(...points.map((point) => point[axis])),
  ]);
  return bounds;
}

test("B42 bootstrap restores native foraging and normalizes legacy definitions", () => {
  let expectedInstalledMexicanWeaponDistributions;
  assert.match(modInfo, /^id=ChilaSeda_MexicanMeleeAncientWepons_B42$/m);
  assert.match(modInfo, /^require=ZombieBuddy,Viewpoint$/m);
  assert.match(modInfo, /^loadModBefore=MexicanMeleeAncientWepons$/m);
  assert.match(modInfo, /^loadModAfter=ZombieBuddy,Viewpoint$/m);
  assert.match(modInfo, /^versionMax=42\.23$/m);
  assert.match(modInfo, /^modversion=0\.1\.16$/m);
  assert.match(shimInfo, /^id=MexicanMeleeAncientWepons$/m);
  assert.match(shimInfo, /^versionMin=42.22$/m);
  assert.match(shimInfo, /^versionMax=42\.23$/m);
  assert.match(shimInfo, /^modversion=0\.1\.8$/m);
  assert.match(shimInfo, /^loadModAfter=ZombieBuddy,Viewpoint$/m);
  assert.match(lua, /ChilaSedaMexicanArmoryB42TraceEnabled = true/);
  assert.match(lua, /weapon audit result=ready itemType=base:weapon/);
  assert.match(lua, /weapon model result=ready item=/);
  assert.match(lua, /weapon model fallback=missing-model-script item=/);
  assert.match(lua, /weapon model fallback=incomplete-model-script item=/);
  assert.match(lua, /weapon model audit result=ready count=/);
  assert.match(lua, /weapon sharpen audit result=ready eligible=11 blunt=5 tag=base:sharpenable/);
  assert.match(lua, /weapon sharpen audit fallback=ItemScript\.getTags-unavailable/);
  assert.match(distributionLua, /zombie attached-weapon audit result=ready vanilla=Bandit_Early\/Mid\/Late custom=6 entries=/);
  assert.match(distributionLua, /zombie attached-weapon audit fallback=sparse-or-incomplete/);
  assert.match(lua, /item:getTags\(\)/);
  assert.match(lua, /tag:toString\(\)/);
  assert.match(lua, /ScriptManager and ScriptManager\.instance/);
  assert.match(lua, /FindItem\("MexicanMeleeAncientWepons\." \.\. id\)/);
  assert.match(lua, /item:isItemType\(ItemType\.WEAPON\)/);
  assert.match(lua, /groundSource=WeaponSprite/);
  assert.doesNotMatch(lua, /item:getWorldStaticModel\(\)/);
  assert.match(lua, /item:getWeaponSprite\(\)/);
  assert.match(lua, /traceLimit = 24/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const workshopInfo = path.join(workshopModRoot, "mod.info");
  const copiedMedia = path.join(shimRoot, "common/media");
  assert.match(fs.readFileSync(workshopInfo, "utf8"), /^id=MexicanMeleeAncientWepons$/m);
  assert.equal(fs.existsSync(path.join(workshopModRoot, "42/mod.info")), false);
  assert.equal(fs.lstatSync(copiedMedia).isSymbolicLink(), false);
  assert.ok(fs.realpathSync(copiedMedia).startsWith(`${fs.realpathSync(shimRoot)}${path.sep}`));
  assert.ok(fs.existsSync(path.join(copiedMedia, "scripts/MexicanMeleeAncientWepons_items.txt")));
  assert.ok(fs.existsSync(path.join(copiedMedia, "lua/shared/Foraging/MexicanMeleeAncientWepons_forageDefinitions.lua")));
  const recipeOverride = path.join(
    modRoot,
    "42/media/scripts/MexicanMeleeAncientWepons_recetas.txt",
  );
  const copiedRecipes = fs.readFileSync(
    path.join(copiedMedia, "scripts/MexicanMeleeAncientWepons_recetas.txt"),
    "utf8",
  );
  const normalizedCopiedRecipes = copiedRecipes.replace(/\r\n/g, "\n");
  const normalizedRecipeOverride = fs.readFileSync(recipeOverride, "utf8").replace(/\r\n/g, "\n");
  assert.equal(normalizedCopiedRecipes, normalizedRecipeOverride);
  assert.match(copiedRecipes, /craftRecipe Craft Hacha de Silex/);
  assert.doesNotMatch(copiedRecipes, /\brecipe Craft /);
  const book = fs.readFileSync(
    path.join(copiedMedia, "scripts/MexicanMeleeAncientWepons_literature.txt"),
    "utf8",
  );
  const taughtNames = book.match(/TeachedRecipes\s*=\s*([^,]+),/)?.[1].split(";") ?? [];
  const craftNames = [...copiedRecipes.matchAll(/craftRecipe\s+(.+?)\s*\{/g)]
    .map((match) => match[1].trim());
  assert.equal(craftNames.length, 12);
  assert.equal(new Set(craftNames).size, craftNames.length);
  assert.deepEqual([...craftNames].sort(), [...taughtNames].sort());
  const repairOverride = path.join(
    modRoot,
    "42/media/scripts/MexicanMeleeAncientWepons_reparado.txt",
  );
  const copiedRepairs = fs.readFileSync(
    path.join(copiedMedia, "scripts/MexicanMeleeAncientWepons_reparado.txt"),
    "utf8",
  );
  assert.equal(copiedRepairs, fs.readFileSync(repairOverride, "utf8"));
  assert.equal([...copiedRepairs.matchAll(/\bfixing\s+[^,{]+,/g)].length, 12);
  assert.equal([...copiedRepairs.matchAll(/\bRequire\s*=\s*MexicanMeleeAncientWepons\.[A-Za-z0-9_]+\s*,/g)].length, 12);
  assert.equal([...copiedRepairs.matchAll(/\bFixer\s*=\s*MexicanMeleeAncientWepons\.(?:silex|obsidiana)=2;\s*Woodwork=2\s*,/g)].length, 12);
  assert.doesNotMatch(copiedRepairs, /\b(?:Require|Fixer)\s*:/);
  const literature = fs.readFileSync(
    path.join(modRoot, "42/media/scripts/MexicanMeleeAncientWepons_literature.txt"),
    "utf8",
  );
  assert.doesNotMatch(literature, /WorldStaticModel\s*=\s*revista3d\b/i,
    "Codice does not point to a missing 3D mesh");
  const weaponOverridePath = path.join(
    modRoot,
    "42/media/scripts/MexicanMeleeAncientWepons_armas.txt",
  );
  const weaponOverride = fs.readFileSync(weaponOverridePath, "utf8");
  const copiedWeapons = fs.readFileSync(
    path.join(copiedMedia, "scripts/MexicanMeleeAncientWepons_armas.txt"),
    "utf8",
  );
  assert.equal(copiedWeapons, weaponOverride);
  const convertedItemScripts = [
    ["MexicanMeleeAncientWepons_items.txt", "base:normal", 2],
    ["MexicanMeleeAncientWepons_literature.txt", "base:literature", 1],
    ["clothing/MexicanMeleeAncientWepons_clothing_hats.txt", "base:clothing", 6],
    ["clothing/MexicanMeleeAncientWepons_clothing_shoes.txt", "base:clothing", 1],
    ["clothing/MexicanMeleeAncientWepons_clothing_suits.txt", "base:clothing", 11],
  ];
  for (const [relativePath, itemType, expectedCount] of convertedItemScripts) {
    const source = fs.readFileSync(path.join(modRoot, "42/media/scripts", relativePath), "utf8");
    const copied = fs.readFileSync(path.join(copiedMedia, "scripts", relativePath), "utf8");
    assert.equal(copied, source, `${relativePath} B42 overlay is installed in the shim`);
    const blocks = [...source.matchAll(/\bitem\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\n\s*\}/g)];
    assert.equal(blocks.length, expectedCount, `${relativePath} item count`);
    for (const [, id, block] of blocks) {
      assert.match(block, new RegExp(`ItemType\\s*=\\s*${itemType.replace(":", "\\:")}\\s*,`, "i"), `${id} item type`);
      assert.doesNotMatch(block, /\bType\s*=\s*(Normal|Literature|Clothing)\b/i, `${id} has no legacy item type`);
    }
  }
  const weaponTargets = {
    macuahitultdemano: 0.75,
    hachadesilex: 1.20,
    hachadecobre: 1.30,
    hachaobsidiana: 1.10,
    espadamacuahuitl: 1.50,
    cuchillotecpal: 0.35,
    lanzateputzopilli: 1.80,
    espadaezilacatzin: 1.30,
    lanzadenamor: 1.80,
    espadaderosita: 1.30,
    masodeplebeyo: 0.75,
    garrotedeguerrero: 1.30,
    cuauhololli: 1.60,
    bateconobsidiana: 1.50,
    bateconsilex: 1.40,
    armamaya: 1.20,
  };
  const copperAxe = scriptBlock(weaponOverride, "item", "hachadecobre");
  const vanillaAxe = scriptBlock(vanillaWeaponScript, "item", "Axe");
  assert.ok(copperAxe, "Copper Axe definition exists");
  assert.ok(vanillaAxe, "B42 red/fire Axe reference exists");
  for (const field of [
    "ConditionLowerChanceOneIn",
    "ConditionMax",
    "HeadCondition",
    "HeadConditionLowerChanceMultiplier",
  ]) {
    const copperValue = copperAxe.match(new RegExp(`\\b${field}\\s*=\\s*([0-9.]+)\\s*,`, "i"))?.[1];
    const vanillaValue = vanillaAxe.match(new RegExp(`\\b${field}\\s*=\\s*([0-9.]+)\\s*,`, "i"))?.[1];
    assert.ok(vanillaValue !== undefined, `B42 Axe has ${field}`);
    assert.equal(copperValue, vanillaValue, `Copper Axe matches B42 Axe ${field} wear behavior`);
  }
  assert.doesNotMatch(copperAxe, /OnBreak\s*=\s*OnBreak\.FireAxe\b/i,
    "Copper Axe does not drop Fire Axe parts when it breaks");
  const sharpenableWeaponIds = [
    "macuahitultdemano",
    "hachadesilex",
    "hachadecobre",
    "hachaobsidiana",
    "espadamacuahuitl",
    "cuchillotecpal",
    "lanzateputzopilli",
    "espadaezilacatzin",
    "lanzadenamor",
    "espadaderosita",
    "armamaya",
  ];
  const bluntWeaponIds = [
    "masodeplebeyo",
    "garrotedeguerrero",
    "cuauhololli",
    "bateconobsidiana",
    "bateconsilex",
  ];
  const expectedCategories = {
    macuahitultdemano: "base:longblade",
    hachadesilex: "base:axe",
    hachadecobre: "base:axe",
    hachaobsidiana: "base:axe",
    espadamacuahuitl: "base:longblade",
    cuchillotecpal: "base:smallblade",
    lanzateputzopilli: "base:improvised;base:spear",
    espadaezilacatzin: "base:longblade",
    lanzadenamor: "base:improvised;base:spear",
    espadaderosita: "base:longblade",
    masodeplebeyo: "base:smallblunt",
    garrotedeguerrero: "base:smallblunt",
    cuauhololli: "base:improvised;base:blunt",
    bateconobsidiana: "base:improvised;base:blunt",
    bateconsilex: "base:improvised;base:blunt",
    armamaya: "base:smallblade",
  };
  const vanillaFixingRecipes = fs.readFileSync(
    path.join(gameRoot, "media/scripts/generated/recipes/recipes_fixing.txt"),
    "utf8",
  );
  for (const recipeId of [
    "SharpenBlade",
    "SharpenBladePoorlyWithFile",
    "SharpenBladeWithGrindstone",
  ]) {
    const recipe = scriptBlock(vanillaFixingRecipes, "craftRecipe", recipeId);
    assert.ok(recipe, `vanilla sharpening recipe exists: ${recipeId}`);
    assert.match(recipe, /tags\[base:sharpenable\]/i, `${recipeId} requires the B42 sharpenable tag`);
  }
  for (const id of sharpenableWeaponIds) {
    const block = weaponOverride.match(new RegExp(`item\\s+${id}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`))?.[1];
    assert.ok(block, `sharpenable weapon exists: ${id}`);
    assert.match(block, /Tags\s*=\s*[^,]*base:sharpenable/i, `${id} uses B42's sharpenable tag`);
    assert.match(block, /Sharpness\s*=\s*1\.0\b/i, `${id} has vanilla-equivalent starting sharpness`);
  }
  for (const id of bluntWeaponIds) {
    const block = weaponOverride.match(new RegExp(`item\\s+${id}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`))?.[1];
    assert.ok(block, `blunt weapon exists: ${id}`);
    assert.doesNotMatch(block, /Tags\s*=\s*[^,]*base:sharpenable/i, `${id} is not made sharpenable`);
  }
  const vanillaBackBlock = vanillaHotbarAttach.match(/local Back = \{([\s\S]*?)\n\}/)?.[1];
  const vanillaBackAttachments = vanillaBackBlock?.match(/attachments\s*=\s*\{([\s\S]*?)\n\s*\},/)?.[1];
  assert.ok(vanillaBackAttachments, "B42 vanilla Back hotbar attachment map exists");
  const backAttachmentNames = new Map(
    [...vanillaBackAttachments.matchAll(/^\s*([A-Za-z0-9_]+)\s*=\s*"([^"]+)"/gm)]
      .map(([, type, location]) => [type, location]),
  );
  const vanillaBackReplacements = vanillaHotbarAttach.match(/local BackReplacement = \{([\s\S]*?)\n\}/)?.[1];
  const backReplacementNames = new Map(
    [...(vanillaBackReplacements?.match(/replacement\s*=\s*\{([\s\S]*?)\n\s*\},/)?.[1] ?? "")
      .matchAll(/^\s*([A-Za-z0-9_]+)\s*=\s*"([^"]+)"/gm)]
      .map(([, type, location]) => [type, location]),
  );
  for (const [id, target] of Object.entries(weaponTargets)) {
    const block = weaponOverride.match(new RegExp(`item\\s+${id}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`))?.[1];
    assert.ok(block, `weapon item block exists: ${id}`);
    const propertyKeys = [...block.matchAll(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*=/gm)]
      .map(([, key]) => key.toLowerCase());
    assert.equal(new Set(propertyKeys).size, propertyKeys.length,
      `${id} has no duplicate item properties with conflicting active values`);
    assert.match(block, /ItemType\s*=\s*base:weapon\s*,/i, `${id} uses the B42 HandWeapon item type`);
    assert.doesNotMatch(block, /\bType\s*=\s*Weapon\b/i, `${id} has no legacy B41 item type`);
    assert.match(block, new RegExp(`Weight\\s*=\\s*${target.toFixed(2)}\\b`), `${id} weight target`);
    assert.match(block, new RegExp(`WeaponSprite\\s*=\\s*${id}\\b`, "i"), `${id} resolves its 3D weapon model`);
    assert.doesNotMatch(block, /\bWorldStaticModel\s*=/i,
      `${id} uses the B42 HandWeapon world attachment for its floor model`);
    assert.match(block, new RegExp(`Categories\\s*=\\s*${expectedCategories[id].replaceAll(";", "\\s*;\\s*")}\\s*,`, "i"),
      `${id} uses recognized B42 weapon categories`);
    for (const field of ["CriticalChance", "MinDamage", "MaxDamage", "MinRange", "MaxRange"]) {
      const value = block.match(new RegExp(`\\b${field}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)\\s*,`, "i"))?.[1];
      assert.ok(value !== undefined, `${id} has a numeric ${field}`);
      assert.ok(Number.isFinite(Number(value)), `${id} ${field} is finite`);
    }
    const minDamage = Number(block.match(/\bMinDamage\s*=\s*(-?\d+(?:\.\d+)?)\s*,/i)?.[1]);
    const maxDamage = Number(block.match(/\bMaxDamage\s*=\s*(-?\d+(?:\.\d+)?)\s*,/i)?.[1]);
    const minRange = Number(block.match(/\bMinRange\s*=\s*(-?\d+(?:\.\d+)?)\s*,/i)?.[1]);
    const maxRange = Number(block.match(/\bMaxRange\s*=\s*(-?\d+(?:\.\d+)?)\s*,/i)?.[1]);
    const wearChance = Number(block.match(/\bConditionLowerChanceOneIn\s*=\s*(\d+)\s*,/i)?.[1]);
    const conditionMax = Number(block.match(/\bConditionMax\s*=\s*(\d+)\s*,/i)?.[1]);
    assert.ok(Number.isInteger(wearChance) && wearChance > 0, `${id} has a positive integer wear chance`);
    assert.ok(Number.isInteger(conditionMax) && conditionMax > 0, `${id} has a positive condition maximum`);
    assert.ok(maxDamage >= minDamage, `${id} damage interval is ordered`);
    assert.ok(maxRange >= minRange, `${id} reach interval is ordered`);
    const attachmentType = block.match(/AttachmentType\s*=\s*([A-Za-z0-9_]+)\s*,/i)?.[1];
    assert.ok(attachmentType, `${id} has a body attachment category`);
    for (const location of [backAttachmentNames.get(attachmentType), backReplacementNames.get(attachmentType)].filter(Boolean)) {
      assert.ok(vanillaAttachedLocations.includes(`getOrCreateLocation("${location}")`),
        `${id} back attachment resolves to vanilla body location ${location}`);
    }
  }
  const collisionPeers = {
    macuahitultdemano: "Machete",
    hachadesilex: "HandAxe",
    hachadecobre: "HandAxe",
    hachaobsidiana: "HandAxe",
    espadamacuahuitl: "Katana",
    cuchillotecpal: "HuntingKnife",
    lanzateputzopilli: "SpearHuntingKnife",
    espadaezilacatzin: "Katana",
    lanzadenamor: "SpearHuntingKnife",
    espadaderosita: "Katana",
    masodeplebeyo: "BallPeenHammerForged",
    garrotedeguerrero: "ClubHammer",
    cuauhololli: "LargeBranch",
    bateconobsidiana: "BaseballBat",
    bateconsilex: "BaseballBat",
    armamaya: "MeatCleaver",
  };
  assert.deepEqual(Object.keys(collisionPeers).sort(), Object.keys(weaponTargets).sort(),
    "every custom weapon has a Build 42 collision equivalent");
  const effectiveWeaponLength = (block, id) => {
    const values = [...block.matchAll(/\bWeaponLength\s*=\s*(-?\d+(?:\.\d+)?)\s*,/gi)];
    const value = values.at(-1)?.[1];
    return value === undefined ? 0.4 : Number(value);
  };
  const collisionLengths = {};
  for (const [id, peerId] of Object.entries(collisionPeers)) {
    const customBlock = scriptBlock(weaponOverride, "item", id);
    const vanillaBlock = scriptBlock(vanillaWeaponScript, "item", peerId);
    assert.ok(customBlock, `${id} B42 combat definition exists`);
    assert.ok(vanillaBlock, `${id} vanilla collision peer exists: ${peerId}`);
    const actualLength = effectiveWeaponLength(customBlock, id);
    const vanillaLength = effectiveWeaponLength(vanillaBlock, peerId);
    assert.ok(Math.abs(actualLength - vanillaLength) < 0.0001,
      `${id} effective hit-bone collision length matches vanilla ${peerId}`);
    collisionLengths[id] = actualLength;
    const b41Block = scriptBlock(workshopWeaponScript, "item", id);
    assert.ok(b41Block, `${id} original B41 weapon definition exists`);
    for (const field of ["MinRange", "MaxRange", "MinAngle", "MaxAngle", "HitAngleMod",
      "MaxHitCount", "SwingAnim", "TwoHandWeapon", "WeaponSprite", "AttachmentType"]) {
      const valueOf = (block) => [...block.matchAll(new RegExp(
        `\\b${field}\\s*=\\s*([^,\\r\\n]+)`, "gi",
      ))].at(-1)?.[1].trim().toLowerCase() ?? null;
      assert.equal(valueOf(customBlock), valueOf(b41Block),
        `${id} keeps its original B41 ${field} design in B42`);
    }
  }
  assert.match(viewpointGearPreview,
    /function ViewpointInvAvatar:bind\(player\)[\s\S]*?self:setCharacter\(player\)/,
    "Viewpoint's equipment preview draws the actual player and its vanilla attachments");
  const copiedWeaponScript = fs.readFileSync(
    path.join(copiedMedia, "scripts/MexicanMeleeAncientWepons_armas.txt"),
    "utf8",
  );
  assert.equal(normalizeText(copiedWeaponScript), normalizeText(weaponOverride),
    "the local B42 shim carries the same weapon collision definitions as the bridge");
  const modelOverridePath = path.join(
    modRoot,
    "42/media/scripts/MexicanMeleeAncientWepons_modelos.txt",
  );
  const modelOverride = fs.readFileSync(modelOverridePath, "utf8");
  const copiedModels = fs.readFileSync(
    path.join(copiedMedia, "scripts/MexicanMeleeAncientWepons_modelos.txt"),
    "utf8",
  );
  assert.equal(normalizeText(copiedModels), normalizeText(modelOverride));
  const vanillaModelPeers = {
    hachadesilex: "HandAxe",
    hachadecobre: "HandAxe",
    hachaobsidiana: "HandAxe",
    cuchillotecpal: "HuntingKnife",
    macuahitultdemano: "Machete",
    armamaya: "Machete",
    lanzateputzopilli: "SpearCrafted",
    lanzadenamor: "SpearCrafted",
    espadamacuahuitl: "BaseballBat",
    bateconobsidiana: "BaseballBat",
    bateconsilex: "BaseballBat",
    espadaezilacatzin: "BaseballBat",
    espadaderosita: "BaseballBat",
    cuauhololli: "BaseballBat",
    masodeplebeyo: "LeadPipe",
    garrotedeguerrero: "LeadPipe",
  };
  for (const id of Object.keys(weaponTargets)) {
    const block = scriptBlock(modelOverride, "model", id);
    const b41Block = scriptBlock(workshopWeaponModels, "model", id);
    assert.ok(block, `3D model definition exists: ${id}`);
    assert.ok(b41Block, `original B41 3D model definition exists: ${id}`);
    assert.equal(block.match(/\bmesh\s*=\s*([^,]+),/i)?.[1].trim(),
      b41Block.match(/\bmesh\s*=\s*([^,]+),/i)?.[1].trim(),
      `${id} keeps the original B41 mesh`);
    assert.equal(block.match(/\btexture\s*=\s*([^,]+),/i)?.[1].trim(),
      b41Block.match(/\btexture\s*=\s*([^,]+),/i)?.[1].trim(),
      `${id} keeps the original B41 texture`);
    const vanillaPeer = scriptBlock(vanillaWeaponModels, "model", vanillaModelPeers[id]);
    assert.ok(vanillaPeer, `${id} vanilla held-model peer exists: ${vanillaModelPeers[id]}`);
    for (const attachmentId of ["world", "Bip01_Prop2"]) {
      const actual = attachmentTransform(block, attachmentId);
      const expected = attachmentTransform(vanillaPeer, attachmentId);
      for (const field of attachmentId === "world" ? ["rotate"] : ["offset", "rotate"]) {
        assert.ok(actual[field].every((value, index) =>
          Math.abs(value - expected[field][index]) < 0.0001),
        `${id} ${attachmentId} ${field} matches vanilla ${vanillaModelPeers[id]}`);
      }
    }
    assert.match(block, /attachment\s+world\s*\{[\s\S]*?offset\s*=[^,]+,[\s\S]*?rotate\s*=[^,]+,/,
      `${id} has a world/floor transform`);
    assert.match(block, /attachment\s+Bip01_Prop2\s*\{[\s\S]*?offset\s*=[^,]+,[\s\S]*?rotate\s*=[^,]+,/,
      `${id} has a held-weapon transform`);
    for (const attachmentId of ["world", "Bip01_Prop2"]) {
      const attachment = block.match(new RegExp(
        `attachment\\s+${attachmentId}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`,
      ))?.[1];
      const offset = attachment?.match(/offset\s*=\s*([^,]+),/i)?.[1]
        .trim().split(/\s+/).map(Number);
      const rotation = attachment?.match(/rotate\s*=\s*([^,]+),/i)?.[1]
        .trim().split(/\s+/).map(Number);
      assert.equal(offset?.length, 3, `${id} ${attachmentId} has a three-axis offset`);
      assert.equal(rotation?.length, 3, `${id} ${attachmentId} has a three-axis rotation`);
      assert.ok([...offset, ...rotation].every(Number.isFinite),
        `${id} ${attachmentId} transform values are finite`);
      assert.ok(offset.every((value) => Math.abs(value) <= 1),
        `${id} ${attachmentId} offset stays close to the model origin`);
    }
    const mesh = block.match(/mesh\s*=\s*([^,]+),/)?.[1].trim();
    const texture = block.match(/texture\s*=\s*([^,]+),/)?.[1].trim();
    const localMeshPath = mesh && path.join(modRoot, "42/media/models_x", `${mesh}.x`);
    const workshopMeshPath = mesh && path.join(workshopModRoot, "media/models_x", `${mesh}.x`);
    assert.ok(mesh && (fs.existsSync(localMeshPath) || fs.existsSync(workshopMeshPath)),
    `${id} mesh exists in the local override or subscribed Workshop assets`);
    const meshSource = fs.readFileSync(fs.existsSync(localMeshPath) ? localMeshPath : workshopMeshPath, "utf8");
    const bounds = xModelBounds(meshSource);
    const spans = bounds.map(([min, max]) => max - min);
    assert.ok(spans[1] > spans[0] && spans[1] > spans[2],
      `${id} mesh long axis follows the B42 positive-Y hand/world basis`);
    assert.ok(Math.max(...spans) < 1.5,
      `${id} mesh remains within a plausible one-meter weapon envelope`);
    assert.ok(bounds.flat().every((coordinate) => Math.abs(coordinate) < 1.5),
      `${id} mesh remains close enough to its attachment origin to render on the avatar`);
    assert.ok(bounds[1][1] > Math.abs(bounds[1][0]),
      `${id} weapon head extends from the grip in positive Y`);
    const texturePath = texture && path.join(workshopModRoot, "media/textures", `${texture}.png`);
    assert.ok(texturePath && fs.existsSync(texturePath),
      `${id} texture exists in the subscribed Workshop assets`);
    const textureBytes = fs.readFileSync(texturePath);
    assert.equal(textureBytes.toString("hex", 1, 4), "504e47", `${id} texture is a PNG`);
    assert.ok(textureBytes.readUInt32BE(16) > 0 && textureBytes.readUInt32BE(20) > 0,
      `${id} texture has nonzero dimensions`);
  }
  const axisFlipIds = [
    "armamaya", "cuchillotecpal", "hachadesilex", "hachaobsidiana",
    "macuahitultdemano", "bateconobsidiana", "bateconsilex",
    "espadamacuahuitl", "espadaezilacatzin", "lanzateputzopilli",
  ];
  const twoHandedWeaponIds = new Set([
    "espadamacuahuitl", "bateconobsidiana", "bateconsilex", "lanzateputzopilli",
    "espadaezilacatzin", "lanzadenamor", "espadaderosita", "cuauhololli",
  ]);
  for (const id of axisFlipIds) {
    const group = twoHandedWeaponIds.has(id) ? "2handed" : "1handed";
    const meshPath = path.join(modRoot, `42/media/models_x/weapons/${group}/${id}.x`);
    const meshSource = fs.readFileSync(meshPath, "utf8");
    const rootNodeMatrix = meshSource.match(
      /Frame RootNode\s*\{\s*FrameTransformMatrix\s*\{([^}]*)\}/,
    )?.[1];
    assert.ok(rootNodeMatrix, `${id} corrected root transform exists`);
    const matrixValues = [...rootNodeMatrix.matchAll(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)]
      .map(([value]) => Number(value));
    assert.equal(matrixValues.length, 16, `${id} root transform has 16 matrix values`);
    assert.deepEqual(matrixValues, [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      `${id} longitudinal mesh axis matches the B42 positive-Y weapon basis`);
    const copiedModel = path.join(shimRoot, "common/media/models_x/weapons", group, `${id}.x`);
    assert.equal(normalizeText(fs.readFileSync(copiedModel, "utf8")), normalizeText(meshSource),
      `${id} corrected mesh is installed into the local mirror`);
  }
  const hatIds = ["jaguar_mascara", "pantera_mascara", "aguila_mascara", "cuextecalt_casco", "zitla_casco", "tlacochcalcatl_casco"];
  const hatScript = fs.readFileSync(
    path.join(modRoot, "42/media/scripts/clothing/MexicanMeleeAncientWepons_clothing_hats.txt"),
    "utf8",
  );
  const modelNames = [...modelOverride.matchAll(/\bmodel\s+([A-Za-z0-9_]+)\s*\{/g)].map(([, name]) => name);
  assert.equal(new Set(modelNames).size, modelNames.length, "model script IDs are unique");
  for (const id of hatIds) {
    const block = hatScript.match(new RegExp(`item\\s+${id}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`))?.[1];
    assert.ok(block, `wearable hat item block exists: ${id}`);
    assert.match(block, new RegExp(`ItemType\\s*=\\s*base:clothing\\b`, "i"), `${id} uses B42 clothing type`);
    assert.match(block, new RegExp(`WorldStaticModel\\s*=\\s*${id}\\b`, "i"), `${id} uses a ground model`);
    const modelBlock = scriptBlock(modelOverride, "model", id);
    assert.ok(modelBlock, `${id} has a dedicated ground model definition`);
    const mesh = modelBlock.match(/mesh\s*=\s*([^,]+),/)?.[1].trim();
    const texture = modelBlock.match(/texture\s*=\s*([^,]+),/)?.[1].trim();
    assert.ok(mesh && [".x", ".fbx", ".glb"].some((extension) =>
      fs.existsSync(path.join(workshopModRoot, "media/models_x", `${mesh}${extension}`))),
    `${id} ground mesh exists`);
    assert.ok(texture && fs.existsSync(path.join(workshopModRoot, "media/textures", `${texture}.png`)),
      `${id} ground texture exists`);
  }
  let clothingGroundModelCount = 0;
  for (const [relativePath] of convertedItemScripts.filter(([relativePath]) =>
    relativePath.startsWith("clothing/"))) {
    const source = fs.readFileSync(path.join(modRoot, "42/media/scripts", relativePath), "utf8");
    for (const [, id, block] of source.matchAll(/\bitem\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\n\s*\}/g)) {
      const worldModel = block.match(/WorldStaticModel\s*=\s*([A-Za-z0-9_]+)\s*,/i)?.[1];
      assert.ok(worldModel, `${id} has a B42 dropped-clothing model`);
      const modelBlock = scriptBlock(modelOverride, "model", worldModel);
      assert.ok(modelBlock, `${id} points to a registered clothing ground model ${worldModel}`);
      const mesh = modelBlock.match(/mesh\s*=\s*([^,]+),/)?.[1].trim();
      const texture = modelBlock.match(/texture\s*=\s*([^,]+),/)?.[1].trim();
      assert.ok(mesh && [".x", ".fbx", ".glb"].some((extension) =>
        fs.existsSync(path.join(workshopModRoot, "media/models_x", `${mesh}${extension}`))),
      `${id} ground mesh exists`);
      assert.ok(texture && fs.existsSync(path.join(workshopModRoot, "media/textures", `${texture}.png`)),
        `${id} ground texture exists`);
      clothingGroundModelCount += 1;
    }
  }
  assert.equal(clothingGroundModelCount, 18, "every clothing item has a resolvable ground model");
  for (const script of [weaponOverride, ...convertedItemScripts.map(([relativePath]) =>
    fs.readFileSync(path.join(modRoot, "42/media/scripts", relativePath), "utf8"))]) {
    for (const [, id, block] of script.matchAll(/\bitem\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\n\s*\}/g)) {
      const worldModel = block.match(/WorldStaticModel\s*=\s*([A-Za-z0-9_]+)\s*,/i)?.[1];
      if (worldModel) assert.ok(scriptBlock(modelOverride, "model", worldModel),
        `${id} resolves WorldStaticModel ${worldModel}`);
    }
  }
  const clothingItemsRoot = path.join(copiedMedia, "clothing/clothingitems");
  const clothingXmlFiles = fs.readdirSync(clothingItemsRoot).filter((file) => file.endsWith(".xml"));
  assert.equal(clothingXmlFiles.length, 18, "all Workshop clothing definitions are present");
  const guidTable = fs.readFileSync(path.join(copiedMedia, "fileGuidTable.xml"), "utf8");
  const guidTableEntries = [...guidTable.matchAll(/<path>media\/clothing\/clothingItems\/([^<]+)<\/path>\s*<guid>([^<]+)<\/guid>/gi)];
  assert.equal(guidTableEntries.length, clothingXmlFiles.length, "B42 clothing fileGuidTable covers each clothing definition");
  const guidPaths = new Set(guidTableEntries.map(([, file]) => file.toLowerCase()));
  const guids = guidTableEntries.map(([, , guid]) => guid.toLowerCase());
  assert.equal(new Set(guids).size, guids.length, "clothing file GUIDs are unique");
  const outfitXml = fs.readFileSync(path.join(copiedMedia, "clothing/clothing.xml"), "utf8");
  const outfitOverride = fs.readFileSync(path.join(modRoot, "42/media/clothing/clothing.xml"), "utf8");
  assert.equal(outfitXml, outfitOverride, "B42 outfit name/GUID overlay is installed in the shim");
  const outfitNames = [...outfitXml.matchAll(/<m_Name>([^<]+)<\/m_Name>/gi)].map(([, name]) => name);
  const outfitGuids = [...outfitXml.matchAll(/<m_Guid>([^<]+)<\/m_Guid>/gi)].map(([, guid]) => guid.toLowerCase());
  assert.equal(outfitNames.length, 8);
  assert.equal(new Set(outfitNames).size, outfitNames.length, "outfit names are unique");
  assert.equal(new Set(outfitGuids).size, outfitGuids.length, "outfit GUIDs are unique");
  for (const [, itemGuid] of outfitXml.matchAll(/<itemGUID>([^<]+)<\/itemGUID>/gi)) {
    assert.ok(guids.includes(itemGuid.toLowerCase()), `outfit clothing GUID resolves: ${itemGuid}`);
  }
  assert.ok(outfitNames.includes("Guerrero_tlacochcalcatl"), "outfit case matches the B42 spawn and hair definitions");
  for (const filename of clothingXmlFiles) {
    const xml = fs.readFileSync(path.join(clothingItemsRoot, filename), "utf8");
    assert.ok(guidPaths.has(filename.toLowerCase()), `${filename} is registered in fileGuidTable.xml`);
    const guid = xml.match(/<m_GUID>([^<]+)<\/m_GUID>/i)?.[1]?.toLowerCase();
    assert.ok(guid && guids.includes(guid), `${filename} GUID resolves in fileGuidTable.xml`);
    for (const model of [...xml.matchAll(/<m_(?:Male|Female)Model>([^<]+)<\/m_(?:Male|Female)Model>/gi)].map(([, value]) => value.trim()).filter(Boolean)) {
      const modelBase = path.join(workshopModRoot, "media/models_x", model.replaceAll("\\", "/"));
      assert.ok(fs.existsSync(`${modelBase}.x`) || fs.existsSync(`${modelBase}.fbx`),
        `${filename} model path exists: ${model}`);
    }
    const textureChoices = xml.match(/<textureChoices>([^<]+)<\/textureChoices>/i)?.[1];
    assert.ok(textureChoices, `${filename} has texture choices`);
    for (const texture of textureChoices.split(";").map((entry) => entry.trim()).filter(Boolean)) {
      assert.ok(fs.existsSync(path.join(workshopModRoot, "media/textures", `${texture}.png`)),
        `${filename} texture exists: ${texture}`);
    }
  }
  const mediaInstaller = fs.readFileSync(
    path.join(shimRoot, "Install-MediaCopy.ps1"),
    "utf8",
  );
  assert.match(mediaInstaller, /MexicanMeleeAncientWepons_armas\.txt/);
  assert.match(mediaInstaller, /MexicanMeleeAncientWepons_reparado\.txt/);
  assert.match(mediaInstaller, /\$clothingOverrides = @\('clothing\.xml'\)/);
  assert.match(mediaInstaller, /Local clothing override copy verification failed/);
  assert.match(mediaInstaller, /MexicanMeleeAncientWepons_modelos\.txt/);
  for (const id of axisFlipIds) {
    const group = twoHandedWeaponIds.has(id) ? "2handed" : "1handed";
    assert.ok(mediaInstaller.includes(`'weapons\\${group}\\${id}.x'`),
      `installer overlays the corrected ${id} mesh`);
  }
  assert.match(mediaInstaller, /Local model override copy verification failed/);
  assert.match(mediaInstaller, /MexicanMeleeAncientWepons\.mazoquahololli/);
  assert.match(mediaInstaller, /MexicanMeleeAncientWepons\.cuauhololli/);
  assert.match(mediaInstaller, /ExpectedCount = 8/);
  assert.match(mediaInstaller, /RejectMarker = 'MexicanMeleeAncientWepons\.mazoquahololli'/);
  for (const [relativePath] of convertedItemScripts) {
    assert.ok(mediaInstaller.includes(relativePath.replaceAll("/", "\\")),
      `installer overlays B42 item script ${relativePath}`);
  }
  assert.match(mediaInstaller, /Copy-Item -LiteralPath \$override/);
  assert.match(mediaInstaller, /Final media path escapes the shim folder/);
  assert.match(mediaInstaller, /luaCompatibilityPatches/);
  for (const [marker, replacement] of [
    ["AttachedWeaponDefinitions.attachedWeaponCustomOutfit = {}", "AttachedWeaponDefinitions.attachedWeaponCustomOutfit = AttachedWeaponDefinitions.attachedWeaponCustomOutfit or {}"],
    ['"UpperRight_L"', '"UpperLeg_R"'],
    ["AttachedWeaponDefinitions.MexicanMeleeAncientWeponsknifeLowQualityLeftLeg = {", "AttachedWeaponDefinitions.MexicanMeleeAncientWeponsknifeLowQualityRightLeg = {"],
    ["AttachedWeaponDefinitions.MexicanMeleeAncientWeponsnightstick", "AttachedWeaponDefinitions.nightstick"],
    ["AttachedWeaponDefinitions.MexicanMeleeAncientWeponshammerBelt", "AttachedWeaponDefinitions.hammerBelt_Bandit"],
  ]) {
    assert.ok(mediaInstaller.includes(marker) && mediaInstaller.includes(replacement),
      `installer applies checked zombie-weapon distribution fix: ${marker}`);
  }
  const workshopOriginalDistributions = fs.readFileSync(
    path.join(workshopModRoot, "media/lua/server/items/MexicanMeleeAncientWepons_Distributions.lua"),
    "utf8",
  );
  let expectedInstalledDistributions = workshopOriginalDistributions;
  const installerDistributionPatches = [
    ["require 'Items/ProceduralDistributions'", "require 'Items/ProceduralDistributions'\n\nlocal distributionLists = ProceduralDistributions and ProceduralDistributions.list\nif distributionLists and not distributionLists.BedroomSideTable and distributionLists.BedroomSidetable then\n\tdistributionLists.BedroomSideTable = distributionLists.BedroomSidetable\nend"],
    ["MexicanMeleeAncientWepons.mazoquahololli", "MexicanMeleeAncientWepons.cuauhololli"],
    ["AttachedWeaponDefinitions.attachedWeaponCustomOutfit = {}", "AttachedWeaponDefinitions.attachedWeaponCustomOutfit = AttachedWeaponDefinitions.attachedWeaponCustomOutfit or {}"],
    ['"UpperRight_L"', '"UpperLeg_R"'],
    ["-- random knife (low quality weapon) in the right leg\r\nAttachedWeaponDefinitions.MexicanMeleeAncientWeponsknifeLowQualityLeftLeg = {", "-- random knife (low quality weapon) in the right leg\r\nAttachedWeaponDefinitions.MexicanMeleeAncientWeponsknifeLowQualityRightLeg = {"],
    ["AttachedWeaponDefinitions.MexicanMeleeAncientWeponsnightstick", "AttachedWeaponDefinitions.nightstick"],
    ["AttachedWeaponDefinitions.MexicanMeleeAncientWeponshammerBelt", "AttachedWeaponDefinitions.hammerBelt_Bandit"],
  ];
  const expectedPatchCounts = [1, 8, 1, 2, 1, 4, 1];
  for (const [[marker, replacement], expectedCount] of installerDistributionPatches.map((patch, index) => [patch, expectedPatchCounts[index]])) {
    const count = expectedInstalledDistributions.split(marker).length - 1;
    assert.equal(count, expectedCount, `Workshop source has expected distribution patch count for ${marker}`);
    expectedInstalledDistributions = expectedInstalledDistributions.replaceAll(marker, replacement);
  }
  expectedInstalledMexicanWeaponDistributions = expectedInstalledDistributions;
  const vanillaAction = fs.readFileSync(
    path.join(gameLuaRoot, "shared/Foraging/ISForageAction.lua"),
    "utf8",
  );
  const vanillaForageIcon = fs.readFileSync(
    path.join(gameLuaRoot, "client/Foraging/ISForageIcon.lua"),
    "utf8",
  );
  const vanillaForageSystem = fs.readFileSync(
    path.join(gameLuaRoot, "shared/Foraging/forageSystem.lua"),
    "utf8",
  );
  const workshopAction = fs.readFileSync(
    path.join(copiedMedia, "lua/client/Foraging/MexicanMeleeAncientWeponsBaseIcon.lua"),
    "utf8",
  );
  const workshopDistributions = fs.readFileSync(
    path.join(copiedMedia, "lua/server/items/MexicanMeleeAncientWepons_Distributions.lua"),
    "utf8",
  );
  assert.equal(normalizeText(workshopDistributions).trimEnd(),
    normalizeText(expectedInstalledMexicanWeaponDistributions).trimEnd(),
    "active local media contains the exact checked distribution patches applied to Workshop source");
  assert.doesNotMatch(workshopDistributions, /MexicanMeleeAncientWepons\.mazoquahololli/,
    "loot no longer references the undefined stale weapon ID");
  const workshopForageDefinitions = fs.readFileSync(
    path.join(copiedMedia, "lua/shared/Foraging/MexicanMeleeAncientWepons_forageDefinitions.lua"),
    "utf8",
  );
  const workshopDeathDistribution = fs.readFileSync(
    path.join(copiedMedia, "lua/server/MexicanMeleeAncientWepons_OnDeathDistribution.lua"),
    "utf8",
  );
  const workshopZombieDefinitions = fs.readFileSync(
    path.join(copiedMedia, "lua/shared/NPC's/MexicanMeleeAncientWepons_ZombieDefinition.lua"),
    "utf8",
  );
  const workshopHairDefinitions = fs.readFileSync(
    path.join(copiedMedia, "lua/shared/Definitions/MexicanMeleeAncientWepons_HairOutfitDefinitions.lua"),
    "utf8",
  );
  const sandboxOptions = fs.readFileSync(path.join(copiedMedia, "sandbox-options.txt"), "utf8");
  const sandboxTranslations = fs.readFileSync(
    path.join(copiedMedia, "lua/shared/Translate/EN/Sandbox_EN.txt"),
    "utf8",
  );
  const optionBlocks = [...sandboxOptions.matchAll(/option\s+([A-Za-z0-9_.]+)\s*=\s*\{([\s\S]*?)\n\s*\}/g)];
  assert.equal(optionBlocks.length, 8, "all eight spawn-rate sandbox options are defined");
  for (const [, optionId, optionBlock] of optionBlocks) {
    const [, moduleName, optionName] = optionId.match(/^([^.]+)\.(.+)$/) ?? [];
    assert.ok(moduleName && optionName, `sandbox option ID has one module: ${optionId}`);
    const translation = optionBlock.match(/translation\s*=\s*([^,]+),/)?.[1].trim();
    const page = optionBlock.match(/page\s*=\s*([^,]+),/)?.[1].trim();
    assert.ok(translation && sandboxTranslations.includes(`Sandbox_${translation} =`),
      `${optionId} has a B42 label translation`);
    assert.ok(sandboxTranslations.includes(`Sandbox_${page} =`), `${optionId} has a B42 page translation`);
    assert.match(workshopZombieDefinitions, new RegExp(`SandboxVars\\.${moduleName}\\.${optionName}\\b`),
      `${optionId} is read by its spawn definition`);
  }
  const spawnOutfits = [...workshopZombieDefinitions.matchAll(/name\s*=\s*"([^"]+)"/g)]
    .map(([, name]) => name);
  const hairOutfits = [...workshopHairDefinitions.matchAll(/cat\.outfit\s*=\s*"([^"]+)"/g)]
    .map(([, name]) => name);
  assert.deepEqual([...new Set(spawnOutfits)].sort(), [...outfitNames].sort(),
    "every B42 spawn outfit has one matching clothing outfit name");
  assert.deepEqual([...new Set(hairOutfits)].sort(), [...outfitNames].sort(),
    "every B42 hair definition matches a clothing outfit name");
  const localItemIds = new Set();
  for (const script of [weaponOverride, ...convertedItemScripts.map(([relativePath]) =>
    fs.readFileSync(path.join(modRoot, "42/media/scripts", relativePath), "utf8"))]) {
    for (const [, id] of script.matchAll(/\bitem\s+([A-Za-z0-9_]+)\s*\{/g)) localItemIds.add(id);
  }
  for (const [label, source] of [
    ["recipes", copiedRecipes],
    ["loot distributions", workshopDistributions],
    ["zombie death loot", workshopDeathDistribution],
    ["foraging definitions", workshopForageDefinitions],
  ]) {
    const uncommented = source.replace(/--[^\r\n]*/g, "");
    for (const [, itemId] of uncommented.matchAll(/MexicanMeleeAncientWepons\.([A-Za-z0-9_]+)/g)) {
      assert.ok(localItemIds.has(itemId), `${label} references a defined B42 item: ${itemId}`);
    }
  }
  assert.match(workshopForageDefinitions, /forageDefaultDefs = forageDefaultDefs or forageSystem\.defaultDefinitions/);
  assert.match(workshopForageDefinitions, /forageCategories = forageCategories or forageSystem\.categoryDefinitions/);
  assert.match(workshopForageDefinitions, /forageDefs = forageDefs or forageSystem\.forageDefinitions/);
  assert.match(workshopForageDefinitions, /if forageDefaultDefs and forageDefaultDefs\.defaultItemDef and not forageDefaultDefs\.defaultItemDef\.itemHands then/);
  assert.match(workshopForageDefinitions, /if forageDefaultDefs and forageDefaultDefs\.defaultItemDef and not forageDefaultDefs\.defaultItemDef\.weaponHands then/);
  const bedroomAlias = workshopDistributions.indexOf("distributionLists.BedroomSideTable = distributionLists.BedroomSidetable");
  const firstBedroomUse = workshopDistributions.indexOf('ProceduralDistributions["list"]["BedroomSideTable"]');
  assert.ok(bedroomAlias >= 0 && firstBedroomUse > bedroomAlias, "B42 renamed loot list is aliased before Workshop insertion");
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
  assert.match(vanillaForageIcon, /ISForageAction:new\(self\.character, self\.iconID, itemDataList, targetContainer, self\.itemType\)/,
    "native right-click forage passes its character using the B42 action signature");
  assert.match(workshopAction, /function ISForageAction:new\(_forageIcon, _targetContainer, _discardItems\)/);
  assert.match(workshopAction, /forageSystem\.giveItemXP\(/);
  assert.match(workshopAction, /addOrDropItems\(self\.character, self\.targetContainer, self\.forageIcon\.itemList, self\.discardItems\)/);
  assert.match(vanillaForageSystem, /function forageSystem\.addOrDropItems\(_character, _inventory, _items\)/);
  assert.doesNotMatch(vanillaForageSystem, /^[ \t]*function forageSystem\.giveItemXP\(/m);
  assert.match(actionAdapter, /ISForageAction\.forage = nil/);
  assert.match(actionAdapter, /local function b42New\(self, character, iconID, itemDataList, targetContainer, itemType\)/);
  assert.match(actionAdapter, /ISBaseTimedAction\.new\(self, character\)/);
  assert.doesNotMatch(actionAdapter, /local b42New = action and action\.new/,
    "the bridge must remain correct when the legacy Workshop action loaded first");
  assert.match(vanillaForageSystem, /triggerEvent\("preAddCatDefs", forageSystem\)/);
  assert.match(vanillaForageSystem, /triggerEvent\("preAddItemDefs", forageSystem\)/);
  assert.match(vanillaForageSystem, /function forageSystem\.getPerkLevel\(_character, _itemDef\)/);
  assert.match(workshopDistributions, /require ['"]Items\/ProceduralDistributions['"]/);
  assert.match(workshopDistributions, /attachedWeaponCustomOutfit = AttachedWeaponDefinitions\.attachedWeaponCustomOutfit or \{\}/,
    "the mod must extend the vanilla outfit table instead of clearing it");
  assert.doesNotMatch(workshopDistributions, /MexicanMeleeAncientWepons(?:nightstick|hammerBelt)/,
    "zombie outfit lists must not contain references to undefined custom definitions");
  assert.doesNotMatch(workshopDistributions, /UpperRight_L/,
    "right-leg zombie weapons must use the valid B42 upper-leg blood location");
  const attachedWeaponLocations = [...workshopDistributions.matchAll(/weaponLocation\s*=\s*\{([^}]*)\}/g)]
    .flatMap(([, locations]) => [...locations.matchAll(/"([^"]+)"/g)].map(([, location]) => location));
  assert.ok(attachedWeaponLocations.length > 0, "mod defines zombie attached-weapon locations");
  for (const location of attachedWeaponLocations) {
    assert.ok(vanillaAttachedLocations.includes(`getOrCreateLocation("${location}")`),
      `zombie weapon location resolves to a B42 attachment: ${location}`);
  }
  assert.match(vanillaAttachedWeaponDefinitions, /AttachedWeaponDefinitions\.attachedWeaponCustomOutfit\.Bandit_Early =/);
  assert.match(vanillaAttachedWeaponDefinitions, /AttachedWeaponDefinitions\.weaponInStomach =/);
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

  const distributionListNames = [...new Set(
    [...workshopDistributions.matchAll(/ProceduralDistributions\["list"\]\["([^"]+)"\]/g)]
      .map((match) => match[1] === "BedroomSideTable" ? "BedroomSidetable" : match[1]),
  )];
  const distributionTables = distributionListNames
    .map((name) => `[${JSON.stringify(name)}] = { items = {} }`)
    .join(", ");
  const collisionProfilesLua = Object.entries(collisionLengths)
    .map(([id, weaponLength]) => {
      const block = scriptBlock(weaponOverride, "item", id);
      const maxRange = Number(block.match(/\bMaxRange\s*=\s*(-?\d+(?:\.\d+)?)\s*,/i)?.[1]);
      const minAngle = Number(block.match(/\bMinAngle\s*=\s*(-?\d+(?:\.\d+)?)\s*,/i)?.[1]);
      return `  ${id} = { weaponLength = ${weaponLength}, maxRange = ${maxRange}, minAngle = ${minAngle} },`;
    })
    .join("\n");
  const prelude = String.raw`
require = function() return true end
ISBaseIcon = {
  derive = function(_, name)
    local class = { Type = name }
    class.__index = class
    return class
  end,
}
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
ItemType = { WEAPON = {} }
CONTRACT_TRACES = {}
print = function(...) CONTRACT_TRACES[#CONTRACT_TRACES + 1] = table.concat({...}, " ") end
local sharpenableItems = {
  macuahitultdemano = true, hachadesilex = true, hachadecobre = true,
  hachaobsidiana = true, espadamacuahuitl = true, cuchillotecpal = true,
  lanzateputzopilli = true, espadaezilacatzin = true, lanzadenamor = true,
  espadaderosita = true, armamaya = true,
}
local collisionProfiles = {
${collisionProfilesLua}
}
local function tagsFor(id)
  local values = {}
  if sharpenableItems[id] then
    values[1] = { toString = function() return "base:sharpenable" end }
  end
  return { iterator = function()
    local index = 0
    return {
      hasNext = function() return index < #values end,
      next = function() index = index + 1; return values[index] end,
    }
  end }
end
ScriptManager = {
  instance = {
    FindItem = function(_, fullType)
      local id = fullType:match("%.([^.]+)$")
      local collision = collisionProfiles[id]
      return {
        weaponLength = collision.weaponLength,
        isItemType = function(_, itemType) return itemType == ItemType.WEAPON end,
        getWorldStaticModel = function() return id end,
        getWeaponSprite = function() return id end,
        getMaxRange = function() return collision.maxRange end,
        getMinAngle = function() return collision.minAngle end,
        getTags = function() return tagsFor(id) end,
      }
    end,
    getModelScript = function(_, modelId)
      return {
        getMeshName = function() return "weapons/contract/" .. modelId end,
        getTextureName = function() return "weapons/contract/" .. modelId end,
        getAttachmentById = function() return {} end,
      }
    end,
  },
}
scavenges = {}
ProceduralDistributions = { list = { ${distributionTables} } }
local nativeNew = function(_, character) return { character = character, marker = "B42-new" } end
local nativeStart = function() return "B42-start" end
local nativePerform = function() return "B42-perform" end
local nativeComplete = function() return "B42-complete" end
ISForageAction = {
  new = nativeNew, start = nativeStart,
  perform = nativePerform, complete = nativeComplete,
  getDuration = function(self) return self.character:isTimedActionInstant() and 1 or 50 end,
}
ISForageAction.__index = ISForageAction
CONTRACT_NATIVE = { nativeNew, nativeStart, nativePerform, nativeComplete }
ISBaseTimedAction = {
  new = function(class, character)
    return setmetatable({ character = character }, class)
  end,
}
local forageIcon = { zoneData = { marker = "zone" } }
CONTRACT_FORAGE_ICON = forageIcon
CONTRACT_MANAGER = { forageIcons = { ["pin-id"] = forageIcon } }
ISSearchManager = { getManager = function(character) return CONTRACT_MANAGER end }
isServer = function() return false end
CONTRACT_FORAGE_SQUARE = { marker = "target-square" }
getCell = function()
  return { getGridSquare = function() return CONTRACT_FORAGE_SQUARE end }
end
luautils = { walkAdj = function(character, square)
  assert(character ~= nil and square == CONTRACT_FORAGE_SQUARE)
  return true
end }
instanceof = function() return false end
ISTimedActionQueue = { add = function(action) CONTRACT_QUEUED_ACTION = action end }
forageSystem = {
  defaultDefinitions = {},
  categoryDefinitions = {},
  forageDefinitions = {},
  itemDefs = { ["Base.Stone"] = { marker = "definition" } },
  zoneDefinitions = { DeepForest = {}, ForagingNav = {} },
}
`;

  const assertions = String.raw`
assert(forageDefaultDefs == forageSystem.defaultDefinitions)
assert(forageCategories == forageSystem.categoryDefinitions)
assert(forageDefs == forageSystem.forageDefinitions)
assert(ChilaSedaMexicanArmoryB42TraceEnabled == true)
assert(#Events.preAddCatDefs.callbacks == 1)
assert(#Events.preAddItemDefs.callbacks == 1)
assert(#Events.OnGameBoot.callbacks == 3)
assert(ProceduralDistributions.list.BedroomSideTable == ProceduralDistributions.list.BedroomSidetable)
assert(AttachedWeaponDefinitions.attachedWeaponCustomOutfit.Bandit_Early ~= nil,
  "Mexican zombie distributions must preserve vanilla staged Bandit outfits")
assert(AttachedWeaponDefinitions.attachedWeaponCustomOutfit.Bandit_Mid ~= nil)
assert(AttachedWeaponDefinitions.attachedWeaponCustomOutfit.Bandit_Late ~= nil)
assert(AttachedWeaponDefinitions.weaponInStomach ~= nil,
  "Mexican zombie distributions must preserve vanilla attached-weapon definitions")
assert(AttachedWeaponDefinitions.nightstick ~= nil and AttachedWeaponDefinitions.hammerBelt_Bandit ~= nil,
  "custom outfits must reference real vanilla definitions rather than nil sparse-array entries")
assert(#AttachedWeaponDefinitions.attachedWeaponCustomOutfit.Bandit.weapons == 5,
  "Bandit weapon list must retain all five non-nil definitions")
assert(#AttachedWeaponDefinitions.attachedWeaponCustomOutfit.PrivateMilitia.weapons == 2)
assert(#AttachedWeaponDefinitions.attachedWeaponCustomOutfit.Police.weapons == 1)
assert(#AttachedWeaponDefinitions.attachedWeaponCustomOutfit.PoliceState.weapons == 1)
assert(#AttachedWeaponDefinitions.attachedWeaponCustomOutfit.PoliceRiot.weapons == 1)
assert(#AttachedWeaponDefinitions.attachedWeaponCustomOutfit.HockeyPsycho.weapons == 1)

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

for _, callback in ipairs(Events.OnGameBoot.callbacks) do callback() end
local resolvedWeaponModels = 0
for _, message in ipairs(CONTRACT_TRACES) do
  if message:find("weapon model result=ready item=", 1, true) then resolvedWeaponModels = resolvedWeaponModels + 1 end
end
assert(resolvedWeaponModels == 16)
local resolvedWeaponCollisionProfiles = 0
for _, message in ipairs(CONTRACT_TRACES) do
  if message:find("weapon collision result=ready item=", 1, true) then
    resolvedWeaponCollisionProfiles = resolvedWeaponCollisionProfiles + 1
  end
end
assert(resolvedWeaponCollisionProfiles == 16,
  "runtime weapon audit resolves hit collision length, reach, and angle for all 16 weapons")
local modelAuditReady = false
local sharpenAuditReady = false
for _, message in ipairs(CONTRACT_TRACES) do
  if message:find("weapon model audit result=ready count=16", 1, true) then modelAuditReady = true end
  if message:find("weapon sharpen audit result=ready eligible=11 blunt=5 tag=base:sharpenable", 1, true) then
    sharpenAuditReady = true
  end
end
assert(modelAuditReady)
assert(sharpenAuditReady, "runtime tag audit verifies 11 sharp and 5 blunt weapons via ItemScript tags")
local zombieAttachmentAuditReady = false
for _, message in ipairs(CONTRACT_TRACES) do
  if message:find("zombie attached-weapon audit result=ready vanilla=Bandit_Early/Mid/Late custom=6 entries=11", 1, true) then
    zombieAttachmentAuditReady = true
  end
end
assert(zombieAttachmentAuditReady,
  "runtime zombie attachment audit preserves vanilla staged Bandits and resolves every custom outfit entry")
assert(ISForageAction.new ~= CONTRACT_WORKSHOP_NEW,
  "the B42 action constructor must replace the legacy Workshop constructor after load")
assert(ISForageAction.start ~= CONTRACT_WORKSHOP_START,
  "the B42 action start method must replace the legacy Workshop method after load")
assert(ISForageAction.forage == nil, "the legacy forage method must be removed")
assert(ISForageAction.perform == CONTRACT_NATIVE[3], "B42 perform must be preserved")
assert(ISForageAction.complete == CONTRACT_NATIVE[4], "B42 complete must be preserved")
local expectedCharacter = { marker = "player", isTimedActionInstant = function() return false end }
local itemData = { { type = "Base.Stone" } }
local targetContainer = { marker = "backpack" }
targetContainer.isItemAllowed = function() return true end
local restoredAction = ISForageAction:new(expectedCharacter, "pin-id", itemData, targetContainer, "Base.Stone")
assert(restoredAction.character == expectedCharacter, "B42's player must survive the legacy override")
assert(restoredAction.iconID == "pin-id", "B42 forage pin ID must be preserved")
assert(restoredAction.itemDataList == itemData, "B42 item data must be preserved")
assert(restoredAction.targetContainer == targetContainer, "the selected backpack must be preserved")
assert(restoredAction.itemType == "Base.Stone", "the forage item type must be preserved")
assert(restoredAction.itemDef == forageSystem.itemDefs["Base.Stone"], "the B42 item definition must be resolved")
assert(restoredAction.manager == CONTRACT_MANAGER, "the action must retain the active search manager")
assert(restoredAction.forageIcon == CONTRACT_FORAGE_ICON, "the action must resolve the active forage icon")
assert(restoredAction.zoneData == CONTRACT_FORAGE_ICON.zoneData, "the action must retain the active forage zone")
assert(restoredAction.maxTime == 50 and restoredAction.currentTime == 0,
  "the native B42 action duration must be initialized")
local pickedItem = { getFullType = function() return "Base.Stone" end }
local rightClickIcon = {
  character = expectedCharacter,
  player = 0,
  iconID = "pin-id",
  itemType = "Base.Stone",
  itemObj = pickedItem,
  itemList = {
    size = function() return 1 end,
    get = function(_, index) assert(index == 0); return pickedItem end,
  },
  xCoord = 10,
  yCoord = 20,
  zCoord = 0,
  getIsSeen = function() return true end,
  getAlpha = function() return 1 end,
}
ISForageIcon.doForage(rightClickIcon, 0, 0, nil, targetContainer)
assert(CONTRACT_QUEUED_ACTION ~= nil, "native right-click must enqueue the forage action")
assert(CONTRACT_QUEUED_ACTION.character == expectedCharacter,
  "native right-click must enqueue with Jill as the action character")
assert(CONTRACT_QUEUED_ACTION.targetContainer == targetContainer,
  "native right-click must preserve the selected backpack as the destination")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "mexican-armory-b42-"));
  try {
    const harness = path.join(modRoot, "tests/MexicanArmoryB42KahluaContract.java");
    const fixturePath = path.join(tempDir, "MexicanArmoryB42Fixture.lua");
    const runChunk = (name, source) => `local chunkOk, chunkError = pcall(function()\n${source}\nend)\nif not chunkOk then error(${JSON.stringify(`${name}: `)} .. tostring(chunkError)) end`;
    const fixture = [
      runChunk("prelude", prelude),
      runChunk("Workshop forage definitions", workshopForageDefinitions),
      runChunk("B42 forage bridge", bootstrapLua),
      runChunk("Workshop legacy forage action loaded first", `${workshopAction}\nCONTRACT_WORKSHOP_NEW = ISForageAction.new\nCONTRACT_WORKSHOP_START = ISForageAction.start`),
      runChunk("forage action bridge", actionLua),
      runChunk("vanilla right-click forage icon", vanillaForageIcon),
      runChunk("vanilla attached weapon definitions", vanillaAttachedWeaponDefinitions),
      runChunk("Workshop distributions", workshopDistributions),
      runChunk("B42 distribution bridge", distributionLua),
      `local contractOk, contractError = pcall(function()\n${assertions}\nend)\nCONTRACT_RESULT = contractOk\nCONTRACT_ERROR = contractError and tostring(contractError) or ""\nCONTRACT_DIAGNOSTICS = "B42 forage defaults, zombie attachment distributions, zones, and native client action restoration verified"`,
    ].join("\n");
    fs.writeFileSync(
      fixturePath,
      fixture,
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
