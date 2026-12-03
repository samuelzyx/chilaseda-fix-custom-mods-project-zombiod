import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const source = fs.readFileSync(path.resolve(import.meta.dirname, "../42/media/lua/client/ChilaSeda_SmartRadialNativeOptions_B42.lua"), "utf8");
test("Smart Radial drink diagnostics are disabled by default", () => {
  assert.match(source, /local DRINK_TRACE_ENABLED = false/);
  assert.match(source, /if not DRINK_TRACE_ENABLED or drinkTraceLines >= DRINK_TRACE_MAX then return end/);
});
