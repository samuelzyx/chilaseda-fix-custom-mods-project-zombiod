import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const luaPath = path.join(root, "42/media/lua/shared/ChilaSeda_DirtyFabricCraftInputs.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const recipeNames = [
  "KnoxPacks_CraftClothPouches", "TM_SewSheet", "TM_PickThreadBench",
  "TM_PracticeStitch", "TM_RipClothingBenchCotton", "TM_SewGhillieTop", "TM_SewGhillieTrousers",
  "TM_SummerLining", "TM_WinterLiningSmall", "TM_RemoveSummerLining", "TM_RemoveWinterLining",
  "TM_BraidRope", "TM_RefurbishCotton",
];

test("only selected non-hygiene fabric recipes gain dirty sheets while retaining source input lines", () => {
  for (const name of recipeNames) assert.match(lua, new RegExp(`\\"${name}\\"`));
  assert.match(lua, /Base\.RippedSheets;Base\.RippedSheetsDirty/);
  assert.match(lua, /input:getOriginalLine\(\)/);
  assert.match(lua, /recipe:Load\(recipe:getName\(\), body\)/);
  assert.match(lua, /local original = \{\}/);
  assert.match(lua, /pcall\(loadLines, original\)/);
  assert.doesNotMatch(lua, /TM_DisinfectRagsBatch|TM_MakeSterileCompressSet/);
});

test("the bounded runtime hook runs after source mods and preserves dirty-sheets idempotence", () => {
  const info = fs.readFileSync(path.join(root, "mod.info"), "utf8");
  assert.match(info, /require=KnoxPacks;TerziMasasi/);
  assert.match(info, /loadModAfter=KnoxPacks;TerziMasasi/);
  assert.match(lua, /Events\.OnGameBoot\.Add\(applyDirtyFabricInputs\)/);
  assert.match(lua, /TRACE_LIMIT = 48/);
  assert.match(lua, /Base\.RippedSheetsDirty/);
});

test("Kahlua rewrites dirty fabric alternatives and rolls back a failed recipe load", () => {
  const jdkBin = path.resolve(root, "../.tools/jdk-25.0.5/bin");
  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dirty-fabric-contract-"));
  try {
    const harnessSource = path.resolve(root, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harnessSource]);
    const contractPath = path.join(tempDir, "dirty-fabric-contract.lua");
    const recipeSetup = recipeNames.map((name) => `recipes[${JSON.stringify(name)}] = makeRecipe(${JSON.stringify(name)})`).join("\n")
      + `\nrecipes["TM_WeaveRag"] = makeRecipe("TM_WeaveRag")`;
    const contract = `local traceLines = {}\nprint = function(line) traceLines[#traceLines + 1] = line end\n`;
    const luaSetup = String.raw`
local boot
Events = { OnGameBoot = { Add = function(callback) boot = callback end } }
local function parseInputs(body)
  local result = {}
  for line in string.gmatch(body, "[^\n]+") do
    line = string.gsub(line, "^%s+", "")
    line = string.gsub(line, "%s+$", "")
    if line ~= "" and line ~= "{ inputs {" and line ~= "} }" then
      if string.sub(line, -1) == "," then line = string.sub(line, 1, -2) end
      local saved = line
      result[#result + 1] = saved
    end
  end
  return result
end
local function makeRecipe(name)
  local recipe = { name = name, lines = { "item 2 [Base.RippedSheets] flags[Keep]", "item 1 tags[SewingNeedle] mode:keep" } }
  recipe.inputs = {
    size = function() return #recipe.lines end,
    get = function(_, index) local saved = recipe.lines[index + 1]; return { getOriginalLine = function() return saved end } end,
    clear = function() recipe.lines = {} end,
  }
  recipe.getInputs = function() return recipe.inputs end
  recipe.getName = function() return recipe.name end
  recipe.Load = function(_, _, body)
    recipe.lines = parseInputs(body)
    if name == "TM_WeaveRag" and string.find(body, "Base.RippedSheetsDirty", 1, true) then error("simulated load failure") end
  end
  return recipe
end
local recipes = {}
__RECIPE_SETUP__
local manager = { getCraftRecipe = function(_, name) return recipes[name] end }
getScriptManager = function() return manager end
`;
    const assertions = String.raw`
assert(type(boot) == "function", "OnGameBoot callback must register")
boot()
local sewn = table.concat(recipes["TM_SewSheet"].lines, "\n")
assert(string.find(sewn, "Base.RippedSheets;Base.RippedSheetsDirty", 1, true), "dirty sheets must be added: " .. sewn)
assert(string.find(sewn, "tags[SewingNeedle] mode:keep", 1, true), "tool input must remain intact")
local restored = table.concat(recipes["TM_WeaveRag"].lines, "\n")
assert(string.find(restored, "Base.RippedSheets]", 1, true), "failed reload must restore old inputs")
assert(not string.find(restored, "Base.RippedSheetsDirty", 1, true), "failed reload must not keep partial changes")
print("Kahlua contract passed: alternatives, preserved tools, rollback")
`;
    fs.writeFileSync(contractPath, contract + luaSetup.replace("__RECIPE_SETUP__", recipeSetup) + lua + assertions);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath,
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
