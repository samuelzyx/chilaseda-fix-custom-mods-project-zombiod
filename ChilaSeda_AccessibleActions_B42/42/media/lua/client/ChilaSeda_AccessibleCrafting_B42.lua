require "ISUI/ISInventoryPaneContextMenu"
require "ISUI/ISCraftingUI"
require "ChilaSeda_FoodMenuOrder_B42"
require "TimedActions/ISConsolidateDrainable"
require "Entity/TimedActions/ISHandcraftAction"
require "TimedActions/ISInventoryTransferUtil"
require "Entity/ISEntityUI"
require "ActionManager"

ChilaSedaAccessibleConsolidation = ChilaSedaAccessibleConsolidation or {}
local M = ChilaSedaAccessibleConsolidation
local RIP_TRACE_ENABLED = true
local MAX_RIP_TRACE_LINES = 24
local ripTraceLines = 0
local function ripTrace(message)
    if not RIP_TRACE_ENABLED or ripTraceLines >= MAX_RIP_TRACE_LINES then return end
    ripTraceLines = ripTraceLines + 1
    print("[ChilaSeda_AccessibleCrafting] rip-clothing " .. message)
end

-- CraftRecipeManager scans the containers returned by this vanilla helper.
-- Add the carried inventory and each nested bag recursively so recipes can
-- consume reachable ingredients even when their bag is not open in a pane.
local vanillaGetContainers = ISInventoryPaneContextMenu.getContainers
if vanillaGetContainers then
	local vanillaPaneTraceEnabled = true
	local vanillaPaneTraceStates = {}
	local function traceVanillaPaneState(state)
		if not vanillaPaneTraceEnabled or vanillaPaneTraceStates[state] then return end
		vanillaPaneTraceStates[state] = true
		print("[ChilaSeda_AccessibleCrafting] vanilla-containers state=" .. state)
	end
	local function getReadyVanillaContainers(character)
		if not character then return nil, "no-character" end
		local ok, panesReady = pcall(function()
			local playerNum = character:getPlayerNum()
			local inventoryUI = getPlayerInventory(playerNum)
			local lootUI = getPlayerLoot(playerNum)
			local inventoryPage = inventoryUI and inventoryUI.inventoryPane
				and inventoryUI.inventoryPane.inventoryPage
			local lootPage = lootUI and lootUI.inventoryPane
				and lootUI.inventoryPane.inventoryPage
			return inventoryPage and type(inventoryPage.backpacks) == "table"
				and lootPage and type(lootPage.backpacks) == "table"
		end)
		if not ok or not panesReady then
			return nil, "waiting-for-inventory-and-loot-panes"
		end

		local containersOk, containers = pcall(vanillaGetContainers, character)
		if not containersOk or not containers then return nil, "lookup-failed" end
		return containers, "ready"
	end

    ISInventoryPaneContextMenu.getContainers = function(character, selectedItem)
        local result, visited = ArrayList.new(), {}
        local function addTree(container)
            if not container or visited[container] then return end
            visited[container] = true
            result:add(container)

            local items = container:getItems()
            if not items then return end
            for i = 0, items:size() - 1 do
                local item = items:get(i)
                if item and instanceof(item, "InventoryContainer") then
                    addTree(item:getInventory())
                end
            end
        end

        if character then addTree(character:getInventory()) end
        if selectedItem and selectedItem.getContainer then
            addTree(selectedItem:getContainer())
        end

        -- Vanilla builds the inventory context menu before it passes the
        -- selected item to recipe hooks. Expose those selected source
        -- containers during that call so corpse/container recipes can be
        -- discovered without moving the item into the main inventory first.
        local contextItems = ChilaSedaAccessibleActions
            and ChilaSedaAccessibleActions.contextRecipeItems
        for _, entry in ipairs(type(contextItems) == "table" and contextItems or {}) do
            if instanceof(entry, "InventoryItem") then
                addTree(entry:getContainer())
            elseif type(entry) == "table" and type(entry.items) == "table" then
                for index = 2, #entry.items do
                    local item = entry.items[index]
                    if item and instanceof(item, "InventoryItem") then
                        addTree(item:getContainer())
                    end
                end
            end
        end

        if character then
			local vanillaContainers, state = getReadyVanillaContainers(character)
			traceVanillaPaneState(state)
			if vanillaContainers then
				for i = 0, vanillaContainers:size() - 1 do
					addTree(vanillaContainers:get(i))
				end
            end
        end
        return result
    end
end

local vanillaCreateInventoryContextMenu = ISInventoryPaneContextMenu.createMenu
local watchDismantleFallbackLogged = {}
local watchDismantleRestoredLogged = {}

local function selectedSingleWatch(items)
    local selected, seen = nil, {}
    local function add(item)
        if not item or not instanceof(item, "InventoryItem") then return end
        local id = item:getID()
        if seen[id] then return end
        seen[id] = true
        if selected then
            selected = false
        elseif selected == nil then
            selected = item
        end
    end

    for _, entry in ipairs(type(items) == "table" and items or {}) do
        if instanceof(entry, "InventoryItem") then
            add(entry)
        elseif type(entry) == "table" and type(entry.items) == "table" then
            for _, item in ipairs(entry.items) do add(item) end
        end
    end
    if not selected then return nil end

    local ok, fullType = pcall(function() return selected:getFullType() end)
    if not ok or type(fullType) ~= "string"
        or not string.find(string.lower(fullType), "wristwatch_", 1, true) then
        return nil
    end
    return selected, fullType
end

local function contextHasDismantleRecipe(context, item, visited)
    if not context or visited[context] then return false end
    visited[context] = true
    for _, option in ipairs(context.options or {}) do
        if option and option.onSelect == ISInventoryPaneContextMenu.OnNewCraft
            and option.target and type(option.target.getID) == "function"
            and option.target:getID() == item:getID()
            and option.param1 and type(option.param1.getTranslationName) == "function"
            and option.param1:getTranslationName() == "DismantleElectronics" then
            return true
        end
        if option and option.subOption and context.getSubMenu then
            local ok, subMenu = pcall(context.getSubMenu, context, option.subOption)
            if ok and contextHasDismantleRecipe(subMenu, item, visited) then return true end
        end
    end
    return false
end

local function moveRecipeOptionAfterEquip(context, label)
    local options = context and context.options
    if type(options) ~= "table" then return end
    local equipLabels = {
        [getText("ContextMenu_Equip_Primary")] = true,
        [getText("ContextMenu_Equip_Secondary")] = true,
        [getText("ContextMenu_Equip_Two_Hands")] = true,
    }
    local optionIndex, lastEquipIndex
    for index, option in ipairs(options) do
        if option and option.name == label then optionIndex = index end
        if option and equipLabels[option.name] then lastEquipIndex = index end
    end
    if not optionIndex then return end
    local option = table.remove(options, optionIndex)
    if lastEquipIndex and optionIndex <= lastEquipIndex then
        lastEquipIndex = lastEquipIndex - 1
    end
    table.insert(options, (lastEquipIndex or 0) + 1, option)
    for index, entry in ipairs(options) do entry.id = index end
    pcall(function()
        if context.calcHeight then context:calcHeight() end
        if context.calcWidth and context.setWidth then context:setWidth(context:calcWidth()) end
    end)
end

local function addMissingSecondaryWatchDismantle(player, isInPlayerInventory, context, items)
    if not context or not isInPlayerInventory then return end
    local playerObj = getSpecificPlayer(player)
    local item, fullType = selectedSingleWatch(items)
    local itemContainer = item and item:getContainer()
    local inventory = playerObj and playerObj:getInventory()
    if not item or not inventory or not itemContainer or itemContainer == inventory then
        return
    end

    local containers = ISInventoryPaneContextMenu.getContainers(playerObj, item)
    local ok, recipes = pcall(CraftRecipeManager.getUniqueRecipeItems,
        item, playerObj, containers)
    if not ok or not recipes then return end

    local dismantleRecipe
    for index = 0, recipes:size() - 1 do
        local recipe = recipes:get(index)
        if recipe and recipe:getTranslationName() == "DismantleElectronics" then
            dismantleRecipe = recipe
            break
        end
    end
    if not dismantleRecipe then
        if not watchDismantleFallbackLogged[fullType] then
            watchDismantleFallbackLogged[fullType] = true
            print("[ChilaSeda AccessibleActions][WatchDismantle] No available DismantleElectronics recipe for "
                .. fullType .. " in a carried secondary bag.")
        end
        return
    end

    local label = getText(dismantleRecipe:getTranslationName())
    if contextHasDismantleRecipe(context, item, {}) then return end

    local fallbackRecipes = ArrayList.new()
    fallbackRecipes:add(dismantleRecipe)
    local okAdd, err = pcall(ISInventoryPaneContextMenu.addNewCraftingDynamicalContextMenu,
        item, context, fallbackRecipes, player, containers)
    if okAdd then
        moveRecipeOptionAfterEquip(context, label)
        if not watchDismantleRestoredLogged[fullType] then
            watchDismantleRestoredLogged[fullType] = true
            print("[ChilaSeda AccessibleActions][WatchDismantle] Restored missing recipe option for "
                .. fullType .. " from a carried secondary bag.")
        end
    elseif not watchDismantleFallbackLogged[fullType] then
        watchDismantleFallbackLogged[fullType] = true
        print("[ChilaSeda AccessibleActions][WatchDismantle] Could not restore recipe option for "
            .. fullType .. ": " .. tostring(err))
    end
end

if vanillaCreateInventoryContextMenu then
    ISInventoryPaneContextMenu.createMenu = function(player, isInPlayerInventory, items, ...)
        local shared = ChilaSedaAccessibleActions
        local previousItems = shared and shared.contextRecipeItems
        if shared then shared.contextRecipeItems = items end

        local results = { pcall(vanillaCreateInventoryContextMenu,
            player, isInPlayerInventory, items, ...) }
        if results[1] then
            pcall(addMissingSecondaryWatchDismantle,
                player, isInPlayerInventory, results[2], items)
        end
        if shared then shared.contextRecipeItems = previousItems end
        if not results[1] then error(results[2], 0) end
        local unpackValues = table.unpack or unpack
        return unpackValues(results, 2)
    end
end

local function contextRecipeLogic(playerObj, recipe, selectedItem)
    local logic = HandcraftLogic.new(playerObj, nil, nil)
    logic:setIsoObject(logic:findCraftSurface(playerObj, 2))
    logic:setContainers(ISInventoryPaneContextMenu.getContainers(playerObj, selectedItem))
    logic:setRecipeFromContextClick(recipe, selectedItem)
    return logic
end

local function possibleContextRecipeCrafts(playerObj, recipe, selectedItem)
    local logic = contextRecipeLogic(playerObj, recipe, selectedItem)
    if not logic:canPerformCurrentRecipe() then return 0 end
    return math.max(0, math.floor(tonumber(logic:getPossibleCraftCount(true)) or 0))
end

local function textureForFullType(fullType)
    if type(fullType) ~= "string" or type(getScriptManager) ~= "function" then return nil end
    local okManager, manager = pcall(getScriptManager)
    if not okManager or not manager then return nil end
    local okItem, scriptItem = pcall(manager.FindItem, manager, fullType)
    if not okItem or not scriptItem then return nil end
    local okTexture, texture = pcall(scriptItem.getNormalTexture, scriptItem)
    return okTexture and texture or nil
end

local producingRecipeAction

local function safeMethod(object, methodName)
    if not object then return nil end
    local ok, method = pcall(function() return object[methodName] end)
    if ok and type(method) == "function" then return method end
    return nil
end

local function safeCall(object, methodName, ...)
    local method = safeMethod(object, methodName)
    if not method then return false, nil end
    return pcall(method, object, ...)
end

local function accessibleThreadItem(item)
    if not item then return false end
    local getFullType = safeMethod(item, "getFullType")
    if not getFullType then return false end
    local ok, fullType = pcall(getFullType, item)
    if not ok or type(fullType) ~= "string" then return false end
    if fullType == "Base.AnimalSinew" or fullType == "Base.Twine"
        or fullType == "Base.Rope" or fullType == "Base.SheetRope" then
        return true
    end

    local getTags = safeMethod(item, "getTags")
    if not getTags then return fullType == "Base.Twine" end
    local tagsOk, tags = pcall(getTags, item)
    if not tagsOk or not tags then return fullType == "Base.Twine" end

    local function hasTag(tag)
        if not tag then return false end
        local contains = safeMethod(tags, "contains")
        if not contains then return false end
        local success, matched = pcall(contains, tags, tag)
        return success and matched
    end

    return hasTag(ItemTag.THREAD)
        or hasTag(ItemTag.FISHING_LINE)
        or fullType == "Base.Twine" or fullType == "Base.Rope"
        or fullType == "Base.SheetRope"
end

-- The item/tag wrappers can still throw from Java-backed collections that
-- exist but fail during invocation. Keep context-menu hooks fail-closed so a
-- broken classification only hides this extra recipe option, never the menu.
local function isAccessibleThreadItem(item)
    local ok, accessible = pcall(accessibleThreadItem, item)
    return ok and accessible == true
end

local function threadRecipeAllowed(item, recipe)
    if not item or not recipe then return false end
    if item:getFullType() ~= "Base.AnimalSinew" then return true end
    local ok, name = safeCall(recipe, "getName")
    return ok and name == "MakeSinewThread"
end

local function isThreadOutput(fullType)
    return fullType == "Base.Twine" or fullType == "Base.Rope"
        or fullType == "Base.SheetRope" or fullType == "Base.Thread"
        or fullType == "Base.Thread_Sinew"
end

local function threadOutputFullType(recipe)
    if not recipe then return nil end
    local okOutputs, outputs = safeCall(recipe, "getOutputs")
    if okOutputs and outputs then
        local okSize, size = safeCall(outputs, "size")
        if okSize and type(size) == "number" then
            for index = 0, size - 1 do
                local okOutput, output = safeCall(outputs, "get", index)
                if okOutput and output then
                    local okScript, outputScript = safeCall(output, "getCreateToItemScript")
                    if okScript and outputScript then
                        local okItems, items = safeCall(outputScript, "getPossibleResultItems")
                        if okItems and items then
                            local okCount, count = safeCall(items, "size")
                            if okCount and type(count) == "number" then
                                for itemIndex = 0, count - 1 do
                                    local okItem, scriptItem = safeCall(items, "get", itemIndex)
                                    if okItem and scriptItem then
                                        local okName, fullType = safeCall(scriptItem, "getFullName")
                                        if okName and type(fullType) == "string"
                                            and isThreadOutput(fullType) then
                                            return fullType
                                        end
                                    end
                                end
                            end
                        end
                    end
                end
            end
        end
    end

    -- Compatibility fallback for older Recipe objects; Build 42 CraftRecipe
    -- instances expose outputs through getOutputs() instead.
    local okResult, result = safeCall(recipe, "getResult")
    if okResult and result then
        local okType, fullType = safeCall(result, "getFullType")
        if okType and type(fullType) == "string" and isThreadOutput(fullType) then
            return fullType
        end
    end
    return nil
end

local function producesThreadItem(recipe)
    return threadOutputFullType(recipe) ~= nil
end

local notifyHandcraftDestinations

local function routeHandcraftOutput(player, item)
	local router = rawget(_G, "ChilaSedaRouteCraftingOutput")
	if type(router) == "function" then
		local ok, destination = pcall(router, player, item)
		if ok and (destination == "selected" or destination == "main"
				or destination == "floor" or destination == "failed") then
			return destination
		end
		print("[ChilaSeda_AccessibleCrafting] output destination route failed: " .. tostring(destination))
		return "failed"
	end
	-- The output is already in the root inventory. If the shared destination
	-- hook is unavailable, keeping it there is safer than dropping it blindly.
	local inventory = player and player:getInventory()
	return inventory and inventory:contains(item) and "main" or "failed"
end
local function finishRecipeBatch(batch)
    if not batch or batch.finished then return end
    batch.finished = true
    local grouped, order = {}, {}
    for _, item in ipairs(batch.outputs) do
        if item then
            local key = item:getFullType()
            if not grouped[key] then grouped[key] = {}; order[#order + 1] = key end
            grouped[key][#grouped[key] + 1] = item
        end
    end
    local remaining = {}
    for _, key in ipairs(order) do
        local group = grouped[key]
        local selected = group[1]
        local targets = {}
        for index = 2, #group do targets[#targets + 1] = group[index] end
        if instanceof(selected, "DrainableComboItem") and selected:canConsolidate()
            and #targets > 0 then
            ISInventoryPaneContextMenu.onConsolidateAll(selected, targets, batch.player)
            for _, item in ipairs(group) do remaining[#remaining + 1] = item end
        else
            for _, item in ipairs(group) do remaining[#remaining + 1] = item end
        end
    end
    local counts = { selected = 0, main = 0, floor = 0, failed = 0 }
    for _, item in ipairs(remaining) do
        local source = item and item:getContainer()
        local player = batch.player
        local inventory = player and player:getInventory()
        if item and source and inventory and inventory:contains(item) then
			local destination = routeHandcraftOutput(player, item)
			if batch.isRipClothing then
				ripTrace("event=output item=" .. tostring(item:getFullType())
					.. " destination=" .. tostring(destination))
			end
			counts[destination] = counts[destination] + 1
        end
    end
    notifyHandcraftDestinations(batch.player, counts)
end

local originalAddOrDrop = Actions and Actions.addOrDropItem
notifyHandcraftDestinations = function(character, counts)
    if not HaloTextHelper or not HaloTextHelper.addText then return end
    local destinations = {}
    if counts.selected > 0 then destinations[#destinations + 1] = counts.selected .. " mochila seleccionada" end
    if counts.main > 0 then destinations[#destinations + 1] = counts.main .. " inventario principal" end
    if counts.floor > 0 then destinations[#destinations + 1] = counts.floor .. " piso" end
    if counts.failed > 0 then destinations[#destinations + 1] = counts.failed .. " sin destino" end
    local message = #destinations > 0 and ("Fabricacion: " .. table.concat(destinations, ", ")) or nil
    if message then pcall(HaloTextHelper.addText, character, message, " ", 255, 220, 120) end
end

if type(originalAddOrDrop) == "function" then
    Actions.addOrDropItem = function(character, item)
        if producingRecipeAction and producingRecipeAction.chilaSedaRecipeBatch
            and character == producingRecipeAction.chilaSedaRecipeBatch.player and item then
            local batch = producingRecipeAction.chilaSedaRecipeBatch
            local inventory = character:getInventory()
            if not inventory:contains(item) then inventory:AddItem(item) end
            batch.outputs[#batch.outputs + 1] = item
            return
        end
        return originalAddOrDrop(character, item)
    end
end

local originalPerformRecipe = ISHandcraftAction.performRecipe
ISHandcraftAction.performRecipe = function(self, ...)
    -- A rip action may be preserved and re-queued after queue.resetQueue().
    -- Once vanilla has committed its recipe, never consume the same garment a
    -- second time if that same action object is presented again.
    if self.chilaSedaRipRecipeCommitted then
        ripTrace("event=perform result=skipped reason=already-committed")
        return
    end
    local batch = self.chilaSedaRecipeBatch
    local ownsBatch = false
    if not batch then
        batch = { player = self.character, outputs = {},
            isRipClothing = self.chilaSedaRipClothing == true }
        self.chilaSedaRecipeBatch = batch
        ownsBatch = true
    end
    if self.chilaSedaRipClothing then batch.isRipClothing = true end
    local previous = producingRecipeAction
    producingRecipeAction = self
    local ok, result = pcall(originalPerformRecipe, self, ...)
    producingRecipeAction = previous
    if not ok then error(result) end
    if self.chilaSedaRipClothing and #batch.outputs > 0 then
        self.chilaSedaRipRecipeCommitted = true
        ripTrace("event=perform result=committed outputs=" .. tostring(#batch.outputs))
    end
    if ownsBatch then
        finishRecipeBatch(batch)
        self.chilaSedaRecipeBatch = nil
    end
    return result
end

-- Keep every local bulk recipe entry point on the same lifecycle as the
-- vanilla crafting panel: transfer remote inputs first, create actions
-- without queueing them, attach HandcraftLogic callbacks, then enqueue them.
-- HandcraftStartMultiple alone only constructs actions; it does not start or
-- stop the recipe session for callers outside the vanilla widget.
function M.queueHandcraftBatch(player, logic, quantity, batch)
    if not player or not logic or type(quantity) ~= "number" or quantity < 1 then
        return false, "invalid batch arguments"
    end
    quantity = math.floor(quantity)
    if quantity < 1 then return false, "empty batch" end

    local recipe = logic:getRecipe()
    local recipeData = logic:getRecipeData()
    local inputs = recipeData:getAllInputItems()
    local putBackInputs = recipeData:getAllPutBackInputItems()
    if logic:isUsingRecipeAtHandBenefit() then
        local atHandItem = logic:getUsingRecipeAtHandItem()
        if atHandItem then
            inputs:add(atHandItem)
            putBackInputs:add(atHandItem)
        end
    end

    local returnToContainer = {}
    if not recipe:isCanBeDoneFromFloor() then
        for index = 0, inputs:size() - 1 do
            local item = inputs:get(index)
            if item:getContainer() ~= player:getInventory() then
                ISInventoryPaneContextMenu.transferIfNeeded(player, item)
                if putBackInputs:contains(item) then
                    returnToContainer[#returnToContainer + 1] = item
                end
            end
        end
    end
    logic:updateManualInputAllowedItemTypes()

    local ok, actions = pcall(ISEntityUI.HandcraftStartMultiple,
        player, logic, false, quantity, false)
    if not ok or type(actions) ~= "table" or #actions ~= quantity then
        ISCraftingUI.ReturnItemsToOriginalContainer(player, returnToContainer)
        local reason = ok and "HandcraftStartMultiple returned an incomplete batch"
            or tostring(actions)
        print("[ChilaSeda_AccessibleCrafting] bulk recipe not queued: " .. reason)
        if HaloTextHelper and HaloTextHelper.addText then
            pcall(HaloTextHelper.addText, player, "Fabricacion masiva no iniciada",
                " ", 255, 180, 120)
        end
        return false, reason
    end

    for index = 1, quantity do
        local action = actions[index]
        if not action then
            ISCraftingUI.ReturnItemsToOriginalContainer(player, returnToContainer)
            local reason = "HandcraftStartMultiple returned a nil action"
            print("[ChilaSeda_AccessibleCrafting] bulk recipe not queued: " .. reason)
            if HaloTextHelper and HaloTextHelper.addText then
                pcall(HaloTextHelper.addText, player, "Fabricacion masiva no iniciada",
                    " ", 255, 180, 120)
            end
            return false, reason
        end
    end

    for index, action in ipairs(actions) do
        local isLastAction = index == #actions
        if batch then
            action.chilaSedaRecipeBatch = batch
            action.label = batch.label or action.label
        end
        action.chilaSedaAccessibleBatch = true
        action:setOnStart(function(target, runningAction)
            target:startCraftAction(runningAction)
        end, logic)
        action:setOnComplete(function(target)
            target:stopCraftAction()
            if batch and isLastAction then finishRecipeBatch(batch) end
        end, logic)
        action:setOnCancel(function(target)
            target:stopCraftAction(true)
        end, logic)
        ISTimedActionQueue.add(action)
    end

    ISCraftingUI.ReturnItemsToOriginalContainer(player, returnToContainer)
    return true, actions
end

local function threadBatchLabel(recipe)
    local fullType = threadOutputFullType(recipe)
    if not fullType then return "Fabricando" end
    if fullType == "Base.Twine" then return "Trenzando cordeles" end
    if fullType == "Base.Rope" or fullType == "Base.SheetRope" then return "Uniendo cuerdas" end
    if fullType == "Base.Thread" or fullType == "Base.Thread_Sinew" then return "Haciendo hilo" end
    return "Fabricando"
end

local function queueThreadRecipe(option, player, selected, recipe)
    local playerObj = getSpecificPlayer(player)
    if not playerObj or not selected or not selected:getContainer()
        or (not isAccessibleThreadItem(selected) and not producesThreadItem(recipe))
        or not threadRecipeAllowed(selected, recipe) then return end
    local quantity = possibleContextRecipeCrafts(playerObj, recipe, selected)
    if quantity < 1 then return end
    local batch = { player = playerObj, outputs = {}, label = threadBatchLabel(recipe) }
    local logic = contextRecipeLogic(playerObj, recipe, selected)
    M.queueHandcraftBatch(playerObj, logic, quantity, batch)
end

local vanillaRecipeContext = ISInventoryPaneContextMenu.addNewCraftingDynamicalContextMenu
if vanillaRecipeContext then
    ISInventoryPaneContextMenu.addNewCraftingDynamicalContextMenu = function(
        selectedItem, context, recipeList, player, containerList, ...)
        local result = vanillaRecipeContext(selectedItem, context, recipeList, player, containerList, ...)
        if not selectedItem or not selectedItem:getContainer() then return result end
        local playerObj = getSpecificPlayer(player)
        if not playerObj then return result end
        local recipes = {}
        local count = 0
        if recipeList then
            local ok, size = pcall(function() return recipeList:size() end)
            count = ok and size or #recipeList
        end
        for index = 0, count - 1 do
            local recipe = recipeList.get and recipeList:get(index) or recipeList[index + 1]
            if threadRecipeAllowed(selectedItem, recipe) then
                local outputType = threadOutputFullType(recipe)
                if outputType then
                    local available = possibleContextRecipeCrafts(playerObj, recipe, selectedItem)
                    if available > 0 then
                        recipes[#recipes + 1] = {
                            recipe = recipe,
                            count = available,
                            outputType = outputType,
                        }
                    end
                end
            end
        end
        if #recipes == 0 then return result end
        local function addRecipeOption(targetContext, entry)
            local outputType = entry.outputType
            local outputName = getItemNameFromFullType(outputType)
            local label = "Encolar " .. outputName .. " (" .. entry.count .. ")"
            local option = targetContext:addOption(label, player, queueThreadRecipe, selectedItem, entry.recipe)
            option.iconTexture = textureForFullType(outputType)
            ChilaSedaFoodMenuOrder.move(targetContext, option)
        end
        if #recipes == 1 then
            addRecipeOption(context, recipes[1])
        else
            local option = context:addOption("Encolar fabricaciones posibles", nil, nil)
            option.iconTexture = textureForFullType("Base.Thread")
            local submenu = context:getNew(context)
            context:addSubMenu(option, submenu)
            for _, entry in ipairs(recipes) do addRecipeOption(submenu, entry) end
            ChilaSedaFoodMenuOrder.move(context, option)
        end
        return result
    end
end

local function containersFor(character, chosen)
    local result, visited = {}, {}
    local function addTree(container)
        if not container or visited[container] then return end
        visited[container] = true
        result[#result + 1] = container
        local items = container:getItems()
        if not items then return end
        for i = 0, items:size() - 1 do
            local item = items:get(i)
            if item and instanceof(item, "InventoryContainer") then
                addTree(item:getInventory())
            end
        end
    end

    addTree(character and character:getInventory())
    addTree(chosen and chosen:getContainer())

    local paneMenu = rawget(_G, "ISInventoryPaneContextMenu")
    if paneMenu and paneMenu.getContainers then
        local ok, nearby = pcall(paneMenu.getContainers, character)
        if ok and nearby then
            for i = 0, nearby:size() - 1 do addTree(nearby:get(i)) end
        end
    end
    return result
end

local function containsAccessible(character, item)
    if not item then return false end
    local container = item:getContainer()
    if not container then return false end
    for _, accessible in ipairs(containersFor(character, item)) do
        if accessible == container then
            return container:contains(item)
        end
    end
    return false
end

local function collectTargets(character, selected)
    local targets = {}
    local seen = {}
    for _, container in ipairs(containersFor(character, selected)) do
        local items = container:getItems()
        if items then
            for i = 0, items:size() - 1 do
                local item = items:get(i)
                if item and item ~= selected and not seen[item:getID()]
                    and item:getType() == selected:getType()
                    and instanceof(item, "DrainableComboItem")
                    and item:getCurrentUsesFloat() < 1 then
                    seen[item:getID()] = true
                    targets[#targets + 1] = item
                end
            end
        end
    end
    return targets
end

-- Put the accessible consolidation entries at the exact vanilla menu insertion
-- point (after Equip). The later inventory-menu event does not reliably retain
-- the same selected drainable for grouped and vehicle-container rows.
local vanillaCheckConsolidate = ISInventoryPaneContextMenu.checkConsolidate
ISInventoryPaneContextMenu.checkConsolidate = function(drainable, playerObj, context, previousPourInto)
    vanillaCheckConsolidate(drainable, playerObj, context, previousPourInto)
    if not drainable or not instanceof(drainable, "DrainableComboItem")
        or drainable:getCurrentUsesFloat() <= 0 then
        return
    end

    local targets = collectTargets(playerObj, drainable)
    if #targets == 0 then return end

    local label = getText("ContextMenu_Pour_into")
    if drainable:getConsolidateOption() then
        label = getText(drainable:getConsolidateOption())
    end
    context:removeOptionByName(label)

    local option = context:addOption(label, nil, nil)
    option.iconTexture = drainable:getTexture()
    local submenu = context:getNew(context)
    context:addSubMenu(option, submenu)

    if #targets > 1 then
        local mergeAll = submenu:addOption(getText("ContextMenu_MergeAll"), drainable,
            ISInventoryPaneContextMenu.onConsolidateAll, targets, playerObj)
        mergeAll.iconTexture = drainable:getTexture()
    end
    for _, target in ipairs(targets) do
        local percent = math.floor(target:getCurrentUsesFloat() * 100)
        local option = submenu:addOption(target:getName() .. " (" .. percent
            .. getText("ContextMenu_FullPercent") .. ")", drainable,
            ISInventoryPaneContextMenu.onConsolidate, target, playerObj)
        option.iconTexture = target:getTexture()
    end
end

-- Vanilla's action only validates items in the main inventory. Keep the same action
-- and animation while accepting items in carried bags and currently open containers.
function ISConsolidateDrainable:isValid()
    if not containsAccessible(self.character, self.intoItem)
        or not containsAccessible(self.character, self.drainable) then
        return false
    end
    if self.otherItems then
        for _, item in ipairs(self.otherItems) do
            if item and containsAccessible(self.character, item) then return true end
        end
        return false
    end
    return true
end

local vanillaStart = ISConsolidateDrainable.start
function ISConsolidateDrainable:start()
    if isClient() and self.intoItem and self.drainable then
        local inventory = self.character:getInventory()
        self.intoItem = inventory:getItemById(self.intoItem:getID()) or self.intoItem
        self.drainable = inventory:getItemById(self.drainable:getID()) or self.drainable
    end
    return vanillaStart(self)
end

function ISConsolidateDrainable:nextItem()
    if not self.otherItems then return nil end
    while #self.otherItems > 0 do
        local item = table.remove(self.otherItems, 1)
        if item and item:getCurrentUsesFloat() > 0 and containsAccessible(self.character, item) then
            return item
        end
    end
    return nil
end
