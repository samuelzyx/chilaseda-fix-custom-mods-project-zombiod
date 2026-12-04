import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const helperPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_DismantleAllBatchCount.lua");
const callerPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_DismantleAllAtOnceMenuOrder_B42.lua");
const helper = fs.readFileSync(helperPath, "utf8");
const caller = fs.readFileSync(callerPath, "utf8");

test("DAAO batch labels use complete craft count, including five-input poultices", () => {
  assert.match(caller, /ChilaSedaDismantleAllBatchCount\.correctOption\(option\)/);
  assert.match(helper, /getPossibleCraftCount\(true\)/);
  assert.match(helper, /math\.min\(possible, #recipeItems\)/);
  assert.match(helper, /ChilaSeda_DismantleBatchCount/);

  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "batch-count-contract-"));
  try {
    const harness = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixture = String.raw`
local registered = {}
print = function(message) registered[#registered + 1] = tostring(message) end
getText = function(key) return key == "ContextMenu_DismantleAllAtOnce_RequiresSurface" and " (Requires Surface)" or "Cataplasma de llanten" end
ISInventoryPaneContextMenu = { getContainers = function(player, selected) assert(player == "Jill" and selected.id == 1); return { "container" } end }
HandcraftLogic = {}
function HandcraftLogic.new(player)
  assert(player == "Jill")
  local logic = {}
  function logic:findCraftSurface() return "surface" end
  function logic:setIsoObject(value) assert(value == "surface") end
  function logic:setContainers(value) assert(value[1] == "container") end
  function logic:setRecipeFromContextClick(recipe, item) assert(recipe:getTranslationName() == "Recipe_PlantainPoultice" and item.id == 1) end
  function logic:canPerformCurrentRecipe() return true end
  function logic:getPossibleCraftCount() return 1 end
  return logic
end
` + helper + String.raw`
local items = {}; for i=1,8 do items[i] = { id=i } end
local option = { target="Jill", param1=items, param2={
  getTranslationName=function() return "Recipe_PlantainPoultice" end,
  isAnySurfaceCraft=function() return false end,
}, name="Cataplasma de llanten (8)", onSelect=function() end }
assert(ChilaSedaDismantleAllBatchCount.correctOption(option))
assert(option.name == "Cataplasma de llanten (1)", option.name)
assert(option.chilaSedaDismantleQuantity == 1)
assert(registered[1]:find("inputs=8 crafts=1", 1, true))
assert(not ChilaSedaDismantleAllBatchCount.correctOption(option), "stable label must not be rewritten")
assert(#registered == 1, "stable label must not emit another trace")
`;
    const fixturePath = path.join(tempDir, "batch-count.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", fixturePath, "--execute",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /Kahlua contract passed/);
    const luaSyntax = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", callerPath, "--compile-only",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(luaSyntax, /Kahlua syntax compile passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
