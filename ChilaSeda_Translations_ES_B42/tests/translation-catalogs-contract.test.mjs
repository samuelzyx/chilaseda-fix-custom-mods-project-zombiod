import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const translateRoot = path.join(modRoot, "42/media/lua/shared/Translate/ES");
const manifest = JSON.parse(
  fs.readFileSync(path.join(modRoot, "tests/translation-catalogs-manifest.json"), "utf8"),
);
const catalogPath = catalog => path.join(translateRoot, `${catalog}.json`);

function duplicateKeys(text) {
  const seen = new Set();
  const duplicates = new Set();
  for (const match of text.matchAll(/^\s*"((?:[^"\\]|\\.)+)"\s*:/gm)) {
    const key = JSON.parse(`"${match[1]}"`);
    if (seen.has(key)) duplicates.add(key);
    seen.add(key);
  }
  return [...duplicates];
}

test("all audited translation catalogs parse and contain no duplicate keys", () => {
  for (const [catalog, keys] of Object.entries(manifest)) {
    const file = catalogPath(catalog);
    const text = fs.readFileSync(file, "utf8");
    assert.ok(!text.startsWith("\uFEFF"), `${catalog} must be UTF-8 without a BOM`);
    const values = JSON.parse(text);
    assert.deepEqual(duplicateKeys(text), [], `${catalog} has duplicate keys`);
    for (const key of keys) {
      assert.equal(typeof values[key], "string", `${catalog} is missing ${key}`);
      assert.ok(values[key].trim(), `${catalog}/${key} must not be empty`);
    }
  }
});

test("Viewpoint search focus translates the CraftStones category", () => {
  const catalogText = fs.readFileSync(catalogPath("IG_UI"), "utf8");
  const catalog = JSON.parse(catalogText);
  assert.deepEqual(duplicateKeys(catalogText), [], "IG_UI.json has no duplicate keys");
  assert.equal(catalog.IGUI_SearchMode_Categories_CraftStones, "Piedras para fabricar");
});

test("Spanish translation values use no accented vowels", () => {
  const roots = [
    translateRoot,
    path.join(modRoot, "TraduccionesManuales"),
  ];
  const filesUnder = root => fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) return filesUnder(file);
    return [".json", ".txt"].includes(path.extname(entry.name)) ? [file] : [];
  });
  const files = roots.flatMap(filesUnder);
  for (const file of files) {
    const bytes = fs.readFileSync(file);
    const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    assert.ok(!source.includes("�"), `${path.basename(file)} contains a replacement character`);
    if (path.basename(file) === "ItemName.json") {
      assert.doesNotMatch(source, /\\u[0-9a-f]{4}/i, "ItemName.json should use literal UTF-8 characters");
    }
    if (file.endsWith(".json")) {
      assert.deepEqual(duplicateKeys(source), [], `${path.basename(file)} has duplicate keys`);
      for (const [key, value] of Object.entries(JSON.parse(source))) {
        if (typeof value === "string") {
          assert.doesNotMatch(value, /[áéíóúÁÉÍÓÚ]/, `${path.basename(file)}:${key}`);
        }
      }
    } else {
      for (const [index, line] of source.split(/\r?\n/).entries()) {
        const value = line.match(/=\s*"([^"]*)"/)?.[1];
        if (value !== undefined) {
          assert.doesNotMatch(value, /[áéíóúÁÉÍÓÚ]/, `${path.basename(file)}:${index + 1}`);
        }
      }
    }
  }
});

test("catalog coverage and corrected English labels are present", () => {
  const igUi = JSON.parse(fs.readFileSync(catalogPath("IG_UI"), "utf8"));
  const ui = JSON.parse(fs.readFileSync(catalogPath("UI"), "utf8"));
  const contextMenu = JSON.parse(fs.readFileSync(catalogPath("ContextMenu"), "utf8"));
  const evolvedRecipeNames = JSON.parse(fs.readFileSync(catalogPath("EvolvedRecipeName"), "utf8"));
  const language = JSON.parse(fs.readFileSync(catalogPath("language"), "utf8"));
  assert.equal(igUi.IGUI_SNT_DR_Yes, "Si");
  assert.equal(igUi.IGUI_VehicleName86fordE150slide, "'86 Ford Econoline E-150 con puerta corrediza");
  assert.equal(ui.UI_equipment_options_clean_header, "Encabezado limpio");
  assert.equal(contextMenu.ContextMenu_MinimalDisplayBars_menu, "Menu");
    assert.equal(evolvedRecipeNames["EvolvedRecipeName_Base.Thistle"], "Cardo");
  assert.equal(language.language_name, "Español");
});

test("Animal Remaster Canada goose egg has a Spanish ItemName entry", () => {
  const itemNames = JSON.parse(fs.readFileSync(catalogPath("ItemName"), "utf8"));
  assert.equal(itemNames["AMRBirds321.CanadaGooseEgg783"], "Huevo de ganso canadiense");
  assert.equal(
    Object.prototype.hasOwnProperty.call(itemNames, "ItemName_AMRBirds321.CanadaGooseEgg783"),
    false,
    "ItemName.json keys use the full type without the ItemName_ prefix",
  );
});

test("Authentic Z desert utility belts use the active item's namespace", () => {
  const itemNames = JSON.parse(fs.readFileSync(catalogPath("ItemName"), "utf8"));
  for (const item of ["Bag_UtilityBeltDesert", "Bag_UtilityBeltDesert_Loose"]) {
    const fullType = `AuthenticZClothing.${item}`;
    assert.equal(itemNames[fullType], "Cinturon de utilidad del desierto");
    assert.equal(itemNames[`ItemName_${fullType}`], "Cinturon de utilidad del desierto");
    assert.equal(itemNames[`AuthenticZLite.${item}`], undefined);
    assert.equal(itemNames[`ItemName_AuthenticZLite.${item}`], undefined);
  }
});

test("literal percent signs survive translation formatting", () => {
  const sandbox = JSON.parse(fs.readFileSync(catalogPath("Sandbox"), "utf8"));
  const igUi = JSON.parse(fs.readFileSync(catalogPath("IG_UI"), "utf8"));
  const ui = JSON.parse(fs.readFileSync(catalogPath("UI"), "utf8"));
  assert.match(sandbox.Sandbox_VMZ_VehiCond_tooltip, /100%%/);
  assert.match(sandbox.Sandbox_AnimalRemaster_RespectAnimalSpawnChance_tooltip, /5 %%/);
  assert.match(sandbox.Sandbox_AnimalRemaster_DomesticDuckChance, /%%/);
  for (const key of [
    "Sandbox_GydeTraitMags_SpawnHandy_tooltip",
    "Sandbox_UndeadSurvivor.StalkerChance",
    "Sandbox_UndeadSurvivor.NomadChance",
    "Sandbox_UndeadSurvivor.PrepperChance",
    "Sandbox_UndeadSurvivor.HeadhunterChance",
    "Sandbox_UndeadSurvivor.AmazonaChance",
  ]) {
    assert.ok(!sandbox[key].replace(/%%/g, "").includes("%"), `${key} must escape literal percent signs`);
  }
  for (const [key, value] of Object.entries(igUi)) {
    if (key.startsWith("IGUI_CheckAround_")) {
      assert.ok(!value.replace(/%%/g, "").includes("%"), `${key} must escape placeholders for Translator`);
    }
  }
  assert.match(igUi.IGUI_CheckAround_zombiesUpstairs1, /%%d %%s/);
  assert.equal(
    ui.UI_OldPoint_TiltFocus,
    "Posicion del enfoque (porcentaje desde arriba)",
  );
  assert.equal(
    ui.UI_OldPoint_TiltBand,
    "Altura de la banda enfocada (porcentaje de la altura de la pantalla)",
  );
  for (const key of ["UI_OldPoint_TiltFocus", "UI_OldPoint_TiltBand"]) {
    assert.ok(!ui[key].includes("%"), `${key} must spell out percent for Translator`);
  }
});

test("cooking labels parse cleanly in Spanish and English without duplicate keys", () => {
  const expected = {
    IGUI_ChilaSeda_CookingRemainingShort: ["%d min restantes", "%d min remaining"],
    IGUI_ChilaSeda_BurningRemainingShort: ["%d min para quemarse", "%d min until burnt"],
    IGUI_ChilaSeda_CookingRemaining: ["Cocinando: %d min restantes", "Cooking: %d min remaining"],
    IGUI_ChilaSeda_CookingPaused: ["Pausado: %d min restantes", "Paused: %d min remaining"],
    IGUI_ChilaSeda_CookingReady: ["Listo para retirar", "Ready to take off heat"],
    IGUI_ChilaSeda_BurningRemaining: ["Quemandose: %d min para quemarse", "Burning: %d min until burnt"],
    IGUI_ChilaSeda_CookingBurnt: ["Quemado", "Burnt"],
  };
  for (const [language, index] of [["ES", 0], ["EN", 1]]) {
    const file = path.join(modRoot, `42/media/lua/shared/Translate/${language}/IG_UI.json`);
    const source = fs.readFileSync(file, "utf8");
    const catalog = JSON.parse(source);
    assert.deepEqual(duplicateKeys(source), [], `${language}/IG_UI.json has duplicate keys`);
    for (const [key, values] of Object.entries(expected)) {
      assert.equal(catalog[key], values[index], `${language}/${key}`);
    }
  }
});

test("translation mod version and order cover every audited source mod", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
  const loadAfter = new Set(modInfo.match(/^loadModAfter=(.+)$/m)?.[1].split(",") ?? []);
  for (const id of [
    "isoContainers",
    "KI5campers",
    "HomemadeThings",
    "VoiceJillValentine",
    "MySpiffo",
    "MoatsB42",
    "MakeshiftRaft",
    "81deloreanDMC12",
    "Authentic Z - Current",
    "ExtendedVanillaWeapons",
    "92nissanGTR",
    "SentinelTurrets",
    "OldPoint",
    "Expanded_Belt_B42",
    "damnlib",
    "Lugli_Achievements",
    "MinimalDisplayBarsNutritionsB42",
    "EQUIPMENT_UI_B42",
    "XannyArmsGunPack",
    "LootTrackerB42",
    "SurvivorBriefing",
    "UndeadSuvivor",
  ]) {
    assert.ok(loadAfter.has(id), `translation mod must load after ${id}`);
  }
});
