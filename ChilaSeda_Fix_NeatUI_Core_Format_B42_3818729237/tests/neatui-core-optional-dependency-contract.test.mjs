import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const info = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const lua = fs.readFileSync(
  path.join(modRoot, "42/media/lua/client/ChilaSeda_NeatUICoreFormatFix.lua"),
  "utf8",
);
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");

test("NeatUI Core is optional and ordered when present", () => {
  assert.doesNotMatch(info, /^require\s*=.*\bNeatUI_Core\b/m);
  assert.match(info, /^loadModAfter=.*\bNeatUI_Core\b/m);
  assert.match(info, /^modversion=0\.1\.1$/m);
  assert.match(lua, /local api = PZAPI and PZAPI\.ModOptions/);
  assert.match(lua, /local options = api and api:getOptions\("NeatUI_Core"\)/);
  assert.match(lua, /if not options then return end/);
  assert.match(lua, /if MainOptions and MainOptions\.addModOptionsPanel/);
  assert.match(readme, /integracion .* opcional/i);
  assert.match(readme, /Si NeatUI Core no esta cargado.*termina sin modificar opciones/);
});
