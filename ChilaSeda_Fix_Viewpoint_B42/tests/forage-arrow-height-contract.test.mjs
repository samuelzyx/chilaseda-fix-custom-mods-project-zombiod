import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const panelPath = path.join(
  modRoot,
  "42/media/lua/client/ChilaSeda_ViewpointNativeForageHeightCalibration.lua",
);
const panel = fs.readFileSync(panelPath, "utf8");
const projection = fs.readFileSync(
  path.join(modRoot, "Source/chilaseda/viewpointhalo/ForagingArrowCameraProjection.java"),
  "utf8",
);

test("floor arrow height is a global saved and live calibration", () => {
  assert.match(projection, /float localSceneLift = sceneLift\(lift, arrowX, arrowZ\)[\s\S]*?nativeGroundArrowOffset\(\)[\s\S]*?float arrowY = playerHeight \+ localSceneLift \+ groundArrowOffset/);
  assert.match(projection, /event=projected pinIndex=[\s\S]*?arrowOffset=[\s\S]*?arrowY=/);
  assert.match(projection, /event=fallback reason=/);
  assert.match(projection, /integrated-forage-disabled/);
  assert.match(projection, /camera-projection-singular/);
  assert.match(projection, /MAX_PROJECTION_TRACES = 32/);
  assert.match(panel, /groundArrowEntry = ISTextEntryBox:new/);
  assert.match(panel, /CalibrationWindow:onGroundArrowLower/);
  assert.match(panel, /CalibrationWindow:onGroundArrowRaise/);
  assert.match(panel, /groundArrowOffset = arrowHeight/);
  assert.match(panel, /writer:write\("# Viewpoint Foraging manual pin settings v4/);
  assert.match(panel, /global,%.3f,%.3f,%.3f,%.3f/);
  assert.match(panel, /anchor,%.4f,%.4f,%.4f,%.3f,%.3f,%.3f/);
  assert.match(panel, /setPreview\(self\.originX, self\.originY, settings\.offset,[\s\S]*?settings\.groundArrowOffset/);

  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const jdkBin = resolveJdkBin(modRoot);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-arrow-height-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const moduleBody = panel.replace(/\s*return Calibration\s*$/, "\nreturn Calibration");
    assert.notEqual(moduleBody, panel, "the real calibration module should export its API");
    const fixture = `
local savedConfig = ""
local function makeEvent() return { Add = function() end } end
Events = { OnGameStart = makeEvent(), OnTick = makeEvent(), OnTickEvenPaused = makeEvent() }
require = function() return true end
ISPanel = {
    derive = function() return {} end,
    new = function() return {} end,
    prerender = function() end,
    onMouseUp = function() end,
    onMouseUpOutside = function() end,
}
getFileReader = function()
    if savedConfig == "" then return nil end
    local lines, index = {}, 0
    for line in string.gmatch(savedConfig, "[^\\n]+") do lines[#lines + 1] = line end
    return {
        readLine = function()
            index = index + 1
            return lines[index]
        end,
        close = function() end,
    }
end
getFileWriter = function()
    savedConfig = ""
    return {
        write = function(_, value) savedConfig = savedConfig .. value end,
        close = function() end,
    }
end
local function loadCalibrationModule()
${moduleBody}
end

local first = loadCalibrationModule()
assert(first.getGroundArrowOffsetAt(0, 0) == 0, "unanchored floor arrows should use zero offset")
assert(first.saveAt(0, 0, 3, 1, 1, 1, 4), "first area should save")
assert(first.saveAt(20, 0, 5, 1, 1, 1, 14), "second area should save")
assert(string.find(savedConfig, "manual pin settings v4", 1, true), "new config should use v4")
assert(string.find(savedConfig, "global,1.000,1.000,1.000,14.000", 1, true),
    "the latest arrow offset should be stored on the global config line")
assert(string.find(savedConfig, "anchor,0.0000,0.0000,3.0000,1.000,1.000,1.000", 1, true),
    "anchors should store pin height and zoom without an arrow offset")
assert(first.getGroundArrowOffsetAt(0, 0) == 14 and first.getGroundArrowOffsetAt(200, 200) == 14,
    "saving arrow height should update the global value at every location")

local loaded = loadCalibrationModule()
local exact = loaded.getGroundArrowOffsetAt(0, 0)
assert(exact == 14, "global arrow offset should survive reload")
local middle = loaded.getGroundArrowOffsetAt(10, 0)
assert(middle == 14 and loaded.getGroundArrowOffsetAt(200, 200) == 14,
    "all areas should use the same global arrow offset")
local pinMiddle = loaded.getOffsetAt(10, 0)
assert(math.abs(pinMiddle - 4) < 0.001, "the existing pin height should remain independent")

assert(loaded.setPreview(100, 100, 0, 1, 1, 1, -12), "live preview should accept a bounded arrow offset")
assert(loaded.getGroundArrowOffsetAt(100, 100) == -12, "preview should move only the floor arrow setting")
loaded.clearPreview()
assert(loaded.getGroundArrowOffsetAt(100, 100) == 14, "clearing preview should restore the global setting")

assert(loaded.saveAt(40, 0, 0, 1, 1, 1, 100), "out-of-range input should be safely clamped")
assert(loaded.getGroundArrowOffsetAt(40, 0) == 64 and loaded.getGroundArrowOffsetAt(-200, 400) == 64,
    "global floor arrow offset should clamp consistently everywhere")

savedConfig = "# legacy settings\\nglobal,1.000,1.000,1.000\\nanchor,2.0000,3.0000,4.0000,1.000,1.000,1.000,4.000\\nanchor,8.0000,9.0000,5.0000,1.000,1.000,1.000,12.000\\n"
local legacy = loadCalibrationModule()
assert(legacy.getGroundArrowOffsetAt(2, 3) == 12 and legacy.getGroundArrowOffsetAt(50, 50) == 12,
    "legacy arrow offsets should migrate from the latest saved anchor to one global value")
assert(legacy.saveAt(8, 9, 5, 1, 1, 1, legacy.getGroundArrowOffsetAt(8, 9)), "migrated config should resave")
assert(string.find(savedConfig, "global,1.000,1.000,1.000,12.000", 1, true),
    "migration should persist the shared arrow height")
assert(not string.find(savedConfig, "anchor,2.0000,3.0000,4.0000,1.000,1.000,1.000,4.000", 1, true),
    "resaved anchors should no longer store arrow heights")
`;
    const fixturePath = path.join(tempDir, "arrow-height.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("a visible item picture suppresses only its projected direction arrow", () => {
  assert.match(projection, /public static boolean shouldSuppressProjectedArrow\(boolean pinShown, boolean hasObjectPicture\)/);
  assert.match(projection, /shouldSuppressProjectedArrow\(shown\[index\], pictures\[index\] != null\)\)\s*\{\s*traceSuppressedArrow\(index\);\s*return true;/);
  assert.match(projection, /event=suppressed pinIndex=[\s\S]*?reason=visible-object-picture/);
  assert.match(projection, /frame\.scene\.groundDraws\.arrow\(/);
  assert.doesNotMatch(projection, /frame\.scene\.groundDraws\.pin\(/);

  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const javaJarName = modInfo.match(/^javaJarFile=(.+)$/m)?.[1];
  assert.ok(javaJarName, "Viewpoint mod.info must identify its Java artifact");
  const javaJar = path.join(modRoot, "42", javaJarName);
  assert.ok(fs.existsSync(javaJar), `Viewpoint Java artifact not found: ${javaJar}`);
  const viewpointJar = "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/java/client/Viewpoint.jar";
  assert.ok(fs.existsSync(viewpointJar), `Workshop Viewpoint archive not found: ${viewpointJar}`);
  const zombieBuddyJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/ZombieBuddy.jar";
  assert.ok(fs.existsSync(zombieBuddyJar), `ZombieBuddy archive not found: ${zombieBuddyJar}`);

  const jdkBin = resolveJdkBin(modRoot);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-forage-arrow-suppression-"));
  try {
    const javaSource = path.join(modRoot, "Source/chilaseda/viewpointhalo/ForagingArrowCameraProjection.java");
    const harness = path.join(modRoot, "tests/ForagingArrowSuppressionContract.java");
    const dependencyPath = `${gameJar};${viewpointJar};${javaJar};${zombieBuddyJar}`;
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", dependencyPath, "-d", tempDir, javaSource, harness]);
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${tempDir};${dependencyPath}`, "chilaseda.viewpointhalo.ForagingArrowSuppressionContract",
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(result, /forage arrow suppression contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
