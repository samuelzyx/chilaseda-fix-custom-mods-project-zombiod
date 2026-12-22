import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const resume = fs.readFileSync(path.join(modRoot,
  "42/media/lua/client/zzzzz_ChilaSeda_ResumeInventoryWork_B42.lua"), "utf8");
const crafting = fs.readFileSync(path.join(modRoot,
  "42/media/lua/client/ChilaSeda_AccessibleCrafting_B42.lua"), "utf8");
const destinations = fs.readFileSync(path.join(modRoot,
  "42/media/lua/client/ChilaSeda_AccessibleCraftingDestinations.lua"), "utf8");
const vanillaContextPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/ISUI/ISInventoryPaneContextMenu.lua";
const vanillaTimedActionPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/shared/Entity/TimedActions/ISHandcraftAction.lua";
const vanillaContext = fs.readFileSync(vanillaContextPath, "utf8");
const vanillaTimedAction = fs.readFileSync(vanillaTimedActionPath, "utf8");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";

function section(source, start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, `missing section start: ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `missing section end: ${end}`);
  return source.slice(from, to);
}

test("rip clothing keeps corpse input in place and starts the vanilla handcraft lifecycle", () => {
  const vanilla = section(vanillaContext,
    "ISInventoryPaneContextMenu.OnNewCraft = function(",
    "ISInventoryPaneContextMenu.OnNewCraftComplete = function(");
  assert.match(vanilla, /transferIfNeeded\(playerObj, item\)/,
    "baseline must prove vanilla transfers non-floor inputs to the main inventory");

  const custom = section(resume, "local function isRipClothingRecipe(",
    "ISHandcraftAction.new = function(");
  assert.match(custom, /name == "ripclothing" or name == "ripdenimclothing"/);
  assert.match(custom, /local originalOnNewCraft = ISInventoryPaneContextMenu\.OnNewCraft/);
  assert.match(custom, /if not isRipClothingRecipe\(recipe\)[\s\S]*?return originalOnNewCraft/);
  assert.match(custom, /local source = selectedItem[\s\S]*?selectedItem:getContainer\(\)/);
  assert.match(custom, /logic:setContainers\(containers\)/);
  assert.match(custom, /logic:setRecipeFromContextClick\(recipe, selectedItem\)/);
  assert.match(custom, /logic:canPerformCurrentRecipe\(\)/);
  assert.match(custom, /ISEntityUI\.HandcraftStart\(playerObj, logic, false, true,/);
  assert.match(custom, /action:setOnComplete\(ISInventoryPaneContextMenu\.OnNewCraftComplete, logic\)/);
  assert.match(custom, /logic:startCraftAction\(action\)/);
  assert.match(custom, /action\.chilaSedaRipInputOrigin = source/);
  assert.match(resume, /string\.find\(label, "ripdenimclothing", 1, true\)/,
    "denim ripping must join the same queue-resume lifecycle");
  assert.doesNotMatch(custom, /transferIfNeeded|ReturnItemsToOriginalContainer/,
    "the selected garment must remain in its source container until recipe consumption");
});

test("rip recipe completion is idempotent when an interrupted queue reuses an action", () => {
  const resumeQueue = section(resume, "ISTimedActionQueue.resetQueue = function(",
    "local function resumeAfterInterruption(");
  const resumeTick = section(resume, "local function resumeAfterInterruption(",
    "local function cancelOnEscape(");
  assert.match(resumeQueue, /action\.chilaSedaInventoryWorkJob == job/);
  assert.match(resumeQueue, /snapshot\[#snapshot \+ 1\] = action/);
  assert.match(resumeTick, /originalQueueAdd\(action\)/);

  const completion = section(crafting, "local originalPerformRecipe = ISHandcraftAction.performRecipe",
    "-- Keep every local bulk recipe entry point");
  assert.match(completion, /if self\.chilaSedaRipRecipeCommitted then[\s\S]*?return/);
  assert.match(completion, /if self\.chilaSedaRipClothing and #batch\.outputs > 0 then[\s\S]*?self\.chilaSedaRipRecipeCommitted = true/);
  assert.match(completion, /finishRecipeBatch\(batch\)/);
  assert.match(crafting, /if not batch or batch\.finished then return end/);
  assert.match(vanillaTimedAction, /self\.logic:performCurrentRecipe\(\)/);
  assert.match(vanillaTimedAction, /self\.logic:getCreatedOutputItems\(items\)/);
  assert.match(vanillaTimedAction, /Actions\.addOrDropItem\(self\.character, item\)/);
  assert.match(vanillaTimedAction, /self\.logic:performCurrentRecipe\(\) then[\s\S]*?processDestroyAndUsedItems\(self\.character\)/,
    "the input is consumed only in the successful performRecipe branch");
  const stop = section(vanillaTimedAction, "function ISHandcraftAction:stop()",
    "function ISHandcraftAction:perform()");
  assert.doesNotMatch(stop, /performRecipe|processDestroyAndUsedItems/,
    "cancelled actions must not consume the clothing input");
  const start = section(vanillaTimedAction, "function ISHandcraftAction:start()",
    "function ISHandcraftAction:stop()");
  assert.match(start, /canPerformCurrentRecipe\(\)/,
    "an action that fails its start validation must not reach recipe consumption");
});

test("rip scraps use the shared selected-container, main-inventory, then floor route", () => {
  const finish = section(crafting, "local function finishRecipeBatch(batch)",
    "-- Keep every local bulk recipe entry point");
  assert.match(finish, /routeHandcraftOutput\(player, item\)/);
  assert.match(finish, /if batch\.isRipClothing then[\s\S]*?event=output[\s\S]*?destination=/);
  assert.match(crafting, /batch = \{ player = self\.character, outputs = \{\},[\s\S]*?isRipClothing = self\.chilaSedaRipClothing == true/);
  const selected = section(destinations, "local function getActiveContainer(",
    "local function outputDestinations(");
  const route = section(destinations, "local function routeCraftOutput(",
    "ChilaSedaRouteCraftingOutput = routeCraftOutput");
  assert.match(selected, /ISInventoryPane\.getInventoryPane[\s\S]*?return pane\.selected/);
  assert.match(route, /if selected then[\s\S]*?return "selected"/);
  assert.match(route, /if source == main or main:contains\(item\)[\s\S]*?return "main"/);
  assert.match(route, /dropCraftOutputToGround\(item, playerObj\) and "floor"/);
  assert.match(destinations, /local function addNested\(container\)[\s\S]*?addNested\(nested\)/,
    "reachable secondary backpacks must be included in output destination candidates");
});

test("modified rip and output-routing Lua files pass Kahlua syntax compilation", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "rip-clothing-kahlua-"));
  try {
    const harnessSource = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar,
      "-d", tempDir, harnessSource]);
    for (const luaPath of [
      path.join(modRoot, "42/media/lua/client/zzzzz_ChilaSeda_ResumeInventoryWork_B42.lua"),
      path.join(modRoot, "42/media/lua/client/ChilaSeda_AccessibleCrafting_B42.lua"),
    ]) {
      execFileSync(path.join(jdkBin, "java.exe"), ["-classpath",
        `${gameJar};${tempDir}`, "LuaCompileContract", luaPath, "--compile-only"], {
        cwd: path.dirname(gameJar), encoding: "utf8",
      });
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
