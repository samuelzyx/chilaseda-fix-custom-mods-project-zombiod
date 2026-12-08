import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const catalogPath = path.join(modRoot, "42/media/lua/shared/Translate/ES/Recipes.json");
const duplicateKeys = (source) => {
  const keys = [...source.matchAll(/"((?:\\.|[^"\\])+)"\s*:/g)].map((match) => match[1]);
  return [...new Set(keys.filter((key, index) => keys.indexOf(key) !== index))];
};

test("small animal butchering label is generic in Spanish", () => {
  const source = fs.readFileSync(catalogPath, "utf8");
  const catalog = JSON.parse(source);
  assert.deepEqual(duplicateKeys(source), [], "Spanish recipe catalog has unique keys");
  assert.equal(catalog.ButcherSmallAnimal, "Despellejar animal pequeno");

  const vanillaPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/shared/Translate/ES/Recipes.json";
  const vanilla = JSON.parse(fs.readFileSync(vanillaPath, "utf8"));
  assert.equal(vanilla.ButcherSmallAnimal, "Despellejar roedor");
});

test("translation patch remains after the animal mods it corrects", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /^modversion=1\.5\.19$/m);
  const loadAfter = new Set(modInfo.match(/^loadModAfter=(.+)$/m)?.[1].split(",") ?? []);
  assert.ok(loadAfter.has("UndeadWildlife"));
  assert.ok(loadAfter.has("AnimalRemasterApproved"));
});
