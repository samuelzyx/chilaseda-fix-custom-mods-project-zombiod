import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const buildLua = fs.readFileSync(path.join(modRoot, "42/media/lua/client/Viewpoint_Build.lua"), "utf8");
const vanillaPath = "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/server/BuildingObjects/ISBuildingObject.lua";
const vanilla = fs.readFileSync(vanillaPath, "utf8");
const woodenWall = fs.readFileSync(
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/server/BuildingObjects/ISWoodenWall.lua",
  "utf8",
);
const gameJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);
const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");

test("Viewpoint refreshes building validity before input and preview, including missing materials", () => {
  assert.match(vanilla, /function ISBuildingObject:haveMaterial\(square\)/);
  assert.match(vanilla, /if not self:haveMaterial\(square\) then\s+return false/);
  assert.match(vanilla, /draggingItem\.canBeBuild = draggingItem:isValid\(square, draggingItem\.north\)/);
  assert.match(woodenWall, /function ISWoodenWall:isValid\(square\)\s+if not self:haveMaterial\(square\) then return false end/);
  assert.match(buildLua, /if not isRender then ViewpointBuild\.refreshConstructionValidity\(cursor, square\) end\s+DoTileBuilding\(cursor, isRender, x, y, z, square\)/);
  assert.match(buildLua, /local valid = cursor\.canBeBuild/);
  assert.match(buildLua, /local TRACE_CONSTRUCTION_VALIDITY = true/);

  const fixture = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
Events = { OnGameStart = { Add = function() end } }
Viewpoint = { Loot = { viewOn = function() return true end } }
`;
  const checks = String.raw`
local square = {}
local checkedSquare = nil
local cursor = {
    Type = "ISWoodenWall",
    canBeBuild = true,
    haveMaterial = function(self) return self.materialsAvailable end,
    isValid = function(self, target)
        checkedSquare = target
        return self:haveMaterial(target) and self.targetIsFree
    end,
    materialsAvailable = false,
    targetIsFree = true,
}
assert(ViewpointBuild.refreshConstructionValidity(cursor, square) == false)
assert(cursor.canBeBuild == false, "stale green validity clears when materials are missing")
assert(checkedSquare == square, "vanilla validation receives the pointed square")
local staleCleared = false
for _, message in ipairs(logs) do
    if message:find("construction-validity previous=true current=false reason=isValid-false", 1, true) then staleCleared = true end
end
assert(staleCleared, "stale green fallback is traceable")
cursor.materialsAvailable = true
assert(ViewpointBuild.refreshConstructionValidity(cursor, square) == true)
assert(cursor.canBeBuild == true, "complete materials and a valid target stay buildable")
cursor.targetIsFree = false
assert(ViewpointBuild.refreshConstructionValidity(cursor, square) == false)
assert(cursor.canBeBuild == false, "blocked targets remain invalid")
cursor.canBeBuild = true
cursor.isValid = function() error("unexpected validity exception") end
assert(ViewpointBuild.refreshConstructionValidity(cursor, square) == false)
assert(cursor.canBeBuild == false, "validation errors fail closed")
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-construction-validity-"));
  try {
    const luaFile = path.join(tempDir, "construction-material-validity-contract.lua");
    fs.writeFileSync(luaFile, `${fixture}\n${buildLua}\n${checks}`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "ForageCalibrationKahluaContract", luaFile],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
