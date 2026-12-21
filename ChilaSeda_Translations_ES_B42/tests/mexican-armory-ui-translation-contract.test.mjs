import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const catalogPath = path.join(modRoot, "42/media/lua/shared/Translate/ES/Sandbox_ES.txt");
const modInfoPath = path.join(modRoot, "42/mod.info");

const warriorKeys = [
  "Guerrero_Jaguar_Chance",
  "Guerrero_Pantera_Chance",
  "Guerrero_Aguila_Chance",
  "Guerrero_tlacochcalcatl_Chance",
  "Guerrero_Cuextecalt_Chance",
  "Guerrero_ZitlaCuextecalt_Chance",
  "Guerrero_Tlamani_Chance",
  "Guerrero_Quachicqueh_Chance",
];

test("Mexican Ancient Armory sandbox GUI has Spanish labels and descriptions for every setting", () => {
  const catalog = fs.readFileSync(catalogPath, "utf8");
  const modInfo = fs.readFileSync(modInfoPath, "utf8");
  const entries = new Map();
  for (const match of catalog.matchAll(/^\s*(Sandbox_MexicanMeleeAncientWepons(?:\.[A-Za-z0-9_]+)?)\s*=\s*"([^"]*)"\s*,?\s*$/gm)) {
    assert.ok(!entries.has(match[1]), `duplicate sandbox translation ${match[1]}`);
    entries.set(match[1], match[2]);
  }

  assert.equal(entries.size, warriorKeys.length * 2 + 1);
  for (const key of warriorKeys) {
    const label = `Sandbox_MexicanMeleeAncientWepons.${key}`;
    const tooltip = `${label}_tooltip`;
    assert.ok(entries.get(label)?.trim(), `missing label ${label}`);
    assert.ok(entries.get(tooltip)?.includes("Un 100% no significa"), `missing explanation ${tooltip}`);
  }
  assert.equal(entries.get("Sandbox_MexicanMeleeAncientWepons"), "Zombis prehispanicos");
  assert.match(modInfo, /^loadModAfter=.*MexicanMeleeAncientWepons.*ChilaSeda_MexicanMeleeAncientWepons_B42/m);
});
