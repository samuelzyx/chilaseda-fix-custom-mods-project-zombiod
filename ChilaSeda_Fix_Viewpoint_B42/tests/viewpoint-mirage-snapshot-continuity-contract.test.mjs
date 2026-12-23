import { resolveJdkBin } from "./contract-paths.mjs";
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
const jdkBin = resolveJdkBin(modRoot);

test("normal Viewpoint render retains the last Mirage snapshot until replacement capture", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const lua = fs.readFileSync(luaPath, "utf8");
  const mirageCore = fs.readFileSync(mirageCorePath, "utf8");
  assert.match(modInfo, /^loadModAfter=.*MirageWardrobe42/m);
  assert.match(mirageCore, /MirageWardrobeCore\.beginAppearanceRenderBridge = function \(player\)[\s\S]*?snapshotFresh/);
  assert.match(mirageCore, /snapshot\.revision == revision and\s+snapshot\.clean == desiredClean[\s\S]*?snapshot\.sourceSignature == sourceSignature/);
  assert.match(mirageCore, /pending\.requiresModelReset ~= false/);
  assert.match(mirageCore, /captureCleanAppearanceTextures\([\s\S]*?pending\.requiresModelReset ~= false/);
  assert.match(mirageCore, /if resetWholeModel then\s+player:resetModel\(\)/);
  assert.match(mirageCore, /onWardrobeGameStart = function \(\)[\s\S]*?applyWardrobeAppearance\(player\)/);
  assert.match(mirageCore, /Events\.OnClothingUpdated\.Add\(MirageWardrobeCore\.onWardrobeClothingUpdated\)/);
  assert.match(lua, /Events\.OnClothingUpdated\.Add\(keepLastValidSnapshot\)/);
  assert.match(lua, /Events\.OnGameStart\.Add/);
  assert.match(lua, /Events\.OnTickEvenPaused\.Add\(advanceStartupCapture\)/);
  assert.match(lua, /pcall\(core\.onCleanAppearanceTick\)/);
  assert.match(lua, /normal OnTick still owns the render bridge/);
  assert.match(lua, /event=clothing-update result=cache-kept/);
  assert.match(lua, /event=world-bridge-observer result=armed max-attempts=4/);
  assert.match(lua, /removeBridgeObserver\("installed"\)/);
  assert.match(lua, /removeBridgeObserver\("attempt-limit"\)/);
  assert.match(lua, /event=capture result=ready snapshot=/);
  assert.match(lua, /event=world-bridge result=/);
  assert.doesNotMatch(
    lua,
    /event=capture result=ready snapshot=[\s\S]{0,250}traceState\.observeBridge = false/,
    "a successful capture must not suppress the pending render-bridge observation",
  );
  assert.match(lua, /mode=" \.\. cameraMode\(\)/);
  assert.match(lua, /viewpoint" or "isometric/);
  assert.match(lua, /ChilaSedaViewpointMirageTraceEnabled == true/);
  assert.match(lua, /MAX_ROUTINE_TRACE_LINES = 32/);
  assert.match(lua, /local handoff = string\.find\(message, "event=clothing-update"[\s\S]*?string\.find\(message, "event=capture"[\s\S]*?string\.find\(message, "event=world-bridge"/);
  assert.doesNotMatch(lua, /ChilaSedaDiagnosticTraceFocused\(\)/);
  assert.doesNotMatch(lua, /pending\.requiresModelReset\s*=\s*false/);
  assert.doesNotMatch(lua, /Events\.OnTick\.Add/);
  assert.doesNotMatch(lua, /OnRenderTick|OnPostRender/);
  const traceConfig = fs.readFileSync(
    path.join(modRoot, "42/media/lua/shared/ChilaSeda_DiagnosticTraceFocus_B42.lua"),
    "utf8",
  );
  assert.match(traceConfig, /ChilaSedaViewpointMirageTraceEnabled = true/);
  assert.match(traceConfig, /Temporarily enabled for the active skin diagnosis \(max 48 lines\)/);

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
Events = { OnClothingUpdated = makeEvent(), OnGameStart = makeEvent(), OnTickEvenPaused = makeEvent() }
local player = {}
local otherPlayer = {}
getPlayer = function() return player end
local signature = "new-physical-outfit"
local calls = { signature = 0, revision = 0, tracking = 0, clean = 0 }
local worn, body, attached = {}, {}, {}
local traceLogs = {}
local captureResult = true
local viewpointMode = false
local startupNativeQueue = true
local startupApplyQueues = true
local startupApplyCalls = 0
local startupTickCalls = 0
local bridgeAttempts = 0
local bridgeCanInstall = true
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
    beginAppearanceRenderBridge = function(currentPlayer)
        assert(currentPlayer == player)
        bridgeAttempts = bridgeAttempts + 1
        if not bridgeCanInstall then return false, "bridge-not-ready" end
        MirageWardrobeCore.appearanceRenderBridges[player] = { snapshot = snapshot }
        if bridgeAttempts == 1 then
            return true, "physical-worn-weight-normalization-deferred"
        end
        return true
    end,
    applyWardrobeAppearance = function(currentPlayer)
        assert(currentPlayer == player)
        startupApplyCalls = startupApplyCalls + 1
        if startupApplyQueues then
            MirageWardrobeCore.cleanAppearancePending[player] = pending
            return true
        end
        return false
    end,
    captureCleanAppearanceTextures = function(currentPlayer, desired, requiresReset)
        assert(currentPlayer == player and desired == true)
        calls.captureReset = requiresReset
        if captureResult then
            MirageWardrobeCore.activeAppearanceSnapshots[player] = {
                revision = 5,
                sourceSignature = "new-physical-outfit",
                clean = true,
                wornItems = { "new-shirt" },
                bodyVisuals = {},
                attachedItems = {},
            }
            return true
        end
        return false, "capture-not-ready"
    end,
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
    onCleanAppearanceTick = function()
        startupTickCalls = startupTickCalls + 1
        MirageWardrobeCore.cleanAppearancePending[player] = nil
        MirageWardrobeCore.activeAppearanceSnapshots[player] = snapshot
    end,
}
Events.OnGameStart.Add(function()
    if startupNativeQueue then MirageWardrobeCore.cleanAppearancePending[player] = pending end
end)
print = function(message) table.insert(traceLogs, tostring(message)) end
ChilaSedaDiagnosticTraceFocused = function() return true end
ChilaSedaViewpointMirageTraceEnabled = true
local originalBeginBridge = MirageWardrobeCore.beginAppearanceRenderBridge
ChilaSedaViewpointFogJ = {
    available = function() return true end,
    active = function() return viewpointMode end,
}
` + fs.readFileSync(luaPath, "utf8") + String.raw`
assert(MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityInstalled == true)
assert(MirageWardrobeCore.beginAppearanceRenderBridge == originalBeginBridge,
    "ordinary render ticks must not keep a diagnostic bridge wrapper installed")
assert(#Events.OnClothingUpdated.callbacks == 1,
    "snapshot continuity must subscribe only to clothing changes")
local traceState = MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityTrace
traceState.lines = 32
traceState.routineLines = 32
Events.OnClothingUpdated.callbacks[1](player)
assert(MirageWardrobeCore.beginAppearanceRenderBridge ~= originalBeginBridge,
    "a clothing refresh may arm the bounded bridge observer")
assert(snapshot.revision == 5 and snapshot.sourceSignature == "new-physical-outfit",
    "the last valid snapshot identity must track the changed physical outfit")
assert(pending.requiresModelReset == true,
    "Mirage must retain ownership of its normal model-reset request")
assert(snapshot.wornItems == worn and snapshot.bodyVisuals == body
        and snapshot.attachedItems == attached,
    "continuity must retain the cached skin and detached clothing objects")
assert(calls.signature == 1 and calls.revision == 1 and calls.tracking == 1,
    "one clothing event should perform one bounded cache handoff")
assert(string.find(table.concat(traceLogs, "\n"), "event=clothing-update result=cache-kept", 1, true),
    "reserved trace capacity must preserve clothing handoff after routine lines are full")
assert(string.find(traceLogs[#traceLogs], "mode=isometric", 1, true),
    "the trace must identify the native isometric render mode")
assert(MirageWardrobeCore.beginAppearanceRenderBridge(player) == true,
    "the bridge observer must preserve Mirage's normal successful result")
assert(string.find(traceLogs[#traceLogs], "event=world-bridge result=installed", 1, true),
    "the trace must confirm the cached appearance reached the world render bridge")
assert(MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityTrace.observeBridge == true,
    "keep observing after a visible bridge is retained with weight normalization deferred")
MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(string.find(table.concat(traceLogs, "\n"), "event=world-bridge result=installed", 1, true)
        and MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityTrace.observeBridge == false,
    "observe and finish the next bridge retry after normalization recovers")
assert(MirageWardrobeCore.beginAppearanceRenderBridge == originalBeginBridge,
    "restore Mirage's original bridge immediately after successful normalization")
MirageWardrobeCore.appearanceRenderBridges[player] = nil
Events.OnClothingUpdated.callbacks[1](player)
assert(MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityTrace.observeBridge == true,
    "a new clothing refresh must arm the bridge observation before capture")
local captured = MirageWardrobeCore.captureCleanAppearanceTextures(player, true,
    pending.requiresModelReset)
local replacement = MirageWardrobeCore.activeAppearanceSnapshots[player]
assert(captured == true and calls.captureReset == true,
    "Mirage must receive its normal model-reset request during replacement capture")
assert(replacement ~= snapshot and replacement.wornItems[1] == "new-shirt",
    "the new snapshot must replace the temporary last-valid cache after capture")
assert(string.find(traceLogs[#traceLogs], "event=capture result=ready snapshot=replaced", 1, true),
    "the bounded trace must report the successful replacement capture")
assert(MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityTrace.observeBridge == true,
    "a successful capture must leave the pending render-bridge observation enabled")
viewpointMode = true
MirageWardrobeCore.appearanceRenderBridges[player] = nil
Events.OnClothingUpdated.callbacks[1](player)
assert(string.find(traceLogs[#traceLogs], "mode=viewpoint", 1, true),
    "the same clothing event trace must identify Viewpoint render mode")
captureResult = false
local failedCapture, captureError = MirageWardrobeCore.captureCleanAppearanceTextures(
    player, true, pending.requiresModelReset)
assert(failedCapture == false and captureError == "capture-not-ready",
    "failed Mirage capture should keep its fallback reason")
assert(string.find(traceLogs[#traceLogs], "event=capture result=fallback", 1, true),
    "the bounded trace must report a capture fallback")
MirageWardrobeCore.beginAppearanceRenderBridge(player)
assert(MirageWardrobeCore.beginAppearanceRenderBridge == originalBeginBridge,
    "a second wardrobe refresh must also remove its temporary observer")
local continuityTrace = MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityTrace
assert(continuityTrace.lines <= 48, "snapshot continuity traces must remain bounded")
assert(continuityTrace.enabled == true,
    "Mirage diagnostics must remain enabled even while general trace focus is active")

continuityTrace.lines = 0
continuityTrace.routineLines = 0
continuityTrace.seenRoutineMessages = {}
assert(#Events.OnGameStart.callbacks == 2,
    "the startup fallback must register after Mirage's game-start apply")
for _, callback in ipairs(Events.OnGameStart.callbacks) do callback() end
assert(startupApplyCalls == 0,
    "do not queue a duplicate initial capture when Mirage already queued one")
assert(string.find(traceLogs[#traceLogs], "event=startup-capture result=armed", 1, true),
    "keep Mirage's first startup capture eligible while OnTick is paused")
Events.OnTickEvenPaused.callbacks[1]()
assert(startupTickCalls == 1 and MirageWardrobeCore.cleanAppearancePending[player] == nil,
    "advance Mirage's queued startup capture from the paused tick without replacing its API")
Events.OnTickEvenPaused.callbacks[1]()
assert(string.find(traceLogs[#traceLogs], "event=startup-capture result=complete", 1, true),
    "trace completion of the first startup capture")
MirageWardrobeCore.cleanAppearancePending[player] = nil
MirageWardrobeCore.activeAppearanceSnapshots[player] = nil
startupNativeQueue = false
for _, callback in ipairs(Events.OnGameStart.callbacks) do callback() end
assert(startupApplyCalls == 1 and type(MirageWardrobeCore.cleanAppearancePending[player]) == "table",
    "retry Mirage's normal apply once if startup produced neither a fresh snapshot nor a pending capture")
assert(string.find(table.concat(traceLogs, "\n"), "event=initial-appearance result=queued", 1, true),
    "the bounded trace must report the startup fallback result")

startupApplyQueues = false
startupApplyCalls = 0
MirageWardrobeCore.cleanAppearancePending[player] = nil
MirageWardrobeCore.activeAppearanceSnapshots[player] = nil
MirageWardrobeCore.shouldTrackAppearance = function() return false end
for _, callback in ipairs(Events.OnGameStart.callbacks) do callback() end
assert(startupApplyCalls == 0,
    "startup must not invoke Wardrobe apply when its source state says the player is untracked")
assert(string.find(traceLogs[#traceLogs], "event=initial-appearance result=fallback reason=not-tracked", 1, true),
    "the trace must identify a startup not-tracked exit instead of silently skipping it")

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
bridgeCanInstall = false
bridgeAttempts = 0
MirageWardrobeCore.shouldTrackAppearance = function() return true end
MirageWardrobeCore.cleanAppearancePending[player] = pending
MirageWardrobeCore.appearanceRenderBridges[player] = nil
MirageWardrobeCore.getAppearanceSourceSignature = function() return "not-ready-outfit" end
Events.OnClothingUpdated.callbacks[1](player)
assert(MirageWardrobeCore.beginAppearanceRenderBridge ~= originalBeginBridge,
    "a fresh clothing refresh must arm a bounded observer")
for attempt = 1, 4 do MirageWardrobeCore.beginAppearanceRenderBridge(player) end
assert(bridgeAttempts == 4, "the observer must delegate all four bounded bridge attempts")
assert(MirageWardrobeCore.beginAppearanceRenderBridge == originalBeginBridge,
    "restore Mirage's original bridge after four failed observer attempts")
assert(MirageWardrobeCore.chilaSedaViewpointSnapshotContinuityTrace.observeBridge == false,
    "the observer must stop tracing after its four-attempt limit")
freshSnapshot.revision = 6
freshSnapshot.sourceSignature = "captured-outfit"
bridgeCanInstall = true
MirageWardrobeCore.appearanceRenderBridges[player] = nil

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
ChilaSedaViewpointMirageTraceEnabled = false
MirageWardrobeCore.shouldTrackAppearance = function() return true end
MirageWardrobeCore.getAppearanceSourceSignature = function() return "trace-disabled-outfit" end
MirageWardrobeCore.cleanAppearancePending[player] = pending
MirageWardrobeCore.activeAppearanceSnapshots[player] = freshSnapshot
MirageWardrobeCore.appearanceRenderBridges[player] = nil
Events.OnClothingUpdated.callbacks[1](player)
assert(MirageWardrobeCore.beginAppearanceRenderBridge == originalBeginBridge,
    "disabled trace mode must keep Mirage's original per-render bridge unwrapped")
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
