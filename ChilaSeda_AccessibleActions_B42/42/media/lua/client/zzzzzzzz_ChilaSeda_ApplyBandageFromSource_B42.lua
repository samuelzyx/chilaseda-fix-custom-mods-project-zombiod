require "ISUI/ISInventoryPaneContextMenu"
require "TimedActions/ISApplyBandage"

local MOD_ID = "ChilaSeda_ApplyBandageFromSource"
local TRACE_ENABLED = true
local TRACE_LIMIT = 24
local traceCount = 0
local pendingByPlayer = setmetatable({}, { __mode = "k" })
local cancelledByEscape = setmetatable({}, { __mode = "k" })

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    if type(print) == "function" then
        pcall(print, "[" .. MOD_ID .. "] " .. tostring(message))
    end
end

local function call(object, method, ...)
    if not object then return nil end
    local ok, fn = pcall(function() return object[method] end)
    if not ok or type(fn) ~= "function" then return nil end
    local args = { ... }
    local unpackValues = table.unpack or unpack
    local callOk, value = pcall(function() return fn(object, unpackValues(args)) end)
    if callOk then return value end
    return nil
end

local function isSinglePlayer()
    if type(isClient) == "function" then
        local ok, value = pcall(isClient)
        if not ok or value == true then return false end
    end
    if type(isServer) == "function" then
        local ok, value = pcall(isServer)
        if not ok or value == true then return false end
    end
    return true
end

local function listContains(list, expected)
    if not list or not expected then return false end
    if call(list, "contains", expected) == true then return true end
    local size = call(list, "size")
    if type(size) == "number" then
        for index = 0, size - 1 do
            if call(list, "get", index) == expected then return true end
        end
    elseif type(list) == "table" then
        for _, value in ipairs(list) do
            if value == expected then return true end
        end
    end
    return false
end

local function sourceContains(source, item)
    return source ~= nil and item ~= nil and call(source, "contains", item) == true
        and call(item, "getContainer") == source
end

local function sourceIsAccessible(player, item, source)
    if not player or not sourceContains(source, item) then return false end
    local inventory = call(player, "getInventory")
    if not inventory then return false end
    if source == inventory or call(source, "isInCharacterInventory", player) == true then
        return true
    end
    local menu = ISInventoryPaneContextMenu
    if menu and type(menu.getContainers) == "function" then
        local ok, containers = pcall(menu.getContainers, player)
        return ok and listContains(containers, source)
    end
    return false
end

local function isMarked(action)
    return action and action.chilaSedaBandageSource ~= nil
end

local function sourceValid(action)
    return action and action.chilaSedaBandageSource ~= nil
        and sourceIsAccessible(action.character, action.item, action.chilaSedaBandageSource)
end

local function needsBandage(bodyPart)
    if not bodyPart then return false end
    for _, method in ipairs({ "scratched", "deepWounded", "bitten", "stitched", "bleeding", "isBurnt", "bandaged" }) do
        if type(bodyPart[method]) ~= "function" then return false end
    end
    return bodyPart:scratched() or bodyPart:deepWounded() or bodyPart:bitten()
        or bodyPart:stitched() or bodyPart:bleeding()
        or (bodyPart:isBurnt() and not bodyPart:bandaged())
end

local function actionValid(action)
    if not sourceValid(action) or type(action.isValid) ~= "function" then return false end
    if action.doIt and not needsBandage(action.bodyPart) then return false end
    local ok, valid = pcall(action.isValid, action)
    return ok and valid == true
end

local originalApplyBandage = ISInventoryPaneContextMenu.applyBandage
local originalIsValid = ISApplyBandage.isValid
local originalComplete = ISApplyBandage.complete
local originalResetQueue = ISTimedActionQueue.resetQueue

if type(originalApplyBandage) == "function"
        and not ISInventoryPaneContextMenu.chilaSedaBandageSourceInstalled then
    ISInventoryPaneContextMenu.applyBandage = function(item, bodyPart, playerNum, ...)
        if not isSinglePlayer() then
            trace("event=menu fallback=vanilla reason=network-mode")
            return originalApplyBandage(item, bodyPart, playerNum, ...)
        end
        local player = getSpecificPlayer(playerNum)
        local source = item and call(item, "getContainer")
        if not player or player ~= getSpecificPlayer(playerNum)
                or not sourceIsAccessible(player, item, source) then
            trace("event=menu fallback=vanilla reason=source-not-accessible")
            return originalApplyBandage(item, bodyPart, playerNum, ...)
        end

        local action = ISApplyBandage:new(player, player, item, bodyPart, true)
        if not action then
            trace("event=menu fallback=vanilla reason=action-construction-failed")
            return originalApplyBandage(item, bodyPart, playerNum, ...)
        end
        action.chilaSedaBandageSource = source
        action.chilaSedaBandageTerminal = false
        cancelledByEscape[player] = nil
        ISTimedActionQueue.add(action)
        trace("event=menu result=queued-from-source type=" .. tostring(call(item, "getFullType")))
    end

    ISApplyBandage.isValid = function(action, ...)
        if not isMarked(action) then return originalIsValid(action, ...) end
        if not isSinglePlayer() or action.character ~= action.otherPlayer then
            trace("event=valid fallback=vanilla reason=scope-changed")
            return originalIsValid(action, ...)
        end
        if ISHealthPanel.DidPatientMove(action.character, action.otherPlayer,
                action.bandagedPlayerX, action.bandagedPlayerY) then
            return false
        end
        local valid = sourceValid(action) and (not action.doIt or needsBandage(action.bodyPart))
        trace("event=valid result=" .. tostring(valid) .. " source=container")
        return valid
    end

    ISApplyBandage.complete = function(action, ...)
        if not isMarked(action) then
            return originalComplete(action, ...)
        end
        if action.chilaSedaBandageTerminal then return true end
        if not isSinglePlayer() or action.character ~= action.otherPlayer
                or not actionValid(action) then
            trace("event=complete result=blocked reason=source-or-scope-changed")
            return false
        end

        local source = action.chilaSedaBandageSource
        local item = action.item
        local results = { originalComplete(action, ...) }
        local completed = results[1] == true
        if completed and sourceContains(source, item) then
            local ok, removed = pcall(function() return source:Remove(item) end)
            if ok and removed ~= false and not sourceContains(source, item) then
                trace("event=complete result=source-item-removed-once")
            else
                trace("event=complete result=source-removal-failed item-retained")
            end
            action.chilaSedaBandageTerminal = true
        elseif completed then
            action.chilaSedaBandageTerminal = true
            trace("event=complete result=item-already-removed")
        end
        return (table.unpack or unpack)(results)
    end

    ISTimedActionQueue.resetQueue = function(queue, ...)
        local player = queue and queue.character
        local snapshot = {}
        if isSinglePlayer() and player and not cancelledByEscape[player]
                and queue and type(queue.queue) == "table" then
            for _, action in ipairs(queue.queue) do
                if isMarked(action) and action.character == player and not action.chilaSedaBandageTerminal then
                    snapshot[#snapshot + 1] = action
                end
            end
        end

        local results = { pcall(originalResetQueue, queue, ...) }
        if not results[1] then error(results[2]) end
        if #snapshot > 0 then
            pendingByPlayer[player] = snapshot
            trace("event=queue-reset result=saved-for-revalidation count=" .. tostring(#snapshot))
        end
        return (table.unpack or unpack)(results, 2)
    end

    local function resumeAfterInterruption()
        for player, actions in pairs(pendingByPlayer) do
            if not player or call(player, "isDead") == true then
                pendingByPlayer[player] = nil
            elseif call(player, "isWalking") ~= true and call(player, "isRunning") ~= true
                    and call(player, "isAttacking") ~= true then
                local queue = ISTimedActionQueue.getTimedActionQueue(player)
                if queue and type(queue.queue) == "table" and #queue.queue == 0 then
                    pendingByPlayer[player] = nil
                    local resumed = 0
                    for _, action in ipairs(actions) do
                        if actionValid(action) and not action.chilaSedaBandageTerminal then
                            ISTimedActionQueue.add(action)
                            resumed = resumed + 1
                        else
                            trace("event=resume result=discarded reason=source-or-wound-invalid")
                        end
                    end
                    trace("event=resume result=checked count=" .. tostring(resumed))
                end
            end
        end
    end

    local function cancelOnEscape(key)
        if key ~= Keyboard.KEY_ESCAPE then return end
        local player = getSpecificPlayer(0)
        if player then
            pendingByPlayer[player] = nil
            cancelledByEscape[player] = true
            trace("event=cancel result=escape-cleared")
        end
    end

    if Events and Events.OnTick and Events.OnTick.Add then Events.OnTick.Add(resumeAfterInterruption) end
    if Events and Events.OnKeyStartPressed and Events.OnKeyStartPressed.Add then
        Events.OnKeyStartPressed.Add(cancelOnEscape)
    end
    ISInventoryPaneContextMenu.chilaSedaBandageSourceInstalled = true
    trace("event=installed scope=singleplayer-self-container floor-and-mp-vanilla")
else
    trace("event=install fallback=vanilla reason=callback-unavailable-or-already-installed")
end
