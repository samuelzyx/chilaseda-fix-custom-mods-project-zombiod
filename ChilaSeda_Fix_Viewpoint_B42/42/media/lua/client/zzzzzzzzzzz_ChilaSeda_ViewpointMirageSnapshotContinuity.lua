local core = rawget(_G, "MirageWardrobeCore")
local TRACE_PREFIX = "[ChilaSeda_ViewpointMirageSnapshotContinuity] "

local function cameraMode()
    local bridge = rawget(_G, "ChilaSedaViewpointFogJ")
    if type(bridge) ~= "table" or type(bridge.available) ~= "function"
            or type(bridge.active) ~= "function" then
        return "unknown"
    end
    local availableOk, available = pcall(bridge.available)
    if not availableOk or available ~= true then return "unknown" end
    local activeOk, active = pcall(bridge.active)
    if not activeOk or type(active) ~= "boolean" then return "unknown" end
    return active and "viewpoint" or "isometric"
end

local function earlyTrace(message)
    if ChilaSedaViewpointMirageTraceEnabled == true and type(print) == "function" then
        pcall(print, TRACE_PREFIX .. "mode=" .. cameraMode() .. " " .. tostring(message))
    end
end

if type(core) ~= "table" or type(core.getAppearanceRevision) ~= "function"
        or type(core.getAppearanceSourceSignature) ~= "function"
        or type(core.isCleanAppearanceEnabled) ~= "function"
        or type(core.shouldTrackAppearance) ~= "function" then
    earlyTrace("event=install result=fallback reason=mirage-api-unavailable")
    return
end

if core.chilaSedaViewpointSnapshotContinuityInstalled then return end

local MAX_TRACE_LINES = 48
local MAX_ROUTINE_TRACE_LINES = 32
local traceState = core.chilaSedaViewpointSnapshotContinuityTrace
if type(traceState) ~= "table" then
    traceState = {
        enabled = ChilaSedaViewpointMirageTraceEnabled == true,
        lines = 0,
        routineLines = 0,
        seenRoutineMessages = {},
        observeBridge = false,
        bridgeObservations = 0,
    }
    core.chilaSedaViewpointSnapshotContinuityTrace = traceState
end
traceState.enabled = ChilaSedaViewpointMirageTraceEnabled == true
if type(traceState.lines) ~= "number" then traceState.lines = 0 end
if type(traceState.routineLines) ~= "number" then traceState.routineLines = 0 end
if type(traceState.seenRoutineMessages) ~= "table" then
    traceState.seenRoutineMessages = {}
end
if type(traceState.bridgeObservations) ~= "number" then traceState.bridgeObservations = 0 end

local function trace(message)
    -- Keep a reserved part of the 48-line budget for clothing/capture/bridge
    -- results, since startup texture-creator retries can otherwise consume it.
    if ChilaSedaViewpointMirageTraceEnabled ~= true
            or traceState.lines >= MAX_TRACE_LINES then return end
    traceState.enabled = true
    if type(print) ~= "function" then return end
    message = tostring(message)
    local handoff = string.find(message, "event=clothing-update", 1, true)
        or string.find(message, "event=capture", 1, true)
        or string.find(message, "event=world-bridge", 1, true)
    if not handoff then
        if traceState.seenRoutineMessages[message]
                or traceState.routineLines >= MAX_ROUTINE_TRACE_LINES then return end
        traceState.seenRoutineMessages[message] = true
        traceState.routineLines = traceState.routineLines + 1
    end
    traceState.lines = traceState.lines + 1
    pcall(print, TRACE_PREFIX .. "mode=" .. cameraMode() .. " " .. message)
end

local function localPlayer(player)
    return player ~= nil and type(getPlayer) == "function" and getPlayer() == player
end

local function hasPending(player)
    return player ~= nil and type(core.cleanAppearancePending) == "table"
        and type(core.cleanAppearancePending[player]) == "table"
end

local function hasSnapshot(player)
    return player ~= nil and type(core.activeAppearanceSnapshots) == "table"
        and type(core.activeAppearanceSnapshots[player]) == "table"
end

-- Observe Mirage's normal apply API without changing its decision or result.
-- This reveals whether startup/clothing events actually queue a replacement.
local originalApply = core.applyWardrobeAppearance
if type(originalApply) == "function"
        and not core.chilaSedaViewpointMirageApplyTraceInstalled then
    core.applyWardrobeAppearance = function (player, ...)
        player = player or (type(getPlayer) == "function" and getPlayer() or nil)
        local isLocal = localPlayer(player)
        local tracked = nil
        if isLocal then
            local ok, value = pcall(core.shouldTrackAppearance, player)
            tracked = ok and value == true or false
            trace("event=wardrobe-apply phase=begin tracked=" .. tostring(tracked)
                .. " pending=" .. tostring(hasPending(player))
                .. " snapshot=" .. tostring(hasSnapshot(player)))
        end
        local ok, result = pcall(originalApply, player, ...)
        if isLocal then
            trace("event=wardrobe-apply phase=end result="
                .. (not ok and "error" or result == true and "accepted" or "no-change")
                .. " pending=" .. tostring(hasPending(player))
                .. " snapshot=" .. tostring(hasSnapshot(player)))
        end
        if not ok then error(result) end
        return result
    end
    core.chilaSedaViewpointMirageApplyTraceInstalled = true
else
    trace("event=install result=fallback reason=apply-api-unavailable")
end

-- Mirage calls this bridge on the normal render path. Wrap it only after a
-- clothing refresh and remove the observer after a successful install or four
-- attempts, so ordinary frames never pay for a permanent trace wrapper.
local bridgeObserver, bridgeObserverOriginal
local function removeBridgeObserver(reason)
    if bridgeObserver and core.beginAppearanceRenderBridge == bridgeObserver then
        core.beginAppearanceRenderBridge = bridgeObserverOriginal
    end
    bridgeObserver = nil
    bridgeObserverOriginal = nil
    traceState.observeBridge = false
    if reason then trace("event=world-bridge-observer result=removed reason=" .. tostring(reason)) end
end

local function installBridgeObserver()
    if ChilaSedaViewpointMirageTraceEnabled ~= true then
        if bridgeObserver then removeBridgeObserver("trace-disabled") end
        return false
    end
    local original = core.beginAppearanceRenderBridge
    if type(original) ~= "function" then
        trace("event=world-bridge-observer result=fallback reason=api-unavailable")
        return false
    end
    if bridgeObserver and original == bridgeObserver then return true end
    if bridgeObserver then bridgeObserver = nil end

    local attempts = 0
    local observer
    observer = function (player, ...)
        attempts = attempts + 1
        local observe = localPlayer(player) and traceState.observeBridge == true
            and traceState.bridgeObservations < 4
        local ok, result, reason = pcall(original, player, ...)
        if not ok then
            if observe then
                traceState.bridgeObservations = traceState.bridgeObservations + 1
                trace("event=world-bridge result=error reason=" .. tostring(result):sub(1, 96))
            end
            if attempts >= 4 then removeBridgeObserver("attempt-limit") end
            error(result)
        end
        if observe then
            traceState.bridgeObservations = traceState.bridgeObservations + 1
            local installed = type(core.appearanceRenderBridges) == "table"
                and type(core.appearanceRenderBridges[player]) == "table"
            trace("event=world-bridge result=" .. (installed and "installed" or "not-installed")
                .. " api-result=" .. tostring(result)
                .. " reason=" .. tostring(reason or "none")
                .. " pending=" .. tostring(hasPending(player))
                .. " snapshot=" .. tostring(hasSnapshot(player)))
            if installed and reason ~= "physical-worn-weight-normalization-deferred" then
                removeBridgeObserver("installed")
            end
        end
        if attempts >= 4 then removeBridgeObserver("attempt-limit") end
        return result, reason
    end
    bridgeObserver = observer
    bridgeObserverOriginal = original
    traceState.observeBridge = true
    traceState.bridgeObservations = 0
    core.beginAppearanceRenderBridge = observer
    trace("event=world-bridge-observer result=armed max-attempts=4")
    return true
end

local function keepLastValidSnapshot(player)
    if not localPlayer(player) then
        return
    end

    local pending = core.cleanAppearancePending
            and core.cleanAppearancePending[player] or nil
    local snapshot = core.activeAppearanceSnapshots
            and core.activeAppearanceSnapshots[player] or nil
    if type(pending) ~= "table" or type(snapshot) ~= "table"
            or type(snapshot.sourceSignature) ~= "string"
            or snapshot.sourceSignature == ""
            or type(snapshot.revision) ~= "number"
            or type(snapshot.wornItems) ~= "table"
            or type(snapshot.bodyVisuals) ~= "table"
            or type(snapshot.attachedItems) ~= "table"
            or type(core.appearanceRenderBridges) == "table"
                and core.appearanceRenderBridges[player]
            or type(core.appearanceCapturePlayers) == "table"
                and core.appearanceCapturePlayers[player] then
        trace("event=clothing-update result=fallback pending="
            .. tostring(type(pending) == "table") .. " snapshot="
            .. tostring(type(snapshot) == "table") .. " capture-active="
            .. tostring(type(core.appearanceCapturePlayers) == "table"
                and core.appearanceCapturePlayers[player] == true)
            .. " bridge-active=" .. tostring(type(core.appearanceRenderBridges) == "table"
                and core.appearanceRenderBridges[player] ~= nil))
        return
    end

    traceState.observeBridge = true
    traceState.bridgeObservations = 0
    trace("event=clothing-update result=observed pending=true reset-required="
        .. tostring(pending.requiresModelReset ~= false)
        .. " snapshot=" .. tostring(type(snapshot) == "table"))

    local cleanOk, clean = pcall(core.isCleanAppearanceEnabled, player)
    local trackOk, tracked = pcall(core.shouldTrackAppearance, player)
    if not cleanOk or type(clean) ~= "boolean"
            or not trackOk or tracked ~= true
            or snapshot.clean ~= clean
            or pending.desired ~= clean then
        trace("event=clothing-update result=fallback reason=appearance-state-changed clean="
            .. tostring(clean) .. " desired=" .. tostring(pending.desired)
            .. " tracked=" .. tostring(tracked))
        return
    end

    -- Keep the detached appearance already shown in-world while Mirage waits
    -- for the native clothing/model reset to settle and capture its replacement.
    -- This is event-driven and only updates cache identity; it does no model
    -- capture or per-tick scan beyond Mirage's existing source-signature read.
    local revisionOk, revision = pcall(core.getAppearanceRevision, player)
    local signatureOk, signature = pcall(core.getAppearanceSourceSignature, player)
    if not revisionOk or type(revision) ~= "number"
            or not signatureOk or type(signature) ~= "string" or signature == "" then
        trace("event=clothing-update result=fallback reason=source-signature-unavailable")
        return
    end

    snapshot.revision = revision
    snapshot.sourceSignature = signature
    -- Keep the last valid detached appearance as the render cache. Mirage owns
    -- its normal model reset and replacement capture; leave its pending reset
    -- flag untouched so the new snapshot can replace this cache when ready.
    trace("event=clothing-update result=cache-kept reset-required="
        .. tostring(pending.requiresModelReset ~= false)
        .. " revision=" .. tostring(revision))
    installBridgeObserver()
end

local originalCapture = core.captureCleanAppearanceTextures
if type(originalCapture) == "function" then
    core.captureCleanAppearanceTextures = function(player, desired, requiresModelReset, ...)
        local previous = core.activeAppearanceSnapshots
                and core.activeAppearanceSnapshots[player] or nil
        if localPlayer(player) then
            trace("event=capture phase=begin desired=" .. tostring(desired == true)
                .. " reset-required=" .. tostring(requiresModelReset ~= false)
                .. " pending=" .. tostring(hasPending(player))
                .. " cached=" .. tostring(previous ~= nil))
        end
        local captured, reason = originalCapture(player, desired, requiresModelReset, ...)
        if localPlayer(player) then
            if captured == true then
                local current = core.activeAppearanceSnapshots
                        and core.activeAppearanceSnapshots[player] or nil
                trace("event=capture result=ready snapshot="
                    .. (current ~= previous and "replaced" or "unchanged")
                    .. " reset-required=" .. tostring(requiresModelReset ~= false))
            else
                trace("event=capture result=fallback reason="
                    .. tostring(reason or "capture-not-ready"):sub(1, 96)
                    .. " reset-required=" .. tostring(requiresModelReset ~= false))
            end
        end
        return captured, reason
    end
else
    trace("event=install result=fallback reason=mirage-capture-api-unavailable")
end

local function ensureInitialAppearance(player)
    if not player then
        trace("event=initial-appearance result=fallback reason=player-unavailable")
        return
    end
    local trackOk, tracked = pcall(core.shouldTrackAppearance, player)
    if not trackOk or tracked ~= true then
        local cleanOk, clean = pcall(core.isCleanAppearanceEnabled, player)
        trace("event=initial-appearance result=fallback reason=not-tracked tracked="
            .. tostring(trackOk and tracked == true) .. " clean="
            .. tostring(cleanOk and clean or "unknown"))
        return
    end

    local pending = core.cleanAppearancePending
            and core.cleanAppearancePending[player] or nil
    if type(pending) == "table" then
        trace("event=initial-appearance result=pending")
        installBridgeObserver()
        return
    end

    local snapshot = core.activeAppearanceSnapshots
            and core.activeAppearanceSnapshots[player] or nil
    local revisionOk, revision = pcall(core.getAppearanceRevision, player)
    local signatureOk, signature = pcall(core.getAppearanceSourceSignature, player)
    local cleanOk, clean = pcall(core.isCleanAppearanceEnabled, player)
    if revisionOk and type(revision) == "number"
            and signatureOk and type(signature) == "string" and signature ~= ""
            and cleanOk and type(clean) == "boolean"
            and type(snapshot) == "table" and snapshot.revision == revision
            and snapshot.sourceSignature == signature and snapshot.clean == clean then
        trace("event=initial-appearance result=ready")
        return
    end

    if type(core.applyWardrobeAppearance) ~= "function" then
        trace("event=initial-appearance result=fallback reason=apply-api-unavailable")
        return
    end
    traceState.observeBridge = true
    traceState.bridgeObservations = 0
    local applyOk, applied = pcall(core.applyWardrobeAppearance, player)
    local queued = core.cleanAppearancePending
            and core.cleanAppearancePending[player] or nil
    if applyOk and type(queued) == "table" then
        trace("event=initial-appearance result=queued applied=" .. tostring(applied == true))
        installBridgeObserver()
    else
        trace("event=initial-appearance result=fallback reason=refresh-not-queued")
    end
end

-- Mirage queues the first capture during OnGameStart, but the normal OnTick
-- may not advance while startup is waiting for the first world frame. Keep its
-- capture lifecycle moving on the engine's paused tick until the first
-- snapshot is ready. The normal OnTick still owns the render bridge, so no
-- model mutation happens outside Mirage's established render boundary.
local startupCapturePending = false
local function advanceStartupCapture()
    if not startupCapturePending then return end
    local player = type(getPlayer) == "function" and getPlayer() or nil
    if not player then return end
    local pending = core.cleanAppearancePending
            and core.cleanAppearancePending[player] or nil
    if type(pending) ~= "table" then
        startupCapturePending = false
        local snapshotReady = hasSnapshot(player)
        trace("event=startup-capture result="
            .. (snapshotReady and "complete" or "fallback")
            .. " reason=" .. (snapshotReady and "none" or "snapshot-unavailable"))
        return
    end
    if type(core.onCleanAppearanceTick) ~= "function" then
        startupCapturePending = false
        trace("event=startup-capture result=fallback reason=mirage-tick-api-unavailable")
        return
    end
    local ok, result = pcall(core.onCleanAppearanceTick)
    if not ok then
        startupCapturePending = false
        trace("event=startup-capture result=fallback reason=tick-error detail="
            .. tostring(result):sub(1, 96))
    end
end

if Events and Events.OnGameStart
        and type(Events.OnGameStart.Add) == "function" then
    Events.OnGameStart.Add(function ()
        local player = type(getPlayer) == "function" and getPlayer() or nil
        trace("event=game-start-observer player=" .. tostring(player ~= nil)
            .. " pending=" .. tostring(hasPending(player))
            .. " snapshot=" .. tostring(hasSnapshot(player)))
        ensureInitialAppearance(player)
        startupCapturePending = hasPending(player)
        if startupCapturePending then
            trace("event=startup-capture result=armed source=OnTickEvenPaused")
        end
    end)
else
    trace("event=register result=fallback source=game-start reason=event-unavailable")
end

if Events and Events.OnTickEvenPaused
        and type(Events.OnTickEvenPaused.Add) == "function" then
    Events.OnTickEvenPaused.Add(advanceStartupCapture)
else
    trace("event=register result=fallback source=OnTickEvenPaused reason=event-unavailable")
end

if Events and Events.OnClothingUpdated
        and type(Events.OnClothingUpdated.Add) == "function" then
    Events.OnClothingUpdated.Add(keepLastValidSnapshot)
    core.chilaSedaViewpointSnapshotContinuityInstalled = true
    trace("event=install result=ready trace-enabled="
        .. tostring(ChilaSedaViewpointMirageTraceEnabled == true)
        .. " max-lines=" .. tostring(MAX_TRACE_LINES)
        .. " clothing-hook=true game-start-hook="
        .. tostring(Events.OnGameStart and type(Events.OnGameStart.Add) == "function"))
else
    trace("event=install result=fallback reason=clothing-event-unavailable")
end
