import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/ChilaSeda_AccessibleCrafting_B42.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("vanilla container lookup waits for complete inventory and loot panes", () => {
  const lua = fs.readFileSync(luaPath, "utf8").replace(/\r\n/g, "\n");
  const helperStart = lua.indexOf("local function getReadyVanillaContainers(");
  const helperEnd = lua.indexOf("\n\n    ISInventoryPaneContextMenu.getContainers = function", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "container readiness helper found");
  const wrapper = lua.slice(helperEnd);
  assert.match(wrapper, /getReadyVanillaContainers\(character\)/);
  assert.match(wrapper, /traceVanillaPaneState\(state\)/);

  const prelude = String.raw`
local vanillaGetContainersCalls = 0
local vanillaGetContainers = function()
    vanillaGetContainersCalls = vanillaGetContainersCalls + 1
    return { marker = "nearby containers" }
end
local function traceVanillaPaneState() end
local function getPlayerInventory(playerNum) return inventoryUI end
local function getPlayerLoot(playerNum) return lootUI end
`;
  const checks = String.raw`
local character = { getPlayerNum = function() return 0 end }
inventoryUI = {}
lootUI = {}
local containers, state = getReadyVanillaContainers(character)
assert(containers == nil and state == "waiting-for-inventory-and-loot-panes",
    "missing panes defer vanilla lookup without an exception")
assert(vanillaGetContainersCalls == 0, "vanilla is not called before both panes exist")

inventoryUI = { inventoryPane = { inventoryPage = { backpacks = {} } } }
lootUI = { inventoryPane = { inventoryPage = { backpacks = {} } } }
containers, state = getReadyVanillaContainers(character)
assert(state == "ready" and containers.marker == "nearby containers",
    "ready panes retain vanilla nearby-container results")
assert(vanillaGetContainersCalls == 1, "vanilla lookup runs once when both panes are ready")
`;

  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "accessible-crafting-panes-"));
  try {
    const contractPath = path.join(tempDir, "accessible-crafting-pane-readiness.lua");
    fs.writeFileSync(contractPath, prelude + lua.slice(helperStart, helperEnd) + checks, "utf8");
    const harness = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
