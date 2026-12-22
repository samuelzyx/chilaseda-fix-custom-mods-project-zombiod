require "TimedActions/ISDryMyself"
require "ISUI/ISInventoryPaneContextMenu"

local TAG = "[ChilaSeda_DryMyselfFromSource] "
local TRACE_ENABLED = true
local MAX_TRACE_LINES = 20
local traceLines = 0
if ISInventoryPaneContextMenu.chilaSedaDryMyselfSourceInstalled then return end
local originalMenu = ISInventoryPaneContextMenu.dryMyself
local originalIsValid = ISDryMyself.isValid
local originalStart = ISDryMyself.start

local function trace(message)
    if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
    traceLines = traceLines + 1
    print(TAG .. message)
end

local function isSinglePlayer()
    return type(isClient) == "function"
        and type(isServer) == "function"
        and not isClient()
        and not isServer()
end

local function sourceContains(sourceContainer, item)
    if not sourceContainer or type(sourceContainer.contains) ~= "function" then
        return false
    end
    local ok, contains = pcall(sourceContainer.contains, sourceContainer, item)
    return ok and contains == true
end

local function getWetness(character)
    if not character or type(character.getStats) ~= "function"
            or not CharacterStat or CharacterStat.WETNESS == nil then
        return nil
    end
    local okStats, stats = pcall(character.getStats, character)
    if not okStats or not stats or type(stats.get) ~= "function" then
        return nil
    end
    local okWetness, wetness = pcall(stats.get, stats, CharacterStat.WETNESS)
    if not okWetness or type(wetness) ~= "number" then return nil end
    return wetness
end

local function callOriginalMenu(item, player, ...)
    if type(originalMenu) ~= "function" then return end
    return originalMenu(item, player, ...)
end

ISInventoryPaneContextMenu.dryMyself = function(item, player, ...)
    if not isSinglePlayer() then
        trace("event=menu result=vanilla-fallback reason=not-singleplayer-or-api-unavailable")
        return callOriginalMenu(item, player, ...)
    end
    if type(originalMenu) ~= "function" or not item
            or type(item.getContainer) ~= "function" then
        trace("event=menu result=fallback reason=menu-or-item-api-unavailable")
        return callOriginalMenu(item, player, ...)
    end

    local playerObj = getSpecificPlayer(player)
    local inventory = playerObj and playerObj:getInventory()
    local sourceContainer = item:getContainer()
    if not playerObj or not inventory or not sourceContainer
            or sourceContainer == inventory or not sourceContains(sourceContainer, item)
            or type(ISDryMyself.new) ~= "function"
            or type(ISTimedActionQueue) ~= "table"
            or type(ISTimedActionQueue.add) ~= "function" then
        trace("event=menu result=vanilla-fallback reason=source-or-action-unavailable")
        return callOriginalMenu(item, player, ...)
    end

    local action = ISDryMyself:new(playerObj, item)
    if not action then
        trace("event=menu result=vanilla-fallback reason=action-construction-failed")
        return callOriginalMenu(item, player, ...)
    end

    action.chilaSedaDirectDryingSource = sourceContainer
    action.chilaSedaResumeDrying = true
    if type(action.maxTime) == "number" and action.chilaSedaResumeBaseMaxTime == nil then
        action.chilaSedaResumeBaseMaxTime = action.maxTime
    end
    ISTimedActionQueue.add(action)
    trace("event=menu result=queued-from-source item=" .. tostring(item:getFullType()))
end

ISDryMyself.isValid = function(action, ...)
    local sourceContainer = action and action.chilaSedaDirectDryingSource
    if not sourceContainer then return originalIsValid(action, ...) end
    if not isSinglePlayer() then
        trace("event=valid result=vanilla-fallback reason=network-mode")
        return originalIsValid(action, ...)
    end

    local item = action.item
    if not item or not sourceContains(sourceContainer, item)
            or type(item.getContainer) ~= "function"
            or item:getContainer() ~= sourceContainer
            or type(item.getCurrentUsesFloat) ~= "function" then
        trace("event=valid result=false reason=item-not-in-captured-source")
        return false
    end

    local okUses, uses = pcall(item.getCurrentUsesFloat, item)
    local wetness = getWetness(action.character)
    local valid = okUses and type(uses) == "number" and uses > 0
        and wetness ~= nil and wetness > 0
    trace("event=valid result=" .. tostring(valid) .. " uses=" .. tostring(uses)
        .. " wetness=" .. tostring(wetness))
    return valid
end

ISDryMyself.start = function(action, ...)
    if action and action.chilaSedaDirectDryingSource and isSinglePlayer() then
        local sourceContainer = action.chilaSedaDirectDryingSource
        local item = action.item
        if not item or not sourceContains(sourceContainer, item)
                or type(item.getContainer) ~= "function"
                or item:getContainer() ~= sourceContainer then
            trace("event=start result=vanilla-start reason=source-changed")
        else
            trace("event=start result=source-retained item=" .. tostring(item:getFullType()))
        end
    end
    return originalStart(action, ...)
end

ISInventoryPaneContextMenu.chilaSedaDryMyselfSourceInstalled = true
trace("event=installed singleplayer direct-source path; multiplayer keeps vanilla transfer")
