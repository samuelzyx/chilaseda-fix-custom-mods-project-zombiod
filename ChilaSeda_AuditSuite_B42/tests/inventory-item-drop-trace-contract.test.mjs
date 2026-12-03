import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const source = fs.readFileSync(path.resolve(import.meta.dirname, "../42/media/lua/client/ChilaSeda_InventoryItemDropTrace.lua"), "utf8");
test("inventory item drop trace hooks are disabled by default", () => {
  assert.match(source, /local DIAGNOSTIC_CAPTURE_ENABLED = false/);
  assert.match(source, /if not DIAGNOSTIC_CAPTURE_ENABLED then return end/);
});
