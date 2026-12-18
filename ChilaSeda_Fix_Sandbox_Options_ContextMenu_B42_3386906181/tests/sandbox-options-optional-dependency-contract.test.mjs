import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const info = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const lua = fs.readFileSync(
  path.join(modRoot, "42/media/lua/client/ChilaSeda_SandboxDoorOptionsFix_B42.lua"),
  "utf8",
);
const readme = fs.readFileSync(path.join(modRoot, "README.md"), "utf8");

test("Sandbox Settings is optional while callback order remains after it", () => {
  assert.doesNotMatch(info, /^require\s*=.*\bSandboxSettings\b/m);
  assert.match(info, /^loadModAfter=SandboxSettings$/m);
  assert.match(info, /^modversion=1\.0\.1$/m);
  assert.match(lua, /if not context or type\(context\.removeOptionByName\) ~= "function" then return end/);
  assert.match(lua, /Events\.OnFillWorldObjectContextMenu\.Add\(removeSandboxOptionFromWorldContext\)/);
  assert.match(readme, /SandboxSettings is optional/);
  assert.match(readme, /1\.0\.1/);
});
