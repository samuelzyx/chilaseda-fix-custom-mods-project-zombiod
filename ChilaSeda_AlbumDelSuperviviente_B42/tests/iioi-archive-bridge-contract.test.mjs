import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const source = fs.readFileSync(path.join(modRoot, "42/media/lua/client/ChilaSeda_PersonalReadingArchive.lua"), "utf8");
const uiJson = fs.readFileSync(path.join(modRoot, "42/media/lua/shared/Translate/EN/UI.json"), "utf8");

test("IIOI bridge stays optional and wraps the public reader after opening", () => {
  assert.match(source, /rawget\(_G, "ReadableItemRegistry"\)/);
  assert.match(source, /local original = registry\.open[\s\S]*?registry\.open = function\(item, playerNum, \.\.\.\)[\s\S]*?original\(item, playerNum, \.\.\.\)/);
  assert.doesNotMatch(source, /require\s*[\( ]+["']ItIsOfInterestToMe/);
});

test("notes, letters, and ID details become archive records with a fallback trace", () => {
  assert.match(source, /local storedTextId = data\.iioitmTextId[\s\S]*?local textId = storedTextId or data\.iioitmText/);
  assert.match(source, /LetterContentPools/);
  assert.match(source, /data\.iioitmDetails/);
  assert.match(source, /textSnapshot = text/);
  assert.match(source, /local function archiveRecordText\(record\)[\s\S]*?registry\.resolveTextById[\s\S]*?return record and record\.textSnapshot or nil/);
  assert.match(source, /fallback-empty/);
  assert.match(source, /archive\.discovered\[stableId\] = true/);
  assert.match(source, /traceIIOI\("archived", "category=" \..*tostring\(category\)\)/);
  assert.doesNotMatch(source, /traceIIOI\("archived", category \.\. ":" \.\. stableId\)/);
});

test("flyers and readable records are visible in categories and open on their album page", () => {
  assert.match(source, /id = "notes"/);
  assert.match(source, /id = "flyers"/);
  assert.match(source, /string\.find\(fullType, "Flier"\)/);
  assert.match(source, /savedCategory == "notes" or savedCategory == "flyers"/);
  assert.match(source, /getCategoryLabelKey\(self\.categoryId\)/);
  assert.match(source, /openArchiveBookWindow\(self\.playerNum, item\.id\)/);
});

test("English archive translations parse and contain no duplicate keys", () => {
  const keys = [...uiJson.matchAll(/^\s*"((?:[^"\\]|\\.)+)"\s*:/gm)].map((match) => match[1]);
  assert.equal(new Set(keys).size, keys.length, "duplicate UI translation key");
  assert.doesNotThrow(() => JSON.parse(uiJson));
  assert.match(uiJson, /"UI_ReadingArchive_Notes"/);
  assert.match(uiJson, /"UI_ReadingArchive_ID_LicenseNumber"/);
});
