require "Viewpoint_InvGear"
require "Viewpoint_InvScreen"

local data = rawget(_G, "ViewpointInvData")
local core = rawget(_G, "MirageWardrobeCore")
if type(data) ~= "table" or type(data.load) ~= "function"
        or type(core) ~= "table" then
    return
end

if data.chilaSedaMiragePhysicalWeightReadInstalled then return end

local originalLoad = data.load
local unpackValues = unpack or (table and table.unpack)
local originalBeginBridge = core.beginAppearanceRenderBridge
local originalEndBridges = core.endAppearanceRenderBridges
local activeWeightAdjustments = {}
local activeIdentityBridges = {}
local cachedWeightStates = {}
local physicalWornBridge = rawget(_G, "ChilaSedaViewpointMiragePhysicalWornJ")
local weightDiagnosticLines = 0
local seenWeightDiagnostics = {}

local function traceWeightNormalization(message)
    if ChilaSedaViewpointMirageTraceEnabled ~= true
            or type(print) ~= "function" or weightDiagnosticLines >= 4 then
        return
    end
    message = tostring(message)
    if seenWeightDiagnostics[message] then return end
    seenWeightDiagnostics[message] = true
    weightDiagnosticLines = weightDiagnosticLines + 1
    pcall(print, "[ChilaSeda_ViewpointMirageWeight] " .. message)
end

local function pack(...)
    return { n = select("#", ...), ... }
end

local function unpackPacked(values)
    if type(unpackValues) == "function" then
        return unpackValues(values, 1, values.n)
    end
    return values[1], values[2], values[3]
end

local function replaceWornItems(wornItems, records)
    if not wornItems or type(wornItems.clear) ~= "function"
            or type(wornItems.setItem) ~= "function" then
        error("worn-items-swap-api-unavailable")
    end
    wornItems:clear()
    for _, record in ipairs(records or {}) do
        wornItems:setItem(record.location, record.item)
    end
end

local function readWornItemWeights(item)
    return item:getActualWeight(), item:getEquippedWeight(), item:getContentsWeight()
end

local function captureWornWeightState(player, records)
    if not player then return nil, "physical-worn-player-unavailable" end
    if type(records) ~= "table" then
        return nil, "original-worn-item-records-unavailable"
    end
    local state = cachedWeightStates[player]
    if type(state) ~= "table" then
        state = {}
        cachedWeightStates[player] = state
    end
    local stateCount = 0
    for _, record in ipairs(records) do
        local item = type(record) == "table" and record.item or nil
        if item then
            if type(item.getActualWeight) ~= "function"
                    or type(item.getEquippedWeight) ~= "function"
                    or type(item.getContentsWeight) ~= "function"
                    or type(item.setActualWeight) ~= "function" then
                return nil, "physical-worn-item-weight-api-unavailable"
            end
            local itemOk, actualWeight, equippedWeight, contentsWeight =
                    pcall(readWornItemWeights, item)
            if not itemOk or type(actualWeight) ~= "number"
                    or type(equippedWeight) ~= "number"
                    or type(contentsWeight) ~= "number" then
                return nil, "physical-worn-item-weight-read-failed"
            end
            -- Mirage removes these physical items from WornItems while its
            -- detached render copies are installed. IsoGameCharacter then
            -- treats the originals as unequipped when it sums inventory weight.
            local targetActualWeight = equippedWeight - contentsWeight
            if targetActualWeight < -0.0001 then
                return nil, "worn-item-contents-exceed-equipped-weight"
            end
            stateCount = stateCount + 1
            local entry = state[stateCount]
            if type(entry) ~= "table" or entry.item ~= item then
                entry = { item = item }
                state[stateCount] = entry
            end
            entry.actualWeight = actualWeight
            entry.adjustedActualWeight = math.max(0, targetActualWeight)
        end
    end
    for index = stateCount + 1, #state do state[index] = nil end
    return state
end

local function restoreWeightState(state)
    local restored = true
    for _, entry in ipairs(state or {}) do
        local ok = pcall(entry.item.setActualWeight, entry.item, entry.actualWeight)
        if not ok then restored = false end
    end
    return restored
end

local function applyWeightState(state)
    local appliedCount = 0
    for _, entry in ipairs(state or {}) do
        local ok = pcall(entry.item.setActualWeight, entry.item,
                entry.adjustedActualWeight)
        if not ok then
            for index = 1, appliedCount do
                local applied = state[index]
                pcall(applied.item.setActualWeight, applied.item,
                        applied.actualWeight)
            end
            return false
        end
        appliedCount = appliedCount + 1
    end
    return true
end

local function beginIdentityBridge(player, bridge)
    if type(physicalWornBridge) ~= "table"
            or type(physicalWornBridge.begin) ~= "function"
            or type(physicalWornBridge.add) ~= "function"
            or type(physicalWornBridge.clear) ~= "function"
            or type(player.isEquippedClothing) ~= "function" then
        return false, "identity-bridge-api-unavailable"
    end
    local began, accepted = pcall(physicalWornBridge.begin, player)
    if not began or accepted ~= true then
        return false, "identity-bridge-begin-rejected"
    end
    local probeItem = nil
    for _, record in ipairs(bridge.originalWornItems or {}) do
        local item = type(record) == "table" and record.item or nil
        if item then
            local added, registered = pcall(physicalWornBridge.add, player, item)
            if not added or registered ~= true then
                pcall(physicalWornBridge.clear, player)
                return false, "identity-item-register-rejected"
            end
            probeItem = probeItem or item
        end
    end
    if probeItem then
        -- Prove the injected hook is live while Mirage has removed the originals
        -- from WornItems. If not, keep the established weight-normalization path.
        local probed, equipped = pcall(player.isEquippedClothing, player, probeItem)
        if not probed or equipped ~= true then
            local directOk, directValue = pcall(physicalWornBridge.contains,
                    player, probeItem)
            pcall(physicalWornBridge.clear, player)
            return false, "identity-equipped-probe-rejected", probeItem,
                    directOk and directValue == true
        end
    end
    activeIdentityBridges[player] = true
    bridge.chilaSedaPhysicalWornIdentityBridge = true
    return true
end

local function packCall(fn, ...)
    return pack(pcall(fn, ...))
end

if type(originalBeginBridge) == "function"
        and type(originalEndBridges) == "function"
        and not core.chilaSedaMirageWeightBridgeInstalled then
    core.beginAppearanceRenderBridge = function(player, ...)
        player = player or (getPlayer and getPlayer() or nil)
        local results = packCall(originalBeginBridge, player, ...)
        if not results[1] then error(results[2]) end
        if results[2] == true then
            local bridges = core.appearanceRenderBridges
            local bridge = type(bridges) == "table" and bridges[player] or nil
            if type(bridge) == "table" and bridge.wornTouched == true then
                -- Mirage already saved the physical worn-item records before
                -- installing its render snapshot. Reuse that list instead of
                -- rescanning player:getWornItems() on every OnTick, including
                -- ticks where no render bridge is installed.
                local identityReady, identityFailure, identityProbeItem,
                        identityDirectContains =
                        beginIdentityBridge(player, bridge)
                if not identityReady then
                    local beforeState, weightFailure = captureWornWeightState(
                            player, bridge.originalWornItems)
                    local normalized = type(beforeState) == "table"
                            and applyWeightState(beforeState)
                    if type(beforeState) ~= "table" or not normalized then
                        if type(beforeState) == "table" then
                            restoreWeightState(beforeState)
                        end
                        activeWeightAdjustments[player] = nil
                        pcall(core.endAppearanceRenderBridges)
                        local directContains = identityFailure
                                == "identity-equipped-probe-rejected"
                            and tostring(identityDirectContains == true) or "not-probed"
                        traceWeightNormalization(
                                "event=normalization result=fallback identity="
                                .. tostring(identityFailure or "unknown")
                                .. " direct-contains=" .. directContains
                                .. " weight="
                                .. tostring(weightFailure or
                                    (type(beforeState) ~= "table" and
                                        "weight-state-unavailable" or
                                        "weight-adjustment-rejected")))
                        return false, "physical-worn-weight-normalization-failed"
                    end
                    bridge.chilaSedaPhysicalWeightState = beforeState
                    bridge.chilaSedaPhysicalWeightNormalizationPending = nil
                    activeWeightAdjustments[player] = beforeState
                end
            end
        end
        return unpackPacked({ n = results.n - 1,
            unpackValues(results, 2, results.n) })
    end

    core.endAppearanceRenderBridges = function(...)
        local results = packCall(originalEndBridges, ...)
        for player, state in pairs(activeWeightAdjustments) do
            restoreWeightState(state)
            activeWeightAdjustments[player] = nil
        end
        for player in pairs(activeIdentityBridges) do
            pcall(physicalWornBridge.clear, player)
            activeIdentityBridges[player] = nil
        end
        if not results[1] then error(results[2]) end
        return unpackPacked({ n = results.n - 1,
            unpackValues(results, 2, results.n) })
    end
    core.chilaSedaMirageWeightBridgeInstalled = true
end

local function callWithPhysicalWornItems(player, ...)
    local bridges = core.appearanceRenderBridges
    local bridge = type(bridges) == "table" and bridges[player] or nil
    if type(bridge) ~= "table" or bridge.wornTouched ~= true
            or not bridge.realWornItems or type(bridge.originalWornItems) ~= "table"
            or type(bridge.snapshot) ~= "table"
            or type(bridge.snapshot.wornItems) ~= "table" then
        return originalLoad(...)
    end

    local depth = tonumber(bridge.physicalWornItemsReadDepth) or 0
    if depth > 0 then
        bridge.physicalWornItemsReadDepth = depth + 1
        local results = pack(pcall(originalLoad, ...))
        bridge.physicalWornItemsReadDepth = depth
        if not results[1] then error(results[2]) end
        return unpackPacked({ n = results.n - 1,
            unpackValues(results, 2, results.n) })
    end

    local installed = pcall(replaceWornItems, bridge.realWornItems,
            bridge.originalWornItems)
    if not installed then
        if type(core.endAppearanceRenderBridges) == "function" then
            pcall(core.endAppearanceRenderBridges)
        end
        return originalLoad(...)
    end

    local weightState = activeWeightAdjustments[player]
    if weightState and not restoreWeightState(weightState) then
        if type(core.endAppearanceRenderBridges) == "function" then
            pcall(core.endAppearanceRenderBridges)
        end
        return originalLoad(...)
    end

    bridge.physicalWornItemsReadDepth = 1
    local results = pack(pcall(originalLoad, ...))
    bridge.physicalWornItemsReadDepth = nil

    if core.appearanceRenderBridges[player] == bridge then
        local reinstalled = pcall(replaceWornItems, bridge.realWornItems,
                bridge.snapshot.wornItems)
        local weightsReapplied = not weightState or applyWeightState(weightState)
        if (not reinstalled or not weightsReapplied)
                and type(core.endAppearanceRenderBridges) == "function" then
            pcall(core.endAppearanceRenderBridges)
        end
    end

    if not results[1] then error(results[2]) end
    return unpackPacked({ n = results.n - 1,
        unpackValues(results, 2, results.n) })
end

data.load = function (section, player, ...)
    if section and section.main and player then
        return callWithPhysicalWornItems(player, section, player, ...)
    end
    return originalLoad(section, player, ...)
end
data.chilaSedaMiragePhysicalWeightReadInstalled = true
