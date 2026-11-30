local core = rawget(_G, "MirageWardrobeCore")
if type(core) ~= "table" or type(core.getAppearanceRevision) ~= "function"
        or type(core.getAppearanceSourceSignature) ~= "function"
        or type(core.isCleanAppearanceEnabled) ~= "function"
        or type(core.shouldTrackAppearance) ~= "function" then
    return
end

if core.chilaSedaViewpointSnapshotContinuityInstalled then return end

local function keepLastValidSnapshot(player)
    if not player or type(getPlayer) ~= "function" or getPlayer() ~= player then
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
        return
    end

    local cleanOk, clean = pcall(core.isCleanAppearanceEnabled, player)
    local trackOk, tracked = pcall(core.shouldTrackAppearance, player)
    if not cleanOk or type(clean) ~= "boolean"
            or not trackOk or tracked ~= true
            or snapshot.clean ~= clean
            or pending.desired ~= clean then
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
        return
    end

    snapshot.revision = revision
    snapshot.sourceSignature = signature

    -- Native clothing actions already queue ModelManager.ResetNextFrame. Let
    -- that reset rebuild the model with Mirage's detached snapshot; avoid the
    -- capture's extra resetModel(), which discards the current world texture
    -- while its replacement is prepared. Texture refresh remains enabled.
    pending.requiresModelReset = false
end

if Events and Events.OnClothingUpdated
        and type(Events.OnClothingUpdated.Add) == "function" then
    Events.OnClothingUpdated.Add(keepLastValidSnapshot)
    core.chilaSedaViewpointSnapshotContinuityInstalled = true
end
