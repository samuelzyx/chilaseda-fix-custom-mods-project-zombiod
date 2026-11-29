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
local MAX_WARDROBE_TRACE_LINES = 160
local WARDROBE_TRACE_WINDOW_TICKS = 240
local wardrobeTrace = data.chilaSedaMirageWardrobeTrace
if type(wardrobeTrace) ~= "table" then
    wardrobeTrace = { enabled = true, lines = 0, windowTicks = 0, changeId = 0 }
    data.chilaSedaMirageWardrobeTrace = wardrobeTrace
end
if type(wardrobeTrace.enabled) ~= "boolean" then wardrobeTrace.enabled = true end
if type(wardrobeTrace.lines) ~= "number" then wardrobeTrace.lines = 0 end
if type(wardrobeTrace.windowTicks) ~= "number" then wardrobeTrace.windowTicks = 0 end
if type(wardrobeTrace.changeId) ~= "number" then wardrobeTrace.changeId = 0 end

local function traceWardrobe(message, requireWindow)
    if wardrobeTrace.enabled ~= true or wardrobeTrace.lines >= MAX_WARDROBE_TRACE_LINES
            or (requireWindow == true and wardrobeTrace.windowTicks <= 0)
            or type(print) ~= "function" then return end
    wardrobeTrace.lines = wardrobeTrace.lines + 1
    pcall(print, "[ChilaSeda_MirageWardrobeTrace] " .. tostring(message))
end

local function safeRead(fn, object)
    if type(fn) ~= "function" or not object then return nil end
    local ok, value = pcall(fn, object)
    return ok and value or nil
end

local function wornSummary(player)
    local worn = safeRead(player and player.getWornItems, player)
    if not worn or type(worn.size) ~= "function"
            or type(worn.getItemByIndex) ~= "function" then return "unavailable" end
    local ok, size = pcall(worn.size, worn)
    if not ok or type(size) ~= "number" then return "unavailable" end
    local entries = {}
    for index = 0, math.min(size - 1, 31) do
        local item = safeRead(worn.getItemByIndex, worn, index)
        if item then
            local fullType = safeRead(item.getFullType, item) or "?"
            local location = safeRead(item.getLocation, item) or "?"
            entries[#entries + 1] = tostring(location) .. "=" .. tostring(fullType)
        end
    end
    return tostring(size) .. "[" .. table.concat(entries, ",") .. "]"
end

local function isLocalPlayer(player)
    local localPlayer = type(getPlayer) == "function" and getPlayer()
        or (type(getSpecificPlayer) == "function" and getSpecificPlayer(0) or nil)
    return localPlayer ~= nil and player == localPlayer
end

if Events and Events.OnClothingUpdated and type(Events.OnClothingUpdated.Add) == "function" then
    Events.OnClothingUpdated.Add(function(player)
        if not isLocalPlayer(player) then return end
        wardrobeTrace.changeId = wardrobeTrace.changeId + 1
        wardrobeTrace.windowTicks = WARDROBE_TRACE_WINDOW_TICKS
        local bridges = core.appearanceRenderBridges
        local bridge = type(bridges) == "table" and bridges[player] or nil
        traceWardrobe("event=clothing change=" .. tostring(wardrobeTrace.changeId)
            .. " worn=" .. wornSummary(player)
            .. " bridge=" .. tostring(type(bridge) == "table")
            .. " capture=" .. tostring(type(core.appearanceCapturePlayers) == "table"
                and core.appearanceCapturePlayers[player] == true))
    end)
end
if Events and Events.OnTick and type(Events.OnTick.Add) == "function" then
    Events.OnTick.Add(function()
        if wardrobeTrace.windowTicks > 0 then wardrobeTrace.windowTicks = wardrobeTrace.windowTicks - 1 end
    end)
end

local function snapshotSummary(snapshot)
    local worn = type(snapshot) == "table" and snapshot.wornItems or nil
    return type(worn) == "table" and tostring(#worn) or "unavailable"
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

local function captureWornWeightState(player)
    if not player or type(player.getWornItems) ~= "function" then
        return nil, "physical-worn-items-api-unavailable"
    end
    local ok, worn = pcall(player.getWornItems, player)
    if not ok or not worn or type(worn.size) ~= "function"
            or type(worn.getItemByIndex) ~= "function" then
        return nil, "physical-worn-items-list-unavailable"
    end
    local state = {}
    for index = 0, worn:size() - 1 do
        local item = worn:getItemByIndex(index)
        if item then
            if type(item.getActualWeight) ~= "function"
                    or type(item.getEquippedWeight) ~= "function"
                    or type(item.getContentsWeight) ~= "function"
                    or type(item.setActualWeight) ~= "function" then
                return nil, "physical-worn-item-weight-api-unavailable"
            end
            local itemOk, actualWeight, equippedWeight, contentsWeight = pcall(function()
                return item:getActualWeight(), item:getEquippedWeight(), item:getContentsWeight()
            end)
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
            state[#state + 1] = {
                item = item,
                actualWeight = actualWeight,
                adjustedActualWeight = math.max(0, targetActualWeight),
            }
        end
    end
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
    local applied = {}
    for _, entry in ipairs(state or {}) do
        local ok = pcall(entry.item.setActualWeight, entry.item,
                entry.adjustedActualWeight)
        if not ok then
            restoreWeightState(applied)
            return false
        end
        applied[#applied + 1] = entry
    end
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
        local beforeState = captureWornWeightState(player)
        local physicalBefore = isLocalPlayer(player) and wornSummary(player) or "not-local"
        local results = packCall(originalBeginBridge, player, ...)
        if not results[1] then error(results[2]) end
        if isLocalPlayer(player) and wardrobeTrace.windowTicks > 0 then
            local bridges = core.appearanceRenderBridges
            local bridge = type(bridges) == "table" and bridges[player] or nil
            local revision = type(core.getAppearanceRevision) == "function"
                and safeRead(core.getAppearanceRevision, player) or "na"
            traceWardrobe("event=render-bridge change=" .. tostring(wardrobeTrace.changeId)
                .. " phase=begin result="
                .. tostring(results[2] == true and "installed" or "skipped")
                .. " detail=" .. tostring(results[3] or "none")
                .. " wornTouched=" .. tostring(type(bridge) == "table"
                    and bridge.wornTouched == true)
                .. " physicalBefore=" .. physicalBefore
                .. " currentWorn=" .. wornSummary(player)
                .. " snapshot=" .. snapshotSummary(type(bridge) == "table" and bridge.snapshot)
                .. " revision=" .. tostring(revision))
        end
        if results[2] == true then
            local bridges = core.appearanceRenderBridges
            local bridge = type(bridges) == "table" and bridges[player] or nil
            if type(bridge) == "table" and bridge.wornTouched == true then
                if type(beforeState) ~= "table" or not applyWeightState(beforeState) then
                    pcall(core.endAppearanceRenderBridges)
                    return false, "physical-worn-weight-normalization-failed"
                end
                bridge.chilaSedaPhysicalWeightState = beforeState
                activeWeightAdjustments[player] = beforeState
                if isLocalPlayer(player) and wardrobeTrace.windowTicks > 0 then
                    traceWardrobe("event=physical-weight change="
                        .. tostring(wardrobeTrace.changeId) .. " phase=normalize result=applied"
                        .. " items=" .. tostring(#beforeState))
                end
            end
        end
        return unpackPacked({ n = results.n - 1,
            unpackValues(results, 2, results.n) })
    end

    core.endAppearanceRenderBridges = function(...)
        local ending = {}
        if type(core.appearanceRenderBridges) == "table" then
            for player, bridge in pairs(core.appearanceRenderBridges) do
                if isLocalPlayer(player) then
                    ending[#ending + 1] = {
                        player = player,
                        bridge = bridge,
                        physical = wornSummary(player),
                    }
                end
            end
        end
        local results = packCall(originalEndBridges, ...)
        for _, entry in ipairs(ending) do
            if wardrobeTrace.windowTicks > 0 then
                traceWardrobe("event=render-bridge change="
                    .. tostring(wardrobeTrace.changeId) .. " phase=end result="
                    .. tostring(results[1] and results[2] == true and "restored" or "failed")
                    .. " count=" .. tostring(results[3] or 1)
                    .. " wornTouched=" .. tostring(entry.bridge.wornTouched == true)
                    .. " before=" .. entry.physical
                    .. " after=" .. wornSummary(entry.player))
            end
        end
        for player, state in pairs(activeWeightAdjustments) do
            local restored = restoreWeightState(state)
            if isLocalPlayer(player) and wardrobeTrace.windowTicks > 0 then
                traceWardrobe("event=physical-weight change="
                    .. tostring(wardrobeTrace.changeId) .. " phase=restore result="
                    .. tostring(restored and "ok" or "failed")
                    .. " items=" .. tostring(#state))
            end
            activeWeightAdjustments[player] = nil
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
traceWardrobe("event=install result=ready enabled=" .. tostring(wardrobeTrace.enabled)
    .. " cap=" .. tostring(MAX_WARDROBE_TRACE_LINES)
    .. " windowTicks=" .. tostring(WARDROBE_TRACE_WINDOW_TICKS), false)
