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
  "42/media/lua/client/zzzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointHideNestedKeyring.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = resolveJdkBin(modRoot);

test("nested key rings are omitted from Viewpoint nested-bag sections", () => {
  assert.match(lua, /ViewpointInvData\.bags-unavailable/);
  assert.match(lua, /nested-key-rings=/);
  assert.match(lua, /result\.count = math\.max\(0/);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-nested-keyring-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    const javac = path.join(jdkBin, "javac.exe");
    const java = path.join(jdkBin, "java.exe");
    execFileSync(javac, ["-classpath", gameJar, "-d", tempDir, harness]);
    const classpath = `${tempDir};${gameJar}`;
    execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", luaPath, "--compile-only"],
      { cwd: gameRoot },
    );
    const fixture = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
require = function() return true end
ItemType = { KEY_RING = "KeyRing" }
ItemTag = { KEY_RING = "KeyRingTag" }
local ringOwner = { isItemType = function(_, kind) return kind == "KeyRing" end }
local ordinaryOwner = { isItemType = function() return false end, hasTag = function() return false end }
local ringInventory = { getContainingItem = function() return ringOwner end }
local ordinaryInventory = { getContainingItem = function() return ordinaryOwner end }
local parent = {}
local ring = { inventory = ringInventory }
local ordinary = { inventory = ordinaryInventory }
ViewpointInvData = {
    bags = function(page)
        assert(page == "page")
        return { inside = { [parent] = { ring, ordinary } }, count = 2 }
    end,
}
` + lua + String.raw`
local result = ViewpointInvData.bags("page")
assert(#result.inside[parent] == 1 and result.inside[parent][1] == ordinary,
    "nested key ring should be removed while a regular nested bag remains")
assert(result.count == 1, "nested bag count should match the visible sections")
assert(string.find(table.concat(logs, "\n"), "scan result=hidden nested-key-rings=1", 1, true))
print("Viewpoint nested key ring fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointNestedKeyringFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
