-- Repositions Dismantle All at Once options without editing its Workshop files.
require "ISUI/ISCraftingUI"
require "ActionManager"
require "Entity/ISEntityUI"
require "Entity/TimedActions/ISHandcraftAction"
require "TimedActions/ISInventoryTransferUtil"
require "ChilaSeda_AccessibleActions_OptionalMods"

-- This compatibility layer only applies to the optional Dismantle All at Once mod.
if not ChilaSedaAccessibleActions
		or not ChilaSedaAccessibleActions.isModActive("DismantleAllAtOnce") then
	return
end
require "ChilaSeda_DismantleAllBatchCount"

local GENERIC_OPTION = "ContextMenu_DismantleAllAtOnce"

-- Dismantle All at Once queues every recipe input into the main inventory,
-- then vanilla places generated products there. Preserve the original
-- container of the selected stack and return those outputs after the final
-- queued craft action completes. The Workshop source already queues reusable
-- recipe inputs back to their source; this wrapper also honors that behavior
-- for characters with the Disorganized trait.
local activeDismantleContext
local producingAction

local function returnProducedItems(context)
    if not context or context.outputsReturned then return end
    context.outputsReturned = true
    for _, item in ipairs(context.outputs) do
        local destination = context.outputContainer
        local source = item and item:getContainer()
        if item and source and destination and source ~= destination then
            local action = ISInventoryTransferUtil.newInventoryTransferAction(
                context.player, item, source, destination, nil)
            if action and action.setAllowMissingItems then
                action:setAllowMissingItems(true)
            end
            if action then ISTimedActionQueue.add(action) end
        end
    end
end

local originalAddOrDropItem = Actions and Actions.addOrDropItem
if type(originalAddOrDropItem) == "function" then
    Actions.addOrDropItem = function(character, item)
        local context = producingAction and producingAction.chilaSedaDismantleContext
        if context and character == context.player and item then
            context.outputs[#context.outputs + 1] = item
        end
        return originalAddOrDropItem(character, item)
    end
end

local originalPerformRecipe = ISHandcraftAction.performRecipe
ISHandcraftAction.performRecipe = function(self, ...)
    if not self.chilaSedaDismantleContext then
        return originalPerformRecipe(self, ...)
    end
    local previousAction = producingAction
    producingAction = self
    local ok, result = pcall(originalPerformRecipe, self, ...)
    producingAction = previousAction
    if not ok then error(result) end
    return result
end

local originalHandcraftStartMultiple = ISEntityUI.HandcraftStartMultiple
ISEntityUI.HandcraftStartMultiple = function(player, logic, force, quantity, addToQueue)
    local actions = originalHandcraftStartMultiple(player, logic, force, quantity, addToQueue)
    local context = activeDismantleContext
    if context and context.player == player then
        context.handcraftStartCalled = true
        if type(actions) ~= "table" or #actions ~= quantity then
            context.creationFailure = "HandcraftStartMultiple did not create the requested action count"
            print("[ChilaSeda_AccessibleActions][DAAO] " .. context.creationFailure
                .. "; requested=" .. tostring(quantity)
                .. "; created=" .. tostring(type(actions) == "table" and #actions or 0))
            return nil
        end
        for _, action in ipairs(actions) do
            action.chilaSedaDismantleContext = context
        end
    end
    return actions
end

local originalSetOnComplete = ISHandcraftAction.setOnComplete
ISHandcraftAction.setOnComplete = function(self, callback, target)
    local context = self.chilaSedaDismantleContext
    if not context or not callback or self.chilaSedaReturnCallbackWrapped then
        return originalSetOnComplete(self, callback, target)
    end
    self.chilaSedaReturnCallbackWrapped = true
    return originalSetOnComplete(self, function(callbackTarget)
        if self.chilaSedaFinishingCraft then
            callback(callbackTarget)
            returnProducedItems(context)
        elseif context.chilaSedaResumeJob
                and context.chilaSedaResumeJob.cancelled then
            callback(callbackTarget)
        end
    end, target)
end

-- The Workshop batch callback also runs when an action is canceled. Keep its
-- normal cleanup, but only return outputs after an actual craft completion.
local originalHandcraftPerform = ISHandcraftAction.perform
ISHandcraftAction.perform = function(self, ...)
    self.chilaSedaFinishingCraft = true
    local shared = ChilaSedaAccessibleActions
    local previousContext = shared and shared.dismantleQueueContext
    if shared and self.chilaSedaDismantleContext then
        shared.dismantleQueueContext = self.chilaSedaDismantleContext
    end
    local results = { pcall(originalHandcraftPerform, self, ...) }
    self.chilaSedaFinishingCraft = nil
    if shared then shared.dismantleQueueContext = previousContext end
    if not results[1] then error(results[2]) end
    return unpack(results, 2)
end

local originalHandcraftComplete = ISHandcraftAction.complete
ISHandcraftAction.complete = function(self, ...)
    self.chilaSedaFinishingCraft = true
    local shared = ChilaSedaAccessibleActions
    local previousContext = shared and shared.dismantleQueueContext
    if shared and self.chilaSedaDismantleContext then
        shared.dismantleQueueContext = self.chilaSedaDismantleContext
    end
    local results = { pcall(originalHandcraftComplete, self, ...) }
    self.chilaSedaFinishingCraft = nil
    if shared then shared.dismantleQueueContext = previousContext end
    if not results[1] then error(results[2]) end
    return unpack(results, 2)
end

local originalReturnItemToContainer = ISCraftingUI.ReturnItemToContainer
ISCraftingUI.ReturnItemToContainer = function(player, item, container)
    local context = activeDismantleContext
    if not context or context.player ~= player or not item or not container then
        return originalReturnItemToContainer(player, item, container)
    end
    local inventory = player:getInventory()
    if container == inventory then return end
    local action = ISInventoryTransferUtil.newInventoryTransferAction(
        player, item, inventory, container, nil)
    if action and action.setAllowMissingItems then
        action:setAllowMissingItems(true)
    end
    if action then ISTimedActionQueue.add(action) end
end

local function invokeDismantleAll(option, target, groupItems, recipe, ...)
    local previousContext = activeDismantleContext
    local shared = ChilaSedaAccessibleActions
    local previousRecipeItems = shared and shared.contextRecipeItems
    local previousQueueContext = shared and shared.dismantleQueueContext
    local firstItem = type(groupItems) == "table" and groupItems[1] or nil
    local dismantleContext = {
        player = target,
        outputContainer = firstItem and firstItem:getContainer() or nil,
        outputs = {},
        outputsReturned = false,
    }
    activeDismantleContext = dismantleContext
    if shared then
        shared.contextRecipeItems = groupItems
        shared.dismantleQueueContext = dismantleContext
    end
    local ok, a, b, c, d = pcall(option.chilaSedaOriginalOnSelect,
        target, groupItems, recipe, ...)
    activeDismantleContext = previousContext
    if shared then
        shared.contextRecipeItems = previousRecipeItems
        shared.dismantleQueueContext = previousQueueContext
    end
    if not ok then error(a) end
    if not dismantleContext.handcraftStartCalled or dismantleContext.creationFailure then
        if not dismantleContext.creationFailure then
            dismantleContext.creationFailure = "Dismantle All At Once returned before creating craft actions"
            print("[ChilaSeda_AccessibleActions][DAAO] " .. dismantleContext.creationFailure)
        end
        if HaloTextHelper and HaloTextHelper.addText then
            pcall(HaloTextHelper.addText, target,
                "Fabricacion masiva no iniciada", " ", 255, 180, 120)
        end
    end
    return a, b, c, d
end

local function moveAfterHandEquip(context, option)
    local options = context.options
    if type(options) ~= "table" then return end
    local equipLabels = {
        [getText("ContextMenu_Equip_Primary")] = true,
        [getText("ContextMenu_Equip_Secondary")] = true,
        [getText("ContextMenu_Equip_Two_Hands")] = true,
    }
    local optionIndex, lastEquipIndex
    for index, entry in ipairs(options) do
        if entry == option then optionIndex = index end
        if entry ~= option and equipLabels[entry.name] then lastEquipIndex = index end
    end
    if optionIndex then
        table.remove(options, optionIndex)
        if lastEquipIndex and optionIndex <= lastEquipIndex then lastEquipIndex = lastEquipIndex - 1 end
    end
    lastEquipIndex = lastEquipIndex or math.min(1, #options)
    table.insert(options, (lastEquipIndex > 0 and lastEquipIndex + 1 or 1), option)
    for index, entry in ipairs(options) do entry.id = index end
    pcall(function()
        if context.calcHeight then context:calcHeight() end
        if context.calcWidth and context.setWidth then context:setWidth(context:calcWidth()) end
    end)
end

local function selectedItemIds(entries)
    local ids = {}
    for _, entry in ipairs(entries or {}) do
        local candidates = type(entry) == "table" and entry.items or nil
        if candidates then
            for _, item in ipairs(candidates) do
                if item and type(item.getID) == "function" then ids[item:getID()] = true end
            end
        elseif entry and type(entry.getID) == "function" then
            ids[entry:getID()] = true
        end
    end
    return ids
end

local function isDismantleAllOption(option, selected)
    if option.name == getText(GENERIC_OPTION) and option.subOption then return true end

    local recipeItems = option.param1
    local recipe = option.param2
    if type(recipeItems) ~= "table" or #recipeItems == 0
        or not recipe or type(recipe.getTranslationName) ~= "function" then
        return false
    end

    for _, item in ipairs(recipeItems) do
        if not item or type(item.getID) ~= "function" or not selected[item:getID()] then
            return false
        end
    end

    local recipeName = getText(recipe:getTranslationName())
    option.chilaSedaDismantleRecipeName = recipeName
    local expected = recipeName .. " (" .. (option.chilaSedaDismantleQuantity or #recipeItems) .. ")"
    return option.name == expected
end

local function refreshRequirementIconWidths(menu, depth)
    if not menu or depth > 3 then return end
    pcall(function()
        if menu.calcWidth and menu.setWidth then menu:setWidth(menu:calcWidth()) end
    end)
    if type(menu.options) ~= "table" or type(menu.getSubMenu) ~= "function" then return end
    for _, option in ipairs(menu.options) do
        if option and option.subOption then
            local ok, submenu = pcall(menu.getSubMenu, menu, option.subOption)
            if ok then refreshRequirementIconWidths(submenu, depth + 1) end
        end
    end
end

local function moveDismantleAllAfterHandEquip(_, context, entries)
    if not context or type(context.options) ~= "table" then return end
    local selected = selectedItemIds(entries)
    for index, option in ipairs(context.options) do
        if option.subOption and type(context.getSubMenu) == "function" then
            local submenu = context:getSubMenu(option.subOption)
            for _, child in ipairs(submenu and submenu.options or {}) do
                if child.param1 and child.param2 and child.onSelect then
                    ChilaSedaDismantleAllBatchCount.correctOption(child)
                end
            end
        end
        -- DAAO labels a batch with the number of selected input items. That
        -- overstates recipes whose ingredient count is greater than one
        -- (eight herbs can make only one five-herb poultice). Match vanilla's
        -- HandcraftLogic calculation used by the batch callback instead.
        if option.param1 and option.param2 and option.onSelect then
            ChilaSedaDismantleAllBatchCount.correctOption(option)
        end
        if isDismantleAllOption(option, selected) then
            option.chilaSedaDismantleAll = true
            if option.onSelect and not option.chilaSedaOriginalOnSelect then
                option.chilaSedaOriginalOnSelect = option.onSelect
                option.onSelect = function(target, groupItems, recipe, ...)
                    return invokeDismantleAll(option, target, groupItems, recipe, ...)
                end
            end
            refreshRequirementIconWidths(context, 0)
            return
        end
    end
    refreshRequirementIconWidths(context, 0)
end

local function stopInventoryAnimation(character)
	if not character then return end
	local emitter = type(character.getEmitter) == "function" and character:getEmitter()
	if emitter and type(character.stopAnimation) == "function" then
		character:stopAnimation()
	end
	local soundManager = type(getSoundManager) == "function" and getSoundManager()
	if soundManager and type(soundManager.stopCategoryLoop) == "function"
			and SoundCategory and SoundCategory.Inventory then
		soundManager:stopCategoryLoop(SoundCategory.Inventory)
	end
end

local originalISTimedActionQueueAdd = ISTimedActionQueue.add
ISTimedActionQueue.add = function(action)
	if action and action.complete and not action.soundLoopPatched then
		local originalActionComplete = action.complete
		action.complete = function(self)
			local result = originalActionComplete(self)
			local character = self.character
			if character and type(character.isSitting) == "function" and character:isSitting() then
				if type(self.getEmitter) == "function" and self:getEmitter()
						and type(self.stopSound) == "function" then
					self:stopSound()
				end
				stopInventoryAnimation(character)
			end
			return result
		end
		action.soundLoopPatched = true
	end
	return originalISTimedActionQueueAdd(action)
end

Events.OnFillInventoryObjectContextMenu.Add(moveDismantleAllAfterHandEquip)
