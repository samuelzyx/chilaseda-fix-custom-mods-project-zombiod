import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourceRoot = path.join(modRoot, "Source/chilaseda/viewpointhalo");
const targetSource = fs.readFileSync(path.join(sourceRoot, "ViewpointModelFootprintTarget.java"), "utf8");
const bodySource = fs.readFileSync(path.join(sourceRoot, "ViewpointAnimalBodyFootprintTarget.java"), "utf8");
const corpseLua = fs.readFileSync(
  path.join(modRoot, "42/media/lua/client/zzzzz_ChilaSeda_ViewpointAnimalCorpsePrompt.lua"),
  "utf8",
);
const chargerLua = fs.readFileSync(
  path.join(modRoot, "42/media/lua/client/zzzzzzzz_ChilaSeda_ViewpointBatteryCharger.lua"),
  "utf8",
);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const viewpointJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/java/client/Viewpoint.jar";
const zombieBuddyJar =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3619862853/mods/ZombieBuddy/libs/ZombieBuddy.jar";
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("Viewpoint target picking follows model and sprite-grid footprints", () => {
  assert.match(targetSource, /methodName = "find"/);
  assert.match(bodySource, /methodName = "body"/);
  assert.match(targetSource, /sprite\.getSpriteGrid\(\)/);
  assert.match(targetSource, /modelScript\.loadedModel\.mesh/);
  assert.match(targetSource, /MAX_TILE_RADIUS = 5/);
  assert.match(bodySource, /animalRadiusForLua/);
  assert.match(corpseLua, /aimRadiusForBody\(body, bridge/);
  assert.match(corpseLua, /screenDistance <= aimRadius \* aimRadius/);
  assert.match(chargerLua, /chargerInVisibleFootprint/);
  assert.match(chargerLua, /"route=" \.\. route/);

  for (const archive of [gameJar, viewpointJar, zombieBuddyJar]) {
    assert.ok(fs.existsSync(archive), `required archive missing: ${archive}`);
  }
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-model-footprint-"));
  try {
    const classes = [
      path.join(sourceRoot, "ViewpointModelFootprintTarget.java"),
      path.join(sourceRoot, "ViewpointAnimalBodyFootprintTarget.java"),
      path.join(modRoot, "tests/ModelFootprintContract.java"),
    ];
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", `${gameJar};${viewpointJar};${zombieBuddyJar}`,
      "-d", tempDir, ...classes,
    ]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${tempDir};${gameJar};${viewpointJar};${zombieBuddyJar}`,
      "chilaseda.viewpointhalo.ModelFootprintContract",
    ], { encoding: "utf8" });
    assert.match(output, /contract passed \(12 checks\)/);

    const targets = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", viewpointJar, "-p", "viewpoint.interact.MouseTargets",
    ], { encoding: "utf8" });
    assert.match(targets, /find\(viewpoint\.render\.MousePick\$Hit, zombie\.iso\.IsoCell\)/);
    assert.match(targets, /body\(zombie\.iso\.IsoCell, double, double, double, int, int, int\)/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
