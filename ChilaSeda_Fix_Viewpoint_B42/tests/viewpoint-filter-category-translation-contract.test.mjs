import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzz_ChilaSeda_ViewpointFilterCategoryTranslation.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");
const catalogPath = path.resolve(
  modRoot,
  "../ChilaSeda_Translations_ES_B42/42/media/lua/shared/Translate/ES/IG_UI.json",
);
const catalogText = fs.readFileSync(catalogPath, "utf8");
const catalog = JSON.parse(catalogText);
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

const categories = [
  ["Weapons", "Armas"],
  ["Ammunition", "Municion"],
  ["Equipment", "Equipo"],
  ["Medical", "Medicina"],
  ["Food and drink", "Comida y bebida"],
  ["Tools", "Herramientas"],
  ["Materials", "Materiales"],
  ["Books and maps", "Libros y mapas"],
];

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

test("Viewpoint native inventory filter categories use existing Mexican Spanish labels", () => {
  assert.ok(!catalogText.startsWith("\uFEFF"), "IG_UI.json must be UTF-8 without a BOM");
  assert.deepEqual(duplicateKeys(catalogText), [], "IG_UI.json must not have duplicate keys");
  assert.match(modInfo, /loadModAfter=.*Viewpoint.*ChilaSeda_Translations_ES_B42/);
  assert.match(modInfo, /translated native inventory category filters and settings/);
  assert.match(readme, /Viewpoint's native inventory filter categories/);
  assert.match(lua, /MAX_TRACE_LINES = 24/);
  assert.match(lua, /ChilaSedaViewpointFilterCategoryTraceEnabled == false/);
  assert.match(lua, /data\.chilaSedaFilterCategoryTranslationInstalled = true/);

  for (const [label, expected] of categories) {
    const key = `IGUI_ES_PZAPI_Viewpoint_${label}`;
    assert.equal(catalog[key], expected, `${key} must have its Mexican Spanish translation`);
    assert.ok(lua.includes(`["${label}"] = "${key}"`), `${label} must map to its catalog key`);
  }
  assert.equal(catalog.IGUI_Viewpoint_Other, "Otro");
  assert.equal(catalog.IGUI_Viewpoint_Junk, "Basura");
  assert.match(lua, /\["Other"\] = "IGUI_Viewpoint_Other"/);
  assert.match(lua, /\["Trash"\] = "IGUI_Viewpoint_Junk"/);
  assert.match(lua, /\["Junk"\] = "IGUI_Viewpoint_Junk"/);

  const luaLabels = categories.map(([label]) => JSON.stringify(label)).join(", ");
  const luaTranslations = categories
    .map(([label]) => {
      const key = `IGUI_ES_PZAPI_Viewpoint_${label}`;
      return `[${JSON.stringify(key)}] = ${JSON.stringify(catalog[key])}`;
    })
    .concat([
      `["IGUI_Viewpoint_Other"] = ${JSON.stringify(catalog.IGUI_Viewpoint_Other)}`,
      `["IGUI_Viewpoint_Junk"] = ${JSON.stringify(catalog.IGUI_Viewpoint_Junk)}`,
    ])
    .join(",\n  ");

  const prelude = String.raw`
function require(name)
  assert(name == "Viewpoint_InvData", "only the installed Viewpoint data module should be required")
  return true
end
TestLog = {}
ChilaSedaViewpointFilterCategoryTraceEnabled = true
print = function(value) TestLog[#TestLog + 1] = tostring(value) end
local translations = {
  ${luaTranslations}
}
function getTextOrNull(key) return translations[key] end
local labels = { ${luaLabels} }
Viewpoint = { Inventory = {
  typeLabel = function(index) return labels[index + 1] end,
} }
ViewpointInvData = {
  typeName = function(category)
    local label = Viewpoint.Inventory.typeLabel(category - 1)
    return (label and label ~= "") and label or "Tools"
  end,
  words = function(key, english) return english end,
}
ViewpointInvData.line = function(category, junk)
  if junk then return "Trash" end
  if category then return ViewpointInvData.typeName(category) end
  return "Other"
end
`;

  const assertions = String.raw`
assert(ViewpointInvData.chilaSedaFilterCategoryTranslationInstalled == true, "translation wrappers must install")
local expectedLabels = { ${categories.map(([, label]) => JSON.stringify(label)).join(", ")} }
for index, expected in ipairs(expectedLabels) do
  assert(ViewpointInvData.typeName(index) == expected, "typeName must translate category " .. index)
  assert(ViewpointInvData.line(index, false) == expected, "line must preserve translated category " .. index)
end
assert(ViewpointInvData.line(nil, false) == "Otro", "the Other row must be translated")
assert(ViewpointInvData.line(nil, true) == "Basura", "the Trash/Junk row must be translated")

local missingKey = "IGUI_ES_PZAPI_Viewpoint_Tools"
local missingValue = translations[missingKey]
translations[missingKey] = nil
assert(ViewpointInvData.typeName(6) == "Tools", "missing catalog values must keep Viewpoint's original English fallback")
translations[missingKey] = missingValue
local joined = table.concat(TestLog, "\n")
assert(string.find(joined, "event=install result=installed method=ViewpointInvData.typeName,line", 1, true), "install result must be traced")
assert(string.find(joined, "event=label result=translated source=typeName input=Weapons", 1, true), "translated labels must be traced")
assert(string.find(joined, "event=label result=translated source=line input=Other", 1, true), "line fallback labels must be traced")
assert(string.find(joined, "event=label result=fallback reason=translation-missing", 1, true), "missing translation fallback must be traced")

local beforeDisabled = #TestLog
ChilaSedaViewpointFilterCategoryTraceEnabled = false
Viewpoint.Inventory.typeLabel = function(index) return "Trace disabled " .. tostring(index) end
ViewpointInvData.typeName(91)
assert(#TestLog == beforeDisabled, "disabled tracing must not log")
ChilaSedaViewpointFilterCategoryTraceEnabled = true
for index = 1, 48 do
  Viewpoint.Inventory.typeLabel = function() return "Trace cap " .. tostring(index) end
  ViewpointInvData.typeName(index + 100)
end
local traceCount = 0
for _, line in ipairs(TestLog) do
  if string.find(line, "[ChilaSeda_ViewpointFilterCategoryTranslation]", 1, true) then traceCount = traceCount + 1 end
end
assert(traceCount == 24, "translation tracing must stop at 24 lines")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-filter-categories-"));
  try {
    const harness = path.join(modRoot, "tests/ViewpointFilterCategoryTranslationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "viewpoint-filter-category-translation.lua");
    fs.writeFileSync(
      fixturePath,
      `${prelude}\nlocal loadOk, loadError = pcall(function()\n${lua}\nend)\nif not loadOk then CONTRACT_RESULT = false; CONTRACT_ERROR = "load: " .. tostring(loadError) else\nlocal contractOk, contractError = pcall(function()\n${assertions}\nend)\nCONTRACT_RESULT = contractOk\nCONTRACT_ERROR = contractError and tostring(contractError) or ""\nend\nCONTRACT_DIAGNOSTICS = table.concat(TestLog, "\\n")`,
      "utf8",
    );
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "ViewpointFilterCategoryTranslationKahluaContract", fixturePath],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(result, /Viewpoint filter-category translation Kahlua contract passed/);
    assert.match(result, /event=install result=installed method=ViewpointInvData\.typeName,line/);
    assert.match(result, /event=label result=fallback reason=translation-missing/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
