import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const source = fs.readFileSync(path.resolve(import.meta.dirname, "../42/media/lua/client/zzzzzzzzzzzz_ChilaSeda_ViewpointCarryWeightTrace.lua"), "utf8");
test("carry weight trace hooks remain disabled to avoid Mirage-related lag", () => {
  assert.match(source, /local TRACE_ENABLED = false/);
  assert.doesNotMatch(source, /local TRACE_ENABLED = .*~= false/);
});
