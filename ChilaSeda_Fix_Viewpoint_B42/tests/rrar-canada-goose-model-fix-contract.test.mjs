import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const workshopMod = process.env.PZ_RRAR_WORKSHOP_MOD
  ?? "J:/SteamLibrary/steamapps/workshop/content/108600/3819478254/mods/RRAR/42";
const luaPath = path.join(
  modRoot,
  "42/media/lua/shared/zzzzzzzzzzzzzzzzzzzz_ChilaSeda_RRARCanadaGooseModelFix.lua",
);
const modelsPath = path.join(
  modRoot,
  "42/media/scripts/chilaseda_rrar_canadagoose_viewpoint_models.txt",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("Canada goose live models use complete RRAR goose meshes, Canadian textures, and matching rigs", () => {
  const lua = fs.readFileSync(luaPath, "utf8");
  const modelScripts = fs.readFileSync(modelsPath, "utf8");
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const rraraDefinitions = fs.readFileSync(
    path.join(workshopMod, "media/lua/shared/RRARCanadaGooseDefinitions783.lua"),
    "utf8",
  );
  const rraraModels = fs.readFileSync(
    path.join(workshopMod, "media/scripts/rrar_canadagoose_models783.txt"),
    "utf8",
  );
  const upstreamModels = fs.readFileSync(
    path.join(workshopMod, "media/scripts/amr321_bird_models.txt"),
    "utf8",
  );

  const loadOrder = modInfo.match(/^loadModAfter=(.+)$/m)?.[1]?.split(",") ?? [];
  assert.ok(loadOrder.includes("AnimalRemasterApproved"), "local model remap loads after RRAR");
  assert.match(lua, /require,\s*"RRARCanadaGooseDefinitions783"/);
  assert.match(lua, /AnimalDefinitions\.animals\[row\.type\]/);
  assert.match(lua, /definition\.bodyModel\s*=\s*replacement/);
  assert.match(lua, /result=fallback/);

  const roles = [
    {
      role: "Gander",
      old: "RRARCanadaGoose783_Gander_Model",
      model: "ChilaSeda_RRARCanadaGoose_Gander_Model",
      mesh: "AMR321_Goose_Embden_Gander",
      texture: "RRARCanadaGoose783_Gander",
      rig: "AMR321_Greylag_Gander_Rig",
      scale: "0.97",
    },
    {
      role: "Goose",
      old: "RRARCanadaGoose783_Goose_Model",
      model: "ChilaSeda_RRARCanadaGoose_Goose_Model",
      mesh: "AMR321_Goose_Embden_Goose",
      texture: "RRARCanadaGoose783_Goose",
      rig: "AMR321_Greylag_Goose_Rig",
      scale: "0.91",
    },
    {
      role: "Gosling",
      old: "RRARCanadaGoose783_Gosling_Model",
      model: "ChilaSeda_RRARCanadaGoose_Gosling_Model",
      mesh: "AMR321_Goose_Embden_Gosling",
      texture: "RRARCanadaGoose783_Gosling",
      rig: "AMR321_Gosling_Rig",
      scale: "1",
    },
  ];

  for (const role of roles) {
    const modelStart = modelScripts.indexOf(`model ${role.model} {`);
    assert.notEqual(modelStart, -1, `${role.model} is registered`);
    const modelEnd = modelScripts.indexOf("\n}", modelStart);
    const block = modelScripts.slice(modelStart, modelEnd);
    assert.ok(block.includes(`mesh = Skinned/${role.mesh}`), `${role.role} full mesh is reused`);
    assert.ok(block.includes(`texture = Body/${role.texture}`), `${role.role} keeps Canada texture`);
    assert.ok(block.includes(`animationsMesh = ${role.rig}`), `${role.role} uses matching rig`);
    assert.ok(block.includes(`scale = ${role.scale}`), `${role.role} preserves intended size`);
    assert.ok(block.includes("bone = Bip01_Head"), `${role.role} keeps the head attachment bone`);
    assert.ok(
      upstreamModels.includes(`mesh = Skinned/${role.mesh}`),
      `${role.role} reference mesh is already used by RRAR's Embden model`,
    );
    assert.ok(
      fs.existsSync(path.join(workshopMod, `media/models_X/Skinned/${role.mesh}.x`)),
      `${role.role} reference mesh exists in RRAR`,
    );
    assert.ok(
      fs.existsSync(path.join(workshopMod, `media/textures/Body/${role.texture}.png`)),
      `${role.role} Canada texture exists in RRAR`,
    );
    assert.ok(rraraModels.includes(`model ${role.old} {`), `${role.role} original model is identified`);
    assert.ok(rraraDefinitions.includes(`a.bodyModel=asset.."_Model"`), "RRAR assigns the remapped field");
  }

  assert.match(
    rraraModels,
    /model RRARCanadaGoose783_Gander_Model\s*\{[\s\S]*?animationsMesh = AMR321_Greylag_Goose_Rig/,
    "upstream gander model uses the goose rig instead of the matching gander rig",
  );

  const prelude = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
local family = { rows = {
    { type = "rrar_canadagoose_gander", role = "gander" },
    { type = "rrar_canadagoose_goose", role = "goose" },
    { type = "rrar_canadagoose_gosling", role = "gosling" },
} }
AnimalDefinitions = { animals = {
    rrar_canadagoose_gander = { bodyModel = "RRARCanadaGoose783_Gander_Model", bodyModelHeadless = "keep-gander-headless", bodyModelSkel = "keep-gander-skeleton" },
    rrar_canadagoose_goose = { bodyModel = "RRARCanadaGoose783_Goose_Model", bodyModelHeadless = "keep-goose-headless", bodyModelSkel = "keep-goose-skeleton" },
    rrar_canadagoose_gosling = { bodyModel = "RRARCanadaGoose783_Gosling_Model", bodyModelHeadless = "keep-gosling-headless", bodyModelSkel = "keep-gosling-skeleton" },
} }
require = function(name)
    assert(name == "RRARCanadaGooseDefinitions783", "only RRAR Canada goose definitions are required")
    return family
end
`;
  const checks = String.raw`
local animals = AnimalDefinitions.animals
assert(animals.rrar_canadagoose_gander.bodyModel == "ChilaSeda_RRARCanadaGoose_Gander_Model")
assert(animals.rrar_canadagoose_goose.bodyModel == "ChilaSeda_RRARCanadaGoose_Goose_Model")
assert(animals.rrar_canadagoose_gosling.bodyModel == "ChilaSeda_RRARCanadaGoose_Gosling_Model")
assert(animals.rrar_canadagoose_gander.bodyModelHeadless == "keep-gander-headless")
assert(animals.rrar_canadagoose_goose.bodyModelHeadless == "keep-goose-headless")
assert(animals.rrar_canadagoose_gosling.bodyModelHeadless == "keep-gosling-headless")
assert(animals.rrar_canadagoose_gander.bodyModelSkel == "keep-gander-skeleton")
assert(animals.rrar_canadagoose_goose.bodyModelSkel == "keep-goose-skeleton")
assert(animals.rrar_canadagoose_gosling.bodyModelSkel == "keep-gosling-skeleton")
assert(#logs == 3, "one bounded applied trace is emitted per Canada goose role")
for index, role in ipairs({"gander", "goose", "gosling"}) do
    assert(logs[index]:find("result=applied", 1, true))
    assert(logs[index]:find("rrar_canadagoose_" .. role, 1, true))
end
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "rrar-canada-goose-model-fix-"));
  try {
    const contractPath = path.join(tempDir, "rrar-canada-goose-model-fix.lua");
    fs.writeFileSync(contractPath, prelude + lua + checks, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", gameJar, "-d", tempDir,
      path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java"),
    ]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`,
      "LuaCompileContract", contractPath,
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
