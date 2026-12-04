import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const helperPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_DismantleAllBatchCount.lua");
const iconsPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_DismantleRecipeRequirementIcons.lua");
const callerPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_DismantleAllAtOnceMenuOrder_B42.lua");
const helper = fs.readFileSync(helperPath, "utf8");
const icons = fs.readFileSync(iconsPath, "utf8");
const caller = fs.readFileSync(callerPath, "utf8");

test("DAAO batch labels use complete craft count, including five-input poultices", () => {
  assert.match(caller, /ChilaSedaDismantleAllBatchCount\.correctOption\(option\)/);
  assert.match(helper, /getPossibleCraftCount\(true\)/);
  assert.match(helper, /math\.min\(possible, #recipeItems\)/);
  assert.match(helper, /ChilaSeda_DismantleBatchCount/);
  assert.match(helper, /ChilaSedaDismantleRecipeRequirementIcons\.decorateOption/);
  assert.match(caller, /refreshRequirementIconWidths/);
  assert.match(icons, /option\.chilaSedaRequirementIcons/);
  assert.match(icons, /BuildProperty_Light_16\.png/);
  assert.match(icons, /BuildProperty_Surface_16\.png/);
  assert.match(icons, /BuildProperty_Book_16\.png/);
  assert.match(icons, /local TRACE_ENABLED = true/);

  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "batch-count-contract-"));
  try {
    const harness = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixture = String.raw`
local registered = {}
require = function() end
print = function(message) registered[#registered + 1] = tostring(message) end
getText = function(key) return key == "ContextMenu_DismantleAllAtOnce_RequiresSurface" and " (Requires Surface)" or "Cataplasma de llanten" end
getTexture = function(name) return { name = name } end
getCore = function()
  local function color(r, g, b) return { getR=function() return r end, getG=function() return g end, getB=function() return b end } end
  return { getGoodHighlitedColor=function() return color(0, 1, 0) end, getBadHighlitedColor=function() return color(1, 0, 0) end }
end
ISContextMenu = {
  calcWidth = function() return 100 end,
  render = function() end,
}
local player = { id="Jill", tooDarkToRead=function() return false end,
  isRecipeKnown=function() return true end }
ISInventoryPaneContextMenu = { getContainers = function(value, selected) assert(value.id == "Jill" and selected.id == 1); return { "container" } end }
HandcraftLogic = {}
function HandcraftLogic.new(value)
  assert(value.id == "Jill")
  local logic = {}
  function logic:findCraftSurface() return "surface" end
  function logic:setIsoObject(value) assert(value == "surface") end
  function logic:getIsoObject() return "surface" end
  function logic:setContainers(value) assert(value[1] == "container") end
  function logic:setRecipeFromContextClick(recipe, item) assert(recipe:getTranslationName() == "Recipe_PlantainPoultice" and item.id == 1) end
  function logic:canPerformCurrentRecipe() return true end
  function logic:getPossibleCraftCount() return 1 end
  return logic
end
` + icons + helper + String.raw`
local items = {}; for i=1,8 do items[i] = { id=i } end
local option = { target=player, param1=items, param2={
  getTranslationName=function() return "Recipe_PlantainPoultice" end,
  isAnySurfaceCraft=function() return true end,
  canBeDoneInDark=function() return false end,
  needToBeLearn=function() return true end,
}, name="Cataplasma de llanten (8) (Requires Surface)", onSelect=function() end }
local correctOK, changed = pcall(ChilaSedaDismantleAllBatchCount.correctOption, option)
assert(correctOK, "correctOption raised: " .. tostring(changed))
assert(changed)
assert(option.name == "Cataplasma de llanten (1)", option.name)
assert(option.chilaSedaDismantleQuantity == 1)
assert(#option.chilaSedaRequirementIcons == 3, "light, surface and recipe icons should be attached")
assert(option.chilaSedaRequirementIcons[1].color.g == 1, "available light requirement should use good color")
assert(option.chilaSedaRequirementIcons[2].color.g == 1, "available surface requirement should use good color")
assert(option.chilaSedaRequirementIcons[3].color.g == 1, "known recipe requirement should use good color")
local drawCount = 0
local menu = setmetatable({ options={option}, itemHgt=28, padTopBottom=4, width=100, height=40,
  drawTextureScaledAspect=function() drawCount = drawCount + 1 end }, { __index=ISContextMenu })
assert(menu:calcWidth() == 158, "context menu width should reserve space for the requirement icons")
local renderOK, renderError = pcall(menu.render, menu)
assert(renderOK, "render raised: " .. tostring(renderError))
assert(drawCount == 3, "render hook should draw all three requirement icons")
local traceText = table.concat(registered, "\n")
assert(traceText:find("result=decorated", 1, true))
assert(traceText:find("inputs=8 crafts=1", 1, true))
assert(not ChilaSedaDismantleAllBatchCount.correctOption(option), "stable label must not be rewritten")
assert(#registered == 2, "stable label must not emit another trace")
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
