import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const tracePath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzzzzz_ChilaSeda_ViewpointGooseModelTrace.lua",
);
const previewPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzzzzzz_ChilaSeda_GooseAvatarPreview.lua",
);
const corpsePath = path.join(
  modRoot,
  "42/media/lua/client/zzzzz_ChilaSeda_ViewpointAnimalCorpsePrompt.lua",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("Canada goose trace reports selected avatar/corpse models once and stays bounded", () => {
  const trace = fs.readFileSync(tracePath, "utf8");
  const preview = fs.readFileSync(previewPath, "utf8");
  const corpse = fs.readFileSync(corpsePath, "utf8");
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(trace, /MAX_TRACE_LINES = 16/);
  assert.match(preview, /modelTrace\.capture, "animal-info-avatar", self\.animal/);
  assert.match(trace, /capture\("animal-info-avatar", animal\)/);
  assert.match(corpse, /capture\("world-corpse", body\)/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);

  const prelude = String.raw`
local logs = {}
print = function(message) logs[#logs + 1] = tostring(message) end
local labels = { info = function() return "original-info" end }
require = function(name)
    assert(name == "RRARAnimalLabels753", "only the RRAR animal label module is requested")
    return labels
end
local function animal(animalType, modelName, skeleton)
    local model = setmetatable({}, { __index = function(_, key)
        error("Java Model userdata must not be indexed as a Lua table: " .. tostring(key))
    end })
    local modelScript = { getName = function() return modelName .. "_Script" end }
    local visual = {
        getModelScript = function() return modelScript end,
        getModel = function() return model end,
        isSkeleton = function() return skeleton end,
    }
    return {
        getAnimalType = function() return animalType end,
        getAnimalVisual = function() return visual end,
    }
end
`;
  const checks = String.raw`
local goose = animal("rrar_canadagoose_goose", "RRARCanadaGoose783_Goose_Model", false)
assert(labels.info(goose) == "original-info", "avatar wrapper preserves RRAR labels")
labels.info(goose)
assert(#logs == 1 and logs[1]:find("source=animal-info-avatar", 1, true),
    "the avatar model is logged once when its info is opened")
assert(logs[1]:find("model=RRARCanadaGoose783_Goose_Model_Script", 1, true),
    "the trace uses the script name without indexing the Java Model")
assert(logs[1]:find("headless=false", 1, true), "normal model is identified")

local corpse = animal("rrar_canadagoose_goose", "RRARCanadaGoose783_Goose_Headless_Model", false)
ChilaSedaViewpointGooseModelTrace.capture("world-corpse", corpse)
ChilaSedaViewpointGooseModelTrace.capture("world-corpse", corpse)
assert(#logs == 2 and logs[2]:find("source=world-corpse", 1, true),
    "the world corpse model is logged once")
assert(logs[2]:find("headless=true", 1, true), "headless selection is identified")

ChilaSedaViewpointGooseModelTrace.capture("world-corpse",
    animal("amr_chicken_hen", "Hen_Model", false))
assert(#logs == 2, "other animal species are ignored")
for index = 1, 30 do
    ChilaSedaViewpointGooseModelTrace.capture("world-corpse",
        animal("rrar_canadagoose_goose", "Goose_Model_" .. tostring(index), false))
end
assert(#logs == 16, "trace output stops at the 16-line limit")
`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-goose-model-trace-"));
  try {
    const contractPath = path.join(tempDir, "viewpoint-goose-model-trace.lua");
    fs.writeFileSync(contractPath, prelude + trace + checks, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", gameJar, "-d", tempDir,
      path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java"),
    ]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${gameJar};${tempDir}`,
      "LuaCompileContract", contractPath,
    ], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
