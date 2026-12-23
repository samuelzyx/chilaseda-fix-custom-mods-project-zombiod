import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const haloPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_ViewpointHaloNotifications.lua");
const haloLua = fs.readFileSync(haloPath, "utf8");
const helperStart = haloLua.indexOf("local function translateViewpointHaloMessage(");
const helperEnd = haloLua.indexOf("\nlocal function sortNotifications(", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart, "Halo message translator must exist");
const helperLua = haloLua.slice(helperStart, helperEnd);
const kineticsPath = "J:/SteamLibrary/steamapps/workshop/content/108600/3849888641/mods/KineticsParkour/42/media/lua/client/KineticsParkour/KJLC_Core.lua";
const kineticsLua = fs.readFileSync(kineticsPath, "utf8");
const locales = ["EN", "ES", "ES_MX"].map((locale) => {
  const file = path.join(modRoot, `42/media/lua/shared/Translate/${locale}/IG_UI.json`);
  const source = fs.readFileSync(file, "utf8");
  const keys = [...source.matchAll(/"((?:\\.|[^"\\])+)"\s*:/g)].map((match) => match[1]);
  assert.equal(new Set(keys).size, keys.length, `${locale} IGUI catalog must not contain duplicate keys`);
  return JSON.parse(source);
});

test("Kinetics Parkour climb refusal is translated before the Halo notification is queued", () => {
  assert.match(kineticsLua, /heavy\s*=\s*\{\s*"Too much weight to climb"/);
  assert.match(kineticsLua, /function KJLC\.say\(player, text\)[\s\S]*?HaloTextHelper\.addBadText\(player, text\)/);
  assert.match(haloLua, /message = translateViewpointHaloMessage\(message\)[\s\S]*?addNotification\(message/);
  assert.equal(locales[0].IGUI_ChilaSeda_ViewpointTooHeavyToClimb, "You cannot climb while carrying too much weight.");
  for (const locale of locales.slice(1)) {
    assert.equal(locale.IGUI_ChilaSeda_ViewpointTooHeavyToClimb, "No puedes escalar porque cargas demasiado peso.");
  }

  const fixture = String.raw`
local function getText(key)
    if key == "IGUI_ChilaSeda_ViewpointTooHeavyToClimb" then return "No puedes escalar porque cargas demasiado peso." end
    return key
end
`;
  const checks = String.raw`
assert(translateViewpointHaloMessage("Too much weight to climb") == "No puedes escalar porque cargas demasiado peso.")
assert(translateViewpointHaloMessage("  Peso demais para escalar  ") == "No puedes escalar porque cargas demasiado peso.")
assert(translateViewpointHaloMessage("Other Halo notice") == "Other Halo notice")
assert(translateViewpointHaloMessage(nil) == nil)
`;
  const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  const jdkBin = resolveJdkBin(modRoot);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-halo-kinetics-"));
  try {
    const luaFile = path.join(tempDir, "halo-kinetics-translation.lua");
    fs.writeFileSync(luaFile, `${fixture}\n${helperLua}\n${checks}`, "utf8");
    const harness = path.join(modRoot, "tests/TraitHaloSemanticsKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "TraitHaloSemanticsKahluaContract", luaFile],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Trait Halo Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
