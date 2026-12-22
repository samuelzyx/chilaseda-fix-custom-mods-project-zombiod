require "ISUI/ISInventoryPaneContextMenu"
require "TimedActions/ISEatFoodAction"
require "TimedActions/ISDrinkFluidAction"
require "TimedActions/ISWearClothing"

local MOD_ID = "ChilaSeda_AccessibleConsumeFromSource"
local TRACE_ENABLED = true
local TRACE_LIMIT = 32
local traceCount = 0
local installed = false
local cancelActionWrapper = nil
local pendingCancellation = {}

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
    local callOk, value = pcall(function()
        return fn(object, unpackValues(args))
    end)
    if callOk then return value end
    return nil
end

local function isNetworkSession()
    if type(isClient) == "function" then
        local ok, value = pcall(isClient)
        if ok and value == true then return true end
    end
    if type(isServer) == "function" then
        local ok, value = pcall(isServer)
        if ok and value == true then return true end
    end
    return false
end

local function itemFromWorldObject(item)
    if type(instanceof) == "function" then
        local ok, isWorld = pcall(instanceof, item, "IsoWorldInventoryObject")
        if ok and isWorld then return call(item, "getItem") end
    end
    return item
end

local function itemType(item)
    return tostring(call(item, "getFullType") or "unknown")
end

local function containerContains(container, item)
    if not container or not item then return false end
    local ok, contains = pcall(function() return container:contains(item) end)
    return ok and contains == true
end

local function listContains(list, value)
    if not list or not value then return false end
    local ok, contains = pcall(function() return list:contains(value) end)
    if ok and contains == true then return true end
    local size = call(list, "size")
    if type(size) == "number" then
        for index = 0, size - 1 do
            if call(list, "get", index) == value then return true end
        end
    elseif type(list) == "table" then
        for _, entry in ipairs(list) do
            if entry == value then return true end
        end
    end
    return false
end

local function isAccessibleSource(player, item, expectedContainer)
    if not player or not item then return false end
    local source = expectedContainer or call(item, "getContainer")
    if not source or not containerContains(source, item) then return false end

    local inventory = call(player, "getInventory")
    if not inventory then return false end
    if source == inventory then return true end
    local inCharacterInventory = call(source, "isInCharacterInventory", player)
    if inCharacterInventory == true then return true end

    local contextMenu = ISInventoryPaneContextMenu
    if contextMenu and type(contextMenu.getContainers) == "function" then
        local ok, containers = pcall(contextMenu.getContainers, player)
        if ok and listContains(containers, source) then return true end
    end
    return false
end

local function hasRequiredItem(item)
    local required = call(item, "getRequireInHandOrInventory")
    if not required then return false end
    local size = call(required, "size")
    return type(size) ~= "number" or size > 0
end

local function canUseDirectSource(player, inputItem)
    if isNetworkSession() then return nil, "network-fallback" end
    local item = itemFromWorldObject(inputItem)
    if not item then return nil, "item-unavailable" end
    local source = call(item, "getContainer")
    if not isAccessibleSource(player, item, source) then
        return nil, "source-not-accessible"
    end
    if hasRequiredItem(item) then return nil, "required-tool-uses-vanilla" end
    return { item = item, source = source }
end

local function markDirect(action, details, kind)
    if not action or not details then return false end
    action.chilaSedaConsumeDirect = true
    action.chilaSedaConsumeKind = kind
    action.chilaSedaConsumeSource = details.source
    action.chilaSedaConsumeItem = details.item
    action.chilaSedaConsumeTerminal = false
    action.stopOnWalk = false
    action.stopOnRun = false
    trace("event=action-ready kind=" .. kind .. " item=" .. itemType(details.item)
        .. " source=" .. tostring(call(details.source, "getType") or "container")
        .. " stopOnWalk=false stopOnRun=false")
    return true
end

local function actionStillHasSource(action)
    return action and action.chilaSedaConsumeDirect == true
        and isAccessibleSource(action.character, action.chilaSedaConsumeItem,
            action.chilaSedaConsumeSource)
end

local function installActionClass(actionClass, kind)
    if type(actionClass) ~= "table" or actionClass.__ChilaSedaConsumeSourceInstalled then
        return
    end
    local originalIsValid = actionClass.isValid
    local originalComplete = actionClass.complete
    local originalStop = actionClass.stop
    local originalPerform = actionClass.perform

    if type(originalIsValid) == "function" then
        actionClass.isValid = function(action, ...)
            if action and action.chilaSedaConsumeDirect then
                local valid = actionStillHasSource(action)
                if not valid then
                    trace("event=action-invalid kind=" .. kind .. " reason=source-no-longer-accessible")
                end
                return valid
            end
            return originalIsValid(action, ...)
        end
    end

    if type(originalComplete) == "function" then
        actionClass.complete = function(action, ...)
            if action and action.chilaSedaConsumeDirect then
                if action.chilaSedaConsumeTerminal then return true end
                if not actionStillHasSource(action) then return false end
                local ok, result = pcall(originalComplete, action, ...)
                if not ok then error(result) end
                if result ~= false then
                    action.chilaSedaConsumeTerminal = true
                    trace("event=complete kind=" .. kind .. " item="
                        .. itemType(action.chilaSedaConsumeItem))
                end
                return result
            end
            return originalComplete(action, ...)
        end
    end

    if kind == "drink" then
        local originalUpdateEat = actionClass.updateEat
        if type(originalUpdateEat) == "function" then
            actionClass.updateEat = function(action, delta, ...)
                if not (action and action.chilaSedaConsumeDirect) then
                    return originalUpdateEat(action, delta, ...)
                end
                if not actionStillHasSource(action) or not action.fluidContainer
                    or action.fluidContainer:isEmpty() then return end
                local targetRatio = delta * action.targetConsumedRatio
                local consumedRatio = action.startRatio - action.fluidContainer:getFilledRatio()
                local ratioToConsume = targetRatio - consumedRatio
                if ratioToConsume > 0 then
                    local currentRatio = action.fluidContainer:getFilledRatio()
                    if currentRatio > 0 then
                        local deltaToConsume = ratioToConsume / currentRatio
                        action.character:DrinkFluid(action.item, deltaToConsume, action.useUtensil)
                        action.item:syncItemFields()
                    end
                end
                action.consumedRatio = action.startRatio - action.fluidContainer:getFilledRatio()
            end
        end
    end

    if type(originalStop) == "function" and type(originalComplete) == "function"
        and type(originalPerform) == "function" then
        actionClass.stop = function(action, ...)
            if not (action and action.chilaSedaConsumeDirect) then
                return originalStop(action, ...)
            end
            if action.chilaSedaConsumeTerminal then
                return
            end
            local playerNum = call(action.character, "getPlayerNum") or 0
            local cancelMode = pendingCancellation[playerNum]
            if cancelMode == "explicit" then
                trace("event=interruption result=cancelled kind=" .. kind
                    .. " reason=explicit-cancel")
                return originalStop(action, ...)
            elseif cancelMode == "retrigger" then
                trace("event=interruption result=deferred kind=" .. kind
                    .. " reason=vanilla-retrigger")
                return originalStop(action, ...)
            end
            if not actionStillHasSource(action) then
                trace("event=interruption result=cancelled kind=" .. kind
                    .. " reason=source-no-longer-accessible")
                return originalStop(action, ...)
            end
            local ok, result = pcall(action.complete, action)
            if not ok or result == false then
                trace("event=interruption result=vanilla-stop kind=" .. kind
                    .. " reason=completion-failed")
                return originalStop(action, ...)
            end
            action.item:setJobDelta(0.0)
            trace("event=interruption result=committed kind=" .. kind
                .. " reason=movement-or-action-interrupt")
            return originalPerform(action, ...)
        end
    end

    actionClass.__ChilaSedaConsumeSourceInstalled = true
end

local function installCancelActionBridge()
    local originalCancel = rawget(_G, "CancelAction")
    if type(originalCancel) ~= "function" or originalCancel == cancelActionWrapper then
        return
    end
    local wrapper = function(playerNum, addPreviousToRetrigger, ...)
        playerNum = tonumber(playerNum) or 0
        pendingCancellation[playerNum] = addPreviousToRetrigger == true
            and "retrigger" or "explicit"
        local ok, result = pcall(originalCancel, playerNum, addPreviousToRetrigger, ...)
        pendingCancellation[playerNum] = nil
        if not ok then error(result) end
        return result
    end
    cancelActionWrapper = wrapper
    _G.CancelAction = wrapper
end

local function queueDirectEat(items, percentage, playerNum, openingRecipe, eatPercentage)
    if openingRecipe then return false, "opening-recipe-uses-vanilla" end
    local actualItems = ISInventoryPane and ISInventoryPane.getActualItems
        and ISInventoryPane.getActualItems(items) or items
    local item = type(actualItems) == "table" and actualItems[1] or nil
    local player = type(getSpecificPlayer) == "function" and getSpecificPlayer(playerNum) or nil
    local details, reason = canUseDirectSource(player, item)
    if not details then return false, reason end

    local mask = ISInventoryPaneContextMenu.getEatingMask(player, true)
    local action = ISEatFoodAction:new(player, details.item, percentage)
    if not markDirect(action, details, "eat") then return false, "action-create-failed" end
    action.chilaSedaRestoreMask = mask or nil
    ISTimedActionQueue.add(action)
    if mask then ISTimedActionQueue.add(ISWearClothing:new(player, mask, 50)) end
    trace("event=dispatch kind=eat item=" .. itemType(details.item)
        .. " portion=" .. tostring(percentage)
        .. " eatPercentage=" .. tostring(eatPercentage))
    return true
end

local function queueDirectDrink(inputItem, percentage, player, openingRecipe)
    if openingRecipe then return false, "opening-recipe-uses-vanilla" end
    local details, reason = canUseDirectSource(player, inputItem)
    if not details then return false, reason end

    local mask = ISInventoryPaneContextMenu.getEatingMask(player, true)
    -- Vanilla's constructor is (character, item, percentage); retain exact portion.
    local action = ISDrinkFluidAction:new(player, inputItem, percentage)
    if not markDirect(action, details, "drink") then return false, "action-create-failed" end
    action.chilaSedaRestoreMask = mask or nil
    ISTimedActionQueue.add(action)
    if mask then ISTimedActionQueue.add(ISWearClothing:new(player, mask, 50)) end
    trace("event=dispatch kind=drink item=" .. itemType(details.item)
        .. " portion=" .. tostring(percentage))
    return true
end

local function install()
    if installed then
        installCancelActionBridge()
        return
    end
    if not ISInventoryPaneContextMenu or not ISTimedActionQueue then return end
    installActionClass(ISEatFoodAction, "eat")
    installActionClass(ISDrinkFluidAction, "drink")
    installCancelActionBridge()

    local menu = ISInventoryPaneContextMenu
    local originalEatItems = menu.onEatItems
    if type(originalEatItems) == "function" then
        menu.onEatItems = function(items, percentage, playerNum, openingRecipe, eatPercentage, ...)
            local ok, reason = queueDirectEat(items, percentage, playerNum,
                openingRecipe, eatPercentage)
            if ok then return end
            trace("event=dispatch result=vanilla kind=eat reason=" .. tostring(reason))
            return originalEatItems(items, percentage, playerNum, openingRecipe,
                eatPercentage, ...)
        end
    end

    local originalDrink = menu.onDrinkFluid
    if type(originalDrink) == "function" then
        menu.onDrinkFluid = function(item, percentage, player, openingRecipe, realItem, ...)
            local ok, reason = queueDirectDrink(item, percentage, player, openingRecipe)
            if ok then return end
            trace("event=dispatch result=vanilla kind=drink reason=" .. tostring(reason))
            return originalDrink(item, percentage, player, openingRecipe, realItem, ...)
        end
    end
    installed = true
    trace("event=installed result=ready network=vanilla-fallback")
end

if Events and Events.OnGameBoot and type(Events.OnGameBoot.Add) == "function" then
    Events.OnGameBoot.Add(install)
end
if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
    Events.OnGameStart.Add(install)
end
