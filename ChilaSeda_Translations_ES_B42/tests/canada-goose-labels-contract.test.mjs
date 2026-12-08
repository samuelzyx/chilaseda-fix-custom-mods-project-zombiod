import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const scriptPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_RRARCanadaGooseLabels.lua");
const translationsPath = path.join(modRoot, "42/media/lua/shared/Translate/ES/IG_UI.json");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("Canada goose labels use the local Spanish translations instead of RRAR English literals", () => {
  const translations = JSON.parse(fs.readFileSync(translationsPath, "utf8"));
  const source = fs.readFileSync(scriptPath, "utf8");
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /^modversion=1\.5\.19$/m);
  assert.match(modInfo, /loadModAfter=.*AnimalRemasterApproved/);
  assert.ok(translations.IGUI_AnimalType_Global_rrar_canadagoose);
  assert.ok(translations.IGUI_AnimalType_rrar_canadagoose_goose);
  assert.match(source, /captions\.types\[row\.type\] = label/);
  assert.match(source, /labels\.roles\[row\.type\] =/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);

  const prelude = `
local typeId = "rrar_canadagoose_goose"
local family = { rows = { { type = typeId, stage = "Goose" } } }
local captions = { types = { [typeId] = "Goose - Canada Goose" } }
local labels = { roles = { [typeId] = { species = "Goose" } },
    info = function() return { species = "vanilla" } end }
local translations = {
    IGUI_AnimalType_Global_rrar_canadagoose = "Ganso canadiense",
    IGUI_Breed_rrar_canadagoose = "Canadiense",
    IGUI_AnimalType_rrar_canadagoose_goose = "Ganso canadiense hembra",
}
getText = function(key) return translations[key] or key end
print = function() end
require = function(name)
    if name == "RRARCanadaGooseDefinitions783" then return family end
    if name == "AMRAnimalLabels617" then return captions end
    if name == "RRARAnimalLabels753" then return labels end
    error("unexpected module " .. tostring(name))
end
`;
  const checks = `
assert(captions.types[typeId] == "Ganso canadiense hembra", "caption uses translated animal type")
assert(labels.roles[typeId].species == "Ganso canadiense", "species is Canada goose")
assert(labels.info({ getAnimalType = function() return typeId end }).title == "Ganso canadiense hembra",
    "info panel title uses translated animal type")
local other = labels.info({ getAnimalType = function() return "other" end })
assert(other.species == "vanilla", "other animal labels preserve the original handler")
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "canada-goose-labels-"));
  try {
    const contractPath = path.join(tempDir, "canada-goose-labels.lua");
    fs.writeFileSync(contractPath, prelude + source + checks, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir,
      path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java")]);
    const output = execFileSync(path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
