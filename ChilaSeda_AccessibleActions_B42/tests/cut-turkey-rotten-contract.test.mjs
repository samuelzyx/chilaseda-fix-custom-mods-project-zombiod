import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const recipePath = path.join(modRoot, "42/media/scripts/recipes/ChilaSeda_CutTurkeyRotten.txt");
const tracePath = path.join(modRoot, "42/media/lua/shared/ChilaSeda_CutTurkeyRottenTrace.lua");
const gameRoot = process.env.PZ_PROJECT_ZOMBOID_DIR ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const vanillaPath = path.join(gameRoot, "media/scripts/generated/recipes/recipes_cooking.txt");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");

test("CutTurkey keeps vanilla behavior and permits a rotten turkey", () => {
  const vanillaText = fs.readFileSync(vanillaPath, "utf8");
  const localText = fs.readFileSync(recipePath, "utf8");
  const vanillaRecipe = recipeBlock(vanillaText, "CutTurkey");
  const localRecipe = recipeBlock(localText, "CutTurkey");

  assert.match(vanillaRecipe, /item 1 \[Base\.TurkeyWhole\] flags\[InheritFoodAge;ItemCount\]/);
  assert.match(localRecipe, /item 1 \[Base\.TurkeyWhole\] flags\[AllowRottenItem;InheritFoodAge;ItemCount\]/);
  assert.equal(normalize(localRecipe.replace("AllowRottenItem;", "")), normalize(vanillaRecipe),
    "the local definition should differ from vanilla only by AllowRottenItem");

  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /^modversion=1\.0\.60$/m);
  assert.match(modInfo, /loadModAfter=.*LongTermPreservationExtended/);

  const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
  const tempDir = fs.mkdtempSync(path.join(import.meta.dirname, "cut-turkey-kahlua-"));
  try {
    const harness = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", tracePath, "--compile-only"], {
      cwd: gameRoot,
      encoding: "utf8",
    });
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  const trace = fs.readFileSync(tracePath, "utf8");
  assert.match(trace, /ScriptManager\.instance:getCraftRecipe\("CutTurkey"\)/);
  assert.match(trace, /recipe-check result=loaded id=CutTurkey/);
  assert.match(trace, /recipe-check result=fallback reason=recipe-unavailable/);
  assert.match(trace, /local TRACE_ENABLED = true/);
});

function recipeBlock(text, recipeName) {
  const start = text.indexOf(`craftRecipe ${recipeName}`);
  assert.notEqual(start, -1, `craftRecipe ${recipeName} must exist`);
  const open = text.indexOf("{", start);
  assert.notEqual(open, -1, `craftRecipe ${recipeName} must have a body`);
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === "{") depth += 1;
    if (text[index] === "}") depth -= 1;
    if (depth === 0) return text.slice(start, index + 1);
  }
  assert.fail(`craftRecipe ${recipeName} has unbalanced braces`);
}

function normalize(text) {
  return text.replace(/\s+/g, "");
}
