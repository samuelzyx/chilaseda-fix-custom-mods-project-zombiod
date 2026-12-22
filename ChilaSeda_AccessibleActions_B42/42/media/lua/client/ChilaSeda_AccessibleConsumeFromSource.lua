require "ISUI/ISInventoryPaneContextMenu"
require "TimedActions/ISEatFoodAction"
require "TimedActions/ISDrinkFluidAction"
require "TimedActions/ISDrinkFromBottle"
require "TimedActions/ISTakePillAction"
require "TimedActions/ISUnequipAction"
require "TimedActions/ISWearClothing"

local MOD_ID = "ChilaSeda_AccessibleConsumeFromSource"
local TRACE_ENABLED = true
local TRACE_LIMIT = 32
local traceCount = 0
local installed = false
local cancelActionWrapper = nil
local pendingCancellation = {}
local flowsByPlayer = setmetatable({}, { __mode = "k" })
local queueResetWrapper = nil
local queueCompleteWrapper = nil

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

local function isMaskWorn(player, mask)
    if not player or not mask then return false end
    local bodyLocation = call(mask, "getBodyLocation")
    if bodyLocation and call(player, "getWornItem", bodyLocation) == mask then return true end
    local locations = {
        "MASK", "MASK_EYES", "MASK_FULL", "FULL_HAT", "FULL_SUIT_HEAD",
        "SCBA", "SCBANOTANK",
    }
    for _, name in ipairs(locations) do
        local location = ItemBodyLocation and ItemBodyLocation[name] or name
        if location and call(player, "getWornItem", location) == mask then return true end
    end
    return false
end

local function queueFor(player)
    if not player or type(ISTimedActionQueue.getTimedActionQueue) ~= "function" then return nil end
    local ok, queue = pcall(ISTimedActionQueue.getTimedActionQueue, player)
    return ok and queue or nil
end

local function queueHasAction(queue, action)
    if not queue or not action then return false end
    local actions = queue.queue
    if type(actions) ~= "table" then return false end
    for _, queued in ipairs(actions) do
        if queued == action then return true end
    end
    return false
end

local function tagFlowAction(flow, action, stage)
    if not action then return nil end
    action.chilaSedaConsumeFlow = flow
    action.chilaSedaConsumeStage = stage
    return action
end

local function createConsumeAction(flow)
    local action
    if flow.kind == "eat" then
        action = ISEatFoodAction:new(flow.player, flow.item, flow.percentage)
    elseif flow.kind == "drink" then
        local currentRatio = call(flow.item, "getFluidContainer")
        currentRatio = currentRatio and call(currentRatio, "getFilledRatio") or nil
        local sourceRatio = flow.consumeAction and flow.consumeAction.startRatio
        local target = flow.consumeAction and flow.consumeAction.targetConsumedRatio
        local percentage = flow.percentage
        if type(currentRatio) == "number" and type(sourceRatio) == "number"
            and type(target) == "number" then
            local consumed = sourceRatio - currentRatio
            local remaining = math.max(0, target - consumed)
            percentage = currentRatio > 0 and remaining / currentRatio or 0
        end
        action = ISDrinkFluidAction:new(flow.player, flow.inputItem, percentage)
    elseif flow.kind == "thirst" then
        action = ISDrinkFromBottle:new(flow.player, flow.item, flow.percentage)
    elseif flow.kind == "pill" then
        action = ISTakePillAction:new(flow.player, flow.item)
    end
    if action then
        markDirect(action, { item = flow.item, source = flow.source }, flow.kind)
        flow.consumeAction = action
        tagFlowAction(flow, action, "consume")
    end
    return action
end

local function createWearAction(flow, force)
    if not flow.mask or (not force and isMaskWorn(flow.player, flow.mask)) then return nil end
    local action = ISWearClothing:new(flow.player, flow.mask, 50)
    flow.wearAction = tagFlowAction(flow, action, "wear")
    return action
end

local function createUnequipAction(flow)
    if not flow.mask or not isMaskWorn(flow.player, flow.mask) then return nil end
    local action = ISUnequipAction:new(flow.player, flow.mask, 50)
    flow.unequipAction = tagFlowAction(flow, action, "unequip")
    return action
end

local function appendFlowAction(flow, action)
    if action and not queueHasAction(queueFor(flow.player), action) then
        ISTimedActionQueue.add(action)
        return true
    end
    return false
end

local function resumeFlow(flow, reason, restoreOnly)
    if not flow or flow.completed or flow.resuming then return end
    flow.resuming = true
    local player = flow.player
    local queue = queueFor(player)
    if restoreOnly or flow.cancelled then
        local wear = createWearAction(flow)
        if wear then
            appendFlowAction(flow, wear)
            trace("event=mask-recovery result=queued reason=" .. tostring(reason))
        elseif isMaskWorn(player, flow.mask) or not flow.mask then
            flow.restored = true
            flowsByPlayer[player] = nil
            trace("event=mask-recovery result=already-safe reason=" .. tostring(reason))
        end
        flow.resuming = false
        return
    end

    local maskWorn = flow.mask and isMaskWorn(player, flow.mask) or false
    local needsUnequip = maskWorn and not flow.consumed
    if maskWorn and not flow.consumed then
        local unequip = createUnequipAction(flow)
        if unequip then appendFlowAction(flow, unequip) end
    end

    if flow.consumed or (flow.consumeAction and flow.consumeAction.chilaSedaConsumeTerminal) then
        flow.consumed = true
    else
        local consume = createConsumeAction(flow)
        if consume then appendFlowAction(flow, consume) end
    end

    if flow.mask and (needsUnequip or not isMaskWorn(player, flow.mask)) then
        local wear = createWearAction(flow, needsUnequip)
        if wear then appendFlowAction(flow, wear) end
    elseif flow.mask and isMaskWorn(player, flow.mask) then
        flow.restored = true
    end
    if flow.consumed and (not flow.mask or flow.restored) then
        flow.completed = true
        flowsByPlayer[player] = nil
    end
    flow.resuming = false
    trace("event=flow-recovery result=queued reason=" .. tostring(reason)
        .. " consumed=" .. tostring(flow.consumed == true)
        .. " maskWorn=" .. tostring(isMaskWorn(player, flow.mask)))
end

local function scheduleFlowResume(flow, reason, restoreOnly)
    if not flow or flow.resumeScheduled then return end
    if not Events or not Events.OnTick or type(Events.OnTick.Add) ~= "function" then
        resumeFlow(flow, reason .. ":tick-unavailable", restoreOnly)
        return
    end
    flow.resumeScheduled = true
    local callback
    callback = function()
        if Events.OnTick and type(Events.OnTick.Remove) == "function" then
            Events.OnTick.Remove(callback)
        end
        flow.resumeScheduled = false
        resumeFlow(flow, reason, restoreOnly)
    end
    Events.OnTick.Add(callback)
end

local function installQueueFlowBridge()
    local queue = ISTimedActionQueue
    if type(queue) ~= "table" then return end
    local originalReset = queue.resetQueue
    if type(originalReset) == "function" and originalReset ~= queueResetWrapper then
        local wrapper = function(self, ...)
            local player = self and self.character
            local flow = player and flowsByPlayer[player] or nil
            local mode = player and pendingCancellation[call(player, "getPlayerNum") or 0] or nil
            if flow and not flow.completed then
                if mode == "explicit" then
                    flow.cancelled = true
                end
                if mode == "retrigger" then
                    flow.awaitingRetrigger = true
                end
            end
            local results = { originalReset(self, ...) }
            if flow and not flow.completed then
                if mode == "explicit" then
                    scheduleFlowResume(flow, "explicit-cancel", true)
                elseif mode ~= "retrigger" then
                    scheduleFlowResume(flow, "queue-reset", flow.cancelled == true)
                end
            end
            return unpack(results)
        end
        queueResetWrapper = wrapper
        queue.resetQueue = wrapper
    end

    local originalComplete = queue.onCompleted
    if type(originalComplete) == "function" and originalComplete ~= queueCompleteWrapper then
        local wrapper = function(self, action, ...)
            local player = self and self.character
            local flow = player and flowsByPlayer[player] or nil
            if flow and action == flow.unequipAction then flow.unequipped = true end
            if flow and action == flow.consumeAction then
                flow.consumed = action.chilaSedaConsumeTerminal == true
            end
            if flow and action == flow.wearAction then
                flow.restored = isMaskWorn(player, flow.mask)
                if flow.restored then
                    flow.completed = true
                    flowsByPlayer[player] = nil
                end
            end
            local wasRetriggering = flow and flow.awaitingRetrigger
                and self.current and self.current.retriggerLastAction == true
            local result = originalComplete(self, action, ...)
            if flow and wasRetriggering then
                flow.awaitingRetrigger = false
                local consume = flow.consumeAction
                local wear = flow.wearAction
                local anchor = queueHasAction(self, flow.unequipAction) and flow.unequipAction
                    or (queueHasAction(self, consume) and consume)
                    or (queueHasAction(self, wear) and wear)
                    or self.current
                if anchor == flow.unequipAction and not flow.consumed then
                    consume = createConsumeAction(flow)
                    if consume then ISTimedActionQueue.addAfter(anchor, consume); anchor = consume end
                end
                if flow.mask and not queueHasAction(self, wear) then
                    wear = createWearAction(flow, true)
                end
                if wear and not queueHasAction(self, wear) and anchor then
                    ISTimedActionQueue.addAfter(anchor, wear)
                end
                trace("event=flow-retrigger result=continued stage="
                    .. tostring(anchor and anchor.chilaSedaConsumeStage or "queue"))
            end
            return result
        end
        queueCompleteWrapper = wrapper
        queue.onCompleted = wrapper
    end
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

    if kind == "thirst" then
        local originalDrink = actionClass.drink
        if type(originalDrink) == "function" then
            actionClass.drink = function(action, food, percentage, ...)
                if not (action and action.chilaSedaConsumeDirect) then
                    return originalDrink(action, food, percentage, ...)
                end
                if not actionStillHasSource(action) then return end
                if percentage > 0.95 then percentage = 1.0 end
                local uses = math.floor(action.uses * percentage + 0.001)
                for _ = 1, uses do
                    if not actionStillHasSource(action) then break end
                    local stats = action.character:getStats()
                    if stats:isAboveMinimum(CharacterStat.THIRST) then
                        stats:remove(CharacterStat.THIRST, 0.1)
                        syncPlayerStats(action.character, SyncPlayerStatsPacket.Stat_Thirst)
                        if action.item:getFluidContainer():contains(Fluid.TaintedWater) then
                            local bodyDamage = action.character:getBodyDamage()
                            local poisonStats = action.character:getStats()
                            if poisonStats:get(CharacterStat.POISON) < 20
                                and poisonStats:getSickness() < 0.3 then
                                local basePoison = 10
                                if action.character:hasTrait(CharacterTrait.IRON_GUT) then basePoison = 5 end
                                if action.character:hasTrait(CharacterTrait.WEAK_STOMACH) then basePoison = 15 end
                                poisonStats:set(CharacterStat.POISON,
                                    math.min(poisonStats:get(CharacterStat.POISON) + basePoison, 20))
                                if isServer() then sendDamage(action.character) end
                            end
                        end
                        if action.item:getFluidContainer() then
                            local amount = action.item:getFluidContainer():getAmount() - 0.12
                            action.item:getFluidContainer():adjustAmount(math.max(0, amount))
                        end
                    end
                end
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

local function startConsumeFlow(player, details, mask, kind, inputItem, percentage)
    if not player or (mask and flowsByPlayer[player]) then
        return nil, "consume-flow-already-active"
    end
    local flow = {
        player = player,
        item = details.item,
        source = details.source,
        inputItem = inputItem or details.item,
        percentage = percentage,
        mask = mask or nil,
        kind = kind,
    }
    if flow.mask then flowsByPlayer[player] = flow end
    if flow.mask then appendFlowAction(flow, createUnequipAction(flow)) end
    local consume = createConsumeAction(flow)
    if not consume then
        if flow.mask then flowsByPlayer[player] = nil end
        return nil, "consume-action-unavailable"
    end
    appendFlowAction(flow, consume)
    if flow.mask then appendFlowAction(flow, createWearAction(flow, true)) end
    trace("event=flow-start kind=" .. kind .. " mask=" .. tostring(flow.mask ~= nil)
        .. " sequence=" .. (flow.mask and "unequip>consume>wear" or "consume"))
    return flow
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

    local mask = ISInventoryPaneContextMenu.getEatingMask(player, false)
    local flow, flowReason = startConsumeFlow(player, details, mask, "eat", details.item, percentage)
    if not flow then return false, flowReason end
    trace("event=dispatch kind=eat item=" .. itemType(details.item)
        .. " portion=" .. tostring(percentage)
        .. " eatPercentage=" .. tostring(eatPercentage))
    return true
end

local function queueDirectDrink(inputItem, percentage, player, openingRecipe)
    if openingRecipe then return false, "opening-recipe-uses-vanilla" end
    local details, reason = canUseDirectSource(player, inputItem)
    if not details then return false, reason end

    local mask = ISInventoryPaneContextMenu.getEatingMask(player, false)
    local flow, flowReason = startConsumeFlow(player, details, mask,
        "drink", inputItem, percentage)
    if not flow then return false, flowReason end
    trace("event=dispatch kind=drink item=" .. itemType(details.item)
        .. " portion=" .. tostring(percentage))
    return true
end

local function queueDirectThirst(inputItem, player, percentage, openingRecipe)
    if openingRecipe then return false, "opening-recipe-uses-vanilla" end
    local details, reason = canUseDirectSource(player, inputItem)
    if not details then return false, reason end
    local mask = ISInventoryPaneContextMenu.getEatingMask(player, false)
    local flow, flowReason = startConsumeFlow(player, details, mask,
        "thirst", details.item, percentage)
    if not flow then return false, flowReason end
    trace("event=dispatch kind=thirst item=" .. itemType(details.item)
        .. " uses=" .. tostring(percentage))
    return true
end

local function queueDirectPill(item, playerNum)
    local player = type(getSpecificPlayer) == "function" and getSpecificPlayer(playerNum) or nil
    local details, reason = canUseDirectSource(player, item)
    if not details then return false, reason end
    local mask = ISInventoryPaneContextMenu.getEatingMask(player, false)
    local flow, flowReason = startConsumeFlow(player, details, mask,
        "pill", details.item, 1)
    if not flow then return false, flowReason end
    trace("event=dispatch kind=pill item=" .. itemType(details.item))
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
    installActionClass(ISDrinkFromBottle, "thirst")
    installActionClass(ISTakePillAction, "pill")
    installQueueFlowBridge()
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

    local originalThirst = menu.onDrinkForThirst
    if type(originalThirst) == "function" then
        menu.onDrinkForThirst = function(item, player, percentage, openingRecipe, ...)
            local ok, reason = queueDirectThirst(item, player, percentage, openingRecipe)
            if ok then return end
            trace("event=dispatch result=vanilla kind=thirst reason=" .. tostring(reason))
            return originalThirst(item, player, percentage, openingRecipe, ...)
        end
    end

    local originalTakePill = menu.takePill
    if type(originalTakePill) == "function" then
        menu.takePill = function(item, playerNum, ...)
            local ok, reason = queueDirectPill(item, playerNum)
            if ok then return end
            trace("event=dispatch result=vanilla kind=pill reason=" .. tostring(reason))
            return originalTakePill(item, playerNum, ...)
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
