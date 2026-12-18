import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(modRoot, "42/media/lua/client/zzzzz_ChilaSeda_ResumeInventoryWork_B42.lua");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("only weapon sharpening recipes allow walking and preserve vanilla restrictions", () => {
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const source = fs.readFileSync(sourcePath, "utf8");
  const constantsStart = source.indexOf("local SHARPEN_TRACE_ENABLED = true");
  const constantsEnd = source.indexOf("local unpackValues", constantsStart);
  const helpersStart = source.indexOf("local function sharpenTrace(", constantsEnd);
  const helpersEnd = source.indexOf("if type(originalDryMyselfMenu)", helpersStart);
  assert.ok(constantsStart >= 0 && constantsEnd > constantsStart);
  assert.ok(helpersStart >= 0 && helpersEnd > helpersStart);
  assert.match(source, /allowSharpenWhileWalking\(action\)\s+local shared = ChilaSedaAccessibleActions/);
  assert.match(source, /MAX_SHARPEN_TRACE_LINES = 16/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sharpen-walking-"));
  try {
    const harnessSource = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harnessSource]);
    execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", sourcePath, "--compile-only"], {
      cwd: path.dirname(gameJar), encoding: "utf8",
    });
    const contractPath = path.join(tempDir, "sharpen-walking.lua");
    const contract = `local TAG = "[ChilaSeda_InventoryWorkResume] "\nlocal logs = {}\nprint = function(message) logs[#logs + 1] = message end\n`
      + source.slice(constantsStart, constantsEnd)
      + source.slice(helpersStart, helpersEnd)
      + `local function action(name, awkward, run, aim)\n`
      + `  return { craftRecipe = { getName = function() return name end }, stopOnWalk = true, stopOnRun = run, stopOnAim = aim, character = { hasAwkwardHands = function() return awkward end } }\nend\n`
      + `local good = action("SharpenBlade", false, true, false); allowSharpenWhileWalking(good)\n`
      + `assert(good.stopOnWalk == false and good.stopOnRun == true and good.stopOnAim == false)\n`
      + `local file = action("SharpenBladePoorlyWithFile", false, true, true); allowSharpenWhileWalking(file)\n`
      + `assert(file.stopOnWalk == false and file.stopOnRun == true and file.stopOnAim == true)\n`
      + `local awkward = action("SharpenBlade", true, true, false); allowSharpenWhileWalking(awkward); assert(awkward.stopOnWalk == true)\n`
      + `local saw = action("FixSaw", false, true, false); allowSharpenWhileWalking(saw); assert(saw.stopOnWalk == true)\n`
      + `local stone = action("SharpenBladeWithGrindstone", false, true, false); allowSharpenWhileWalking(stone); assert(stone.stopOnWalk == true)\n`
      + `local other = action("CutWood", false, true, false); allowSharpenWhileWalking(other); assert(other.stopOnWalk == true)\n`
      + `assert(#logs == 3, "trace should cover both allowed recipes and awkward-hands fallback")\n`;
    fs.writeFileSync(contractPath, contract, "utf8");
    execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath], {
      cwd: path.dirname(gameJar), encoding: "utf8",
    });
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
