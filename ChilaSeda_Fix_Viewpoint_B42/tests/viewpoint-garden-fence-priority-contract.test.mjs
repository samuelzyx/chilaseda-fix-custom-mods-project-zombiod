import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/zzzzzzzzz_ChilaSeda_ViewpointGardenFencePriority.lua");
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const viewpointJar = "J:/SteamLibrary/steamapps/workshop/content/108600/3809306528/mods/Viewpoint/42/media/java/client/Viewpoint.jar";
const jdkBin = resolveJdkBin(modRoot);

test("Viewpoint puts the reticle-picked fence action first when fence and ground squares differ", () => {
  assert.match(modInfo, /^id=ChilaSeda_Fix_Viewpoint_B42$/m);
  assert.match(modInfo, /^versionMin=42\.21$/m);
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  assert.match(modInfo, /^loadModAfter=.*Viewpoint/m);
  assert.ok(lua.includes('picked=" .. tostring(targetKind)'));
  assert.match(lua, /climb=first/);
  assert.match(lua, /path=ViewpointInteract\.finish action=Pasar-por-encima/);
  assert.match(lua, /MAX_TRACE_LINES, traceLines = 24, 0/);
  assert.ok(fs.existsSync(gameJar));
  assert.ok(fs.existsSync(viewpointJar));

  const javap = path.join(jdkBin, "javap.exe");
  const api = execFileSync(javap, [
    "-classpath", viewpointJar, "-p", "-constants", "viewpoint.interact.MouseTargets",
  ], { encoding: "utf8" });
  assert.match(api, /public static final int HOPPABLE = 4/);
  assert.match(api, /public static zombie\.iso\.IsoObject picked\(int\)/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-garden-fence-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const classpath = tempDir + ";" + gameJar + ";" + viewpointJar;
    const java = path.join(jdkBin, "java.exe");
    const compilePath = path.join(tempDir, "compile.lua");
    fs.writeFileSync(compilePath, lua, "utf8");
    execFileSync(java, ["-classpath", classpath, "ForageCalibrationKahluaContract", compilePath, "--compile-only"], {
      cwd: gameRoot,
    });

    const fixtureLines = [
      "local logs = {}",
      "ChilaSedaDiagnosticTraceFocusMode = true",
      "print = function(message) table.insert(logs, tostring(message)) end",
      "local square, fenceSquare, otherSquare = {}, {}, {}",
      "local fence = {}",
      "local selected = fence",
      "local forceThumpable = false",
      "local forceCollectionFailure = false",
      "local includeGroundClimb = false",
      "local player = { getPlayerNum = function() return 0 end }",
      "function fence:getSquare() return fenceSquare end",
      "function fence:isHoppable() return true end",
      "assert(fenceSquare ~= square, \"fixture must reproduce a fence attached to a different square than the ground target\")",
      "getText = function(key) assert(key == \"ContextMenu_Climb_over\"); return \"Brincar cerca\" end",
      "ISWorldObjectContextMenu = { onClimbOverFence = function(objects, target, direction, playerNum)",
      "  ViewpointInteract.climbInvoked = objects[1] == fence and target == fence and playerNum == 0",
      "end }",
      "local pickedKind",
      "luajava = { bindClass = function(name)",
      "  assert(name == \"viewpoint.interact.MouseTargets\", \"unexpected Java target API\")",
      "  return { HOPPABLE = 4, THUMPABLE = 3, picked = function(kind) pickedKind = kind; if forceThumpable and kind == 4 then return nil end; return selected end }",
      "end }",
      "ViewpointInteractOrder = { sort = function(list)",
      "  table.sort(list, function(a, b) return a.first == true and b.first ~= true end)",
      "  return list",
      "end }",
      "ViewpointInteractIcons = { ground = function() return \"ground-icon\" end }",
      "ViewpointInteract = {",
      "  menu = function() return { hideAndChildren = function() end } end,",
      "  build = function(_, objects, targetSquare)",
      "    if objects[1] == fence then assert(targetSquare == fenceSquare, \"fence actions must use the fence square\")",
      "    else assert(targetSquare == square, \"ground context must use the hovered square\") end",
      "    return true, { kind = objects[1] == fence and \"fence\" or \"other\" }",
      "  end,",
      "  state = function(object, objects)",
      "    return { object = object, worldobjects = objects, skip = {}, own = {}, first = {}, rank = {} }",
      "  end,",
      "  collect = function(context, _, _, out, state)",
      "    if context.kind == \"fence\" and state.object == fence and not forceCollectionFailure then",
      "      table.insert(out, { name = \"Subir valla\", target = fence, fn = function() end, enabled = true })",
      "    end",
      "  end,",
      "  label = function(action) return action.name end,",
      "  finish = function(list, title)",
      "    table.sort(list, function(a, b) if a.first ~= b.first then return a.first == true end return false end)",
      "    ViewpointInteract.actions = list",
      "    local labels = {}",
      "    for index, action in ipairs(list) do labels[index] = action.name end",
      "    return { title = title, labels = labels }",
      "  end,",
      "}",
      "ViewpointInteractIcons = { thing = function(object) assert(object == fence); return \"fence-icon\" end }",
      "ViewpointGround = { harvest = function(_, targetSquare)",
      "  assert(targetSquare == square, \"original ground result must be preserved\")",
      "  ViewpointInteract.target = { square = targetSquare, ground = true }",
      "  local actions = { { name = \"Cavar surco con las manos\", enabled = true, first = true } }",
      "  if includeGroundClimb then table.insert(actions, { name = \"Pasar por encima\", fn = ISWorldObjectContextMenu.onClimbOverFence, args = { {}, fence, nil, 0, n = 4 }, enabled = true, first = true }) end",
      "  table.insert(actions, { name = \"Quitar hierba\", enabled = true })",
      "  return ViewpointInteract.finish(actions, \"JARDINERIA\", #actions, \"ground-icon\")",
      "end }",
    ];
    const postlude = [
      "local result = ViewpointGround.harvest(player, square)",
      "assert(pickedKind == 4, \"verified HOPPABLE target kind must be queried\")",
      "assert(#result.labels == 4 and result.labels[1] == \"Brincar cerca\" and result.labels[2] == \"Subir valla\"",
      "  and result.labels[3] == \"Cavar surco con las manos\", \"fence climb must precede fence and tile options even when their squares differ\")",
      "assert(ViewpointInteract.actions[1].chilaSedaFencePrimary == true and ViewpointInteract.actions[1].first == true,",
      "  \"the native climb action must be marked as the primary action\")",
      "assert(ViewpointInteract.target.object == fence and ViewpointInteract.target.ground ~= true, \"menu target must remain the selected fence\")",
      "ViewpointInteract.actions[1].fn(unpack(ViewpointInteract.actions[1].args, 1, ViewpointInteract.actions[1].n))",
      "assert(ViewpointInteract.climbInvoked == true, \"the primary action must call the native fence-climb callback with its original arguments\")",
      "forceThumpable = true",
      "local lowerAim = ViewpointGround.harvest(player, square)",
      "assert(pickedKind == 3 and lowerAim.labels[1] == \"Brincar cerca\" and lowerAim.labels[2] == \"Subir valla\",",
      "  \"a picked same-square hoppable thumpable must put the climb action first when HOPPABLE misses\")",
      "forceCollectionFailure = true",
      "local collectionFallback = ViewpointGround.harvest(player, square)",
      "assert(collectionFallback.labels[1] == \"Brincar cerca\" and collectionFallback.labels[2] == \"Cavar surco con las manos\",",
      "  \"the native climb action must stay first even when Viewpoint cannot collect fence-specific actions\")",
      "local nativeClimb = ISWorldObjectContextMenu.onClimbOverFence",
      "ISWorldObjectContextMenu.onClimbOverFence = nil",
      "local suppressed = ViewpointGround.harvest(player, square)",
      "assert(suppressed == nil, \"a confirmed hoppable fence must never fall back to the soil menu when climb action is unavailable\")",
      "ISWorldObjectContextMenu.onClimbOverFence = nativeClimb",
      "forceCollectionFailure = false",
      "forceThumpable = false",
      "selected = { getSquare = function() return otherSquare end }",
      "includeGroundClimb = true",
      "local nativeGroundList = ViewpointGround.harvest(player, square)",
      "assert(nativeGroundList.labels[1] == \"Pasar por encima\" and nativeGroundList.labels[2] == \"Cavar surco con las manos\",",
      "  \"when the native ground list already contains fence climbing, it must be promoted ahead of digging\")",
      "includeGroundClimb = false",
      "forceCollectionFailure = false",
      "forceThumpable = false",
      "local fallback = ViewpointGround.harvest(player, square)",
      "assert(#fallback.labels == 2 and fallback.labels[1] == \"Cavar surco con las manos\",",
      "  \"another square must not inject fence actions\")",
      "local directList = { { name = \"Cavar surco con las manos\", first = true }, { name = \"Pasar por encima\", fn = ISWorldObjectContextMenu.onClimbOverFence } }",
      "local directResult = ViewpointInteract.finish(directList, \"JARDINERIA\", 2, \"ground-icon\")",
      "assert(directResult.labels[1] == \"Pasar por encima\" and directResult.labels[2] == \"Cavar surco con las manos\",",
      "  \"the generic Viewpoint finish path must promote fence traversal even when the gardening wrapper does not run\")",
      "local wrappedCallbackList = { { name = \"Cavar surco con las manos\", first = true }, { name = \"Brincar cerca\", fn = function() end } }",
      "local wrappedCallbackResult = ViewpointInteract.finish(wrappedCallbackList, \"JARDINERIA\", 2, \"ground-icon\")",
      "assert(wrappedCallbackResult.labels[1] == \"Brincar cerca\" and wrappedCallbackResult.labels[2] == \"Cavar surco con las manos\",",
      "  \"the translated native climb label must be promoted when Viewpoint wraps its callback identity\")",
      "assert(table.concat(logs, \"\\n\"):find(\"menu result=prioritized target=hoppable%-fence picked=HOPPABLE climb=first\"),",
      "  \"selected fence and primary climb action must have a trace marker\")",
      "assert(#logs <= 24, \"trace must remain bounded\")",
      "print(\"Viewpoint fence/gardening priority fixture passed\")",
    ];
    const fixturePath = path.join(tempDir, "GardenFencePriorityFixture.lua");
    fs.writeFileSync(fixturePath, fixtureLines.join("\n") + "\n" + lua + "\n" + postlude.join("\n"), "utf8");
    const output = execFileSync(java, [
      "-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath,
    ], { cwd: gameRoot, encoding: "utf8" });
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
