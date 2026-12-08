import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");

test("Long Term Preservation Extended meat scraps are translated in Spanish catalogs", () => {
  const key = "LTPE.MeatScraps";
  for (const language of ["ES", "ES_MX"]) {
    const file = path.join(modRoot, `42/media/lua/shared/Translate/${language}/ItemName.json`);
    const text = fs.readFileSync(file, "utf8");
    const catalog = JSON.parse(text);
    const matches = [...text.matchAll(new RegExp(`\\"${key}\\"\\s*:`, "g"))];
    assert.equal(matches.length, 1, `${language} has one ${key} entry`);
    assert.equal(catalog[key], "Recortes de carne");
  }
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /loadModAfter=.*LongTermPreservationExtended/);
});

test("Long Term Preservation Extended cured rodent meat is translated in Spanish catalogs", () => {
  const key = "Base.CuredRodent";
  for (const language of ["ES", "ES_MX"]) {
    const file = path.join(modRoot, `42/media/lua/shared/Translate/${language}/ItemName.json`);
    const text = fs.readFileSync(file, "utf8");
    const catalog = JSON.parse(text);
    const matches = [...text.matchAll(new RegExp(`\\"${key}\\"\\s*:`, "g"))];
    assert.equal(matches.length, 1, `${language} has one ${key} entry`);
    assert.equal(catalog[key], "Carne de roedor curada");
  }
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /loadModAfter=.*LongTermPreservationExtended/);
});
