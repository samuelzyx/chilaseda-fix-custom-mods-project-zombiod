import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const lua = fs.readFileSync(
  path.join(modRoot, "42/media/lua/client/zzzzzz_ChilaSeda_ViewpointCombatGestures.lua"),
  "utf8",
);

test("Viewpoint combat diagnostic traces are disabled by default", () => {
  assert.match(lua, /local TRACE_ENABLED = false/);
  assert.match(lua, /local TRACE_ANIMAL_ATTACKS = false/);
  assert.match(lua, /if not TRACE_ANIMAL_ATTACKS or not isAltDown\(\) then return end/);
  assert.doesNotMatch(lua, /TRACE_(?:ENABLED|ANIMAL_ATTACKS)\s*=\s*true/);
});
