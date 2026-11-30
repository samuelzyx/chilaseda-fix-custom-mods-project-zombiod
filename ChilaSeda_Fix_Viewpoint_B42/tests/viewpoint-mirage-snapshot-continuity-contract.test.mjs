import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzz_ChilaSeda_ViewpointMirageSnapshotContinuity.lua",
);
const mirageCorePath =
  "J:/SteamLibrary/steamapps/workshop/content/108600/3770186452/mods/MirageWardrobe/42.0/media/lua/client/MirageWardrobeCore.lua";
const gameRoot = "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("normal Viewpoint render retains the last Mirage snapshot until replacement capture", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const lua = fs.readFileSync(luaPath, "utf8");
  const mirageCore = fs.readFileSync(mirageCorePath, "utf8");
  assert.match(modInfo, /^loadModAfter=.*MirageWardrobe42/m);
  assert.match(mirageCore, /MirageWardrobeCore\.beginAppearanceRenderBridge = function \(player\)[\s\S]*?snapshotFresh/);
  assert.match(mirageCore, /snapshot\.revision == revision and\s+snapshot\.clean == desiredClean[\s\S]*?snapshot\.sourceSignature == sourceSignature/);
  assert.match(mirageCore, /pending\.requiresModelReset ~= false/);
  assert.match(mirageCore, /captureCleanAppearanceTextures\([\s\S]*?pending\.requiresModelReset ~= false/);
  assert.match(mirageCore, /Events\.OnClothingUpdated\.Add\(MirageWardrobeCore\.onWardrobeClothingUpdated\)/);
  assert.match(lua, /Events\.OnClothingUpdated\.Add\(keepLastValidSnapshot\)/);
  assert.doesNotMatch(lua, /OnTick|OnRenderTick|OnPostRender|trace|print\(/);

  assert.ok(fs.existsSync(gameJar), `PZ archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-mirage-continuity-"));
  try {
    const harness = path.join(modRoot, "tests/ForageCalibrationKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const classpath = `${tempDir};${gameJar}`;
    const java = path.join(jdkBin, "java.exe");
    const fixture = String.raw`
local function makeEvent()
    local event = { callbacks = {} }
    function event.Add(callback) table.insert(event.callbacks, callback) end
    return event
end
Events = { OnClothingUpdated = makeEvent() }
local player = {}
local otherPlayer = {}
getPlayer = function() return player end
local signature = "new-physical-outfit"
local calls = { signature = 0, revision = 0, tracking = 0, clean = 0 }
local worn, body, attached = {}, {}, {}
local snapshot = {
    revision = 4,
    sourceSignature = "old-outfit",
    clean = true,
    wornItems = worn,
    bodyVisuals = body,
    attachedItems = attached,
}
local pending = { desired = true, delay = 2, requiresModelReset = true }
MirageWardrobeCore = {
    cleanAppearancePending = { [player] = pending },
    activeAppearanceSnapshots = { [player] = snapshot },
    appearanceRenderBridges = {},
    appearanceCapturePlayers = {},
    getAppearanceRevision = function(currentPlayer)
        assert(currentPlayer == player)
        calls.revision = calls.revision + 1
        return 5
    end,
    getAppearanceSourceSignature = function(currentPlayer)
        assert(currentPlayer == player)
        calls.signature = calls.signature + 1
        return signature
    end,
    isCleanAppearanceEnabled = function(currentPlayer)
        assert(currentPlayer == player)
        calls.clean = calls.clean + 1
        return true
    end,
    shouldTrackAppearance = function(currentPlayer)
        assert(currentPlayer == player)
        calls.tracking = calls.tracking + 1
        return true
    end,
}
` + fs.readFileSync(luaPath, "utf8") + String.raw`
assert(MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityInstalled == true)
assert(#Events.OnClothingUpdated.callbacks == 1,
    "snapshot continuity must subscribe only to clothing changes")
Events.OnClothingUpdated.callbacks[1](player)
assert(snapshot.revision == 5 and snapshot.sourceSignature == "new-physical-outfit",
    "the last valid snapshot identity must track the changed physical outfit")
assert(pending.requiresModelReset == false,
    "a normal clothing change must reuse the native queued model reset")
assert(snapshot.wornItems == worn and snapshot.bodyVisuals == body
        and snapshot.attachedItems == attached,
    "continuity must retain the cached skin and detached clothing objects")
assert(calls.signature == 1 and calls.revision == 1 and calls.tracking == 1,
    "one clothing event should perform one bounded cache handoff")

local beforeNoPending = calls.signature
MirageWardrobeCore.cleanAppearancePending[player] = nil
Events.OnClothingUpdated.callbacks[1](player)
assert(calls.signature == beforeNoPending,
    "events without a pending replacement must not inspect or rewrite the cache")
local freshSnapshot = {
    revision = 6,
    sourceSignature = "captured-outfit",
    clean = true,
    wornItems = {},
    bodyVisuals = {},
    attachedItems = {},
}
MirageWardrobeCore.activeAppearanceSnapshots[player] = freshSnapshot
Events.OnClothingUpdated.callbacks[1](player)
assert(freshSnapshot.revision == 6 and freshSnapshot.sourceSignature == "captured-outfit",
    "a successfully replaced cache must remain owned by Mirage")

MirageWardrobeCore.cleanAppearancePending[player] = pending
local beforeRemote = calls.signature
Events.OnClothingUpdated.callbacks[1](otherPlayer)
assert(calls.signature == beforeRemote,
    "remote player clothing must not touch Jill's cached snapshot")

MirageWardrobeCore.appearanceRenderBridges[player] = {}
Events.OnClothingUpdated.callbacks[1](player)
assert(calls.signature == beforeRemote,
    "an active render bridge must not stamp its detached signature as physical")
MirageWardrobeCore.appearanceRenderBridges[player] = nil

pending.requiresModelReset = true
MirageWardrobeCore.isCleanAppearanceEnabled = function() return false end
Events.OnClothingUpdated.callbacks[1](player)
assert(freshSnapshot.revision == 6 and freshSnapshot.sourceSignature == "captured-outfit",
    "a snapshot from another Clean Appearance mode must not be relabeled")
assert(pending.requiresModelReset == true,
    "a mode mismatch must not suppress a reset needed for another appearance state")

pending.requiresModelReset = true
MirageWardrobeCore.isCleanAppearanceEnabled = function() return true end
MirageWardrobeCore.getAppearanceSourceSignature = function() return nil end
Events.OnClothingUpdated.callbacks[1](player)
assert(pending.requiresModelReset == true,
    "if the replacement source signature is unavailable, retain Mirage's reset fallback")
print("Mirage snapshot continuity fixture passed")
`;
    const fixturePath = path.join(tempDir, "ViewpointMirageSnapshotContinuityFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const output = execFileSync(
      java,
      ["-classpath", classpath, "ForageCalibrationKahluaContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Viewpoint Kahlua contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
