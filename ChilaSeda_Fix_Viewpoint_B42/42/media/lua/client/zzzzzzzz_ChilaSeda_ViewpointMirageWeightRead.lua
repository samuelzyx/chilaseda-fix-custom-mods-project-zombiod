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
        local results = packCall(originalBeginBridge, player, ...)
        if not results[1] then error(results[2]) end
        if results[2] == true then
            local bridges = core.appearanceRenderBridges
            local bridge = type(bridges) == "table" and bridges[player] or nil
            if type(bridge) == "table" and bridge.wornTouched == true then
                if type(beforeState) ~= "table" or not applyWeightState(beforeState) then
                    -- A transient worn-item read/setter failure must not tear
                    -- down Mirage's already installed render snapshot. Keep the
                    -- skin bridge for this frame; the normal next-frame bridge
                    -- cycle will retry weight normalization from physical gear.
                    if type(beforeState) == "table" then
                        restoreWeightState(beforeState)
                    end
                    activeWeightAdjustments[player] = nil
                    bridge.chilaSedaPhysicalWeightNormalizationPending = true
                    return true, "physical-worn-weight-normalization-deferred"
                end
                bridge.chilaSedaPhysicalWeightState = beforeState
                bridge.chilaSedaPhysicalWeightNormalizationPending = nil
                activeWeightAdjustments[player] = beforeState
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
