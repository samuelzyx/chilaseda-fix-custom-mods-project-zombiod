local TRACE_ENABLED = true
local MAX_TRACE_LINES = 24
local traceLines = 0

local function trace(message)
    if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
    traceLines = traceLines + 1
    print("[ChilaSeda_ViewpointInventoryBatch] " .. tostring(message))
end

local screen = rawget(_G, "ViewpointInvScreen")
local data = rawget(_G, "ViewpointInvData")
local actions = rawget(_G, "ViewpointInvActions")
local contextMenu = rawget(_G, "ISInventoryPaneContextMenu")

if not screen or type(screen.itemsOf) ~= "function"
        or type(screen.isUp) ~= "function"
        or not data or type(data.shown) ~= "function"
        or not actions or type(actions.menu) ~= "function"
        or not contextMenu or type(contextMenu.createMenu) ~= "function"
        or type(contextMenu.getContainers) ~= "function" then
    trace("install result=fallback reason=missing-viewpoint-or-vanilla-api")
    return
end

local function selectedStackGroups(self, grid)
    if not grid or type(grid.sections) ~= "table"
            or type(grid.lists) ~= "function" or type(grid.narrowed) ~= "function" then
        return nil
    end

    local result, seen = {}, {}
    local narrowed = grid:narrowed()
    for _, section in ipairs(grid.sections) do
        local selected = self.selected and self.selected[section.container]
        if selected and grid:lists(section) and (narrowed or not section.folded) then
            local shown = data.shown(section, grid.query, grid.order, grid.filter)
            for _, stack in ipairs(shown or {}) do
                local group = stack.group
                if selected[stack.key] or (group and selected[group.key]) then
                    local chosen = group and selected[group.key] and group or stack
                    if not seen[chosen] then
                        seen[chosen] = true
                        result[#result + 1] = chosen
                    end
                end
            end
        end
    end
    return result
end

local originalItemsOf = screen.itemsOf
screen.itemsOf = function(self, hit)
    local items = originalItemsOf(self, hit)
    if type(items) ~= "table" or not hit or hit.kind ~= "tile"
            or not hit.section or not hit.stack then
        return items
    end

    local selected = self.selected and self.selected[hit.section.container]
    local parent = hit.stack.group
    local isSelected = selected and (selected[hit.stack.key] or (parent and selected[parent.key]))
    local groups
    if isSelected then
        local grid = self.inventory
        for _, section in ipairs(self.nearby and self.nearby.sections or {}) do
            if section == hit.section then
                grid = self.nearby
                break
            end
        end
        groups = selectedStackGroups(self, grid)
    else
        groups = { hit.stack }
    end

    if groups and #groups > 0 then
        items.chilaSedaViewpointStackGroups = groups
    end
    return items
end

-- Viewpoint lists nested bag containers in its native grid, but vanilla's
-- getContainers() only walks the containers registered by the two inventory
-- pages. Make the native grid's visible sections available to recipe lookup
-- and HandcraftLogic while Viewpoint is open. This matters for recipes whose
-- knife/tool is in the same nested container as the items being processed.
local originalGetContainers = contextMenu.getContainers
contextMenu.getContainers = function(character)
    local containers = originalGetContainers(character)
    local instance = screen.instance
    if not containers or not instance or not screen.isUp()
            or type(containers.size) ~= "function"
            or type(containers.get) ~= "function"
            or type(containers.add) ~= "function" then
        return containers
    end

    local baseCount = containers:size()
    local added = 0
    local grids = { instance.inventory, instance.nearby }
    for _, grid in ipairs(grids) do
        for _, section in ipairs(grid and grid.sections or {}) do
            local container = section.container
            if container and not section.locked then
                local found = false
                for index = 0, containers:size() - 1 do
                    if containers:get(index) == container then
                        found = true
                        break
                    end
                end
                if not found then
                    containers:add(container)
                    added = added + 1
                end
            end
        end
    end

    if added > 0 then
        trace("recipe-containers extended base=" .. tostring(baseCount)
            .. " added=" .. tostring(added) .. " total=" .. tostring(containers:size()))
    end
    return containers
end

local originalCreateMenu = contextMenu.createMenu
local originalActionsMenu = actions.menu
local insideViewpointMenu = false

contextMenu.createMenu = function(player, isInPlayerInventory, items, ...)
    if insideViewpointMenu and type(items) == "table" then
        local groups = items.chilaSedaViewpointStackGroups
        local groupCount, largestGroup, validGroups = 0, 0, true
        if type(groups) == "table" then
            for _, group in ipairs(groups) do
                if type(group) ~= "table" or type(group.items) ~= "table" then
                    validGroups = false
                    break
                end
                groupCount = groupCount + 1
                largestGroup = math.max(largestGroup, #group.items)
            end
        end

        if validGroups and groupCount > 0 and largestGroup > 1 then
            local nativeItems = {}
            for _, group in ipairs(groups) do
                if #group.items > 1 then
                    nativeItems[#nativeItems + 1] = group
                else
                    nativeItems[#nativeItems + 1] = group.items[1]
                end
            end
            trace("menu result=stack-groups-restored flat-items=" .. tostring(#items)
                .. " groups=" .. tostring(groupCount) .. " largest=" .. tostring(largestGroup)
                .. " rows=" .. tostring(#nativeItems))
            return originalCreateMenu(player, isInPlayerInventory, nativeItems, ...)
        end

        trace("menu result=fallback reason=no-multi-item-stack flat-items=" .. tostring(#items))
    elseif insideViewpointMenu then
        trace("menu result=fallback reason=stack-metadata-missing")
    end
    return originalCreateMenu(player, isInPlayerInventory, items, ...)
end

actions.menu = function(items, x, y)
    if type(items) ~= "table" or #items == 0 then
        trace("menu result=skipped reason=invalid-items type=" .. type(items)
            .. " count=" .. (type(items) == "table" and tostring(#items) or "na"))
        return nil
    end
    local previousState = insideViewpointMenu
    insideViewpointMenu = true
    local ok, result = pcall(originalActionsMenu, items, x, y)
    insideViewpointMenu = previousState
    if not ok then error(result) end
    return result
end

trace("install result=wrapped viewpoint inventory context menu")

local BATCH_AVAILABILITY_TRACE_ENABLED = true
local batchAvailabilityTraceLines = 0
local MAX_BATCH_AVAILABILITY_TRACE_LINES = 20

local function traceBatchAvailability(message)
    if not BATCH_AVAILABILITY_TRACE_ENABLED
            or batchAvailabilityTraceLines >= MAX_BATCH_AVAILABILITY_TRACE_LINES then return end
    batchAvailabilityTraceLines = batchAvailabilityTraceLines + 1
    print("[ChilaSeda_ViewpointBatchRecipeAvailability] " .. tostring(message))
end

local function markBatchRecipeAvailability(playerObj, option)
    if not option or not option.onSelect or option.target ~= playerObj then return end
    local recipe = option.param2
    local items = option.param1
    if not recipe or type(items) ~= "table" or not items[1] then return end

    local ok, canPerform = pcall(function()
        local logic = HandcraftLogic.new(playerObj, nil, nil)
        logic:setIsoObject(logic:findCraftSurface(playerObj, 2))
        logic:setContainers(ISInventoryPaneContextMenu.getContainers(playerObj))
        logic:setRecipeFromContextClick(recipe, items[1])
        return logic:canPerformCurrentRecipe()
    end)
    option.notAvailable = not ok or not canPerform
    local recipeName = "unknown"
    pcall(function() recipeName = recipe:getTranslationName() end)
    if option.notAvailable then
        traceBatchAvailability("option state=disabled reason=" .. (ok and "requirements-unavailable" or "precheck-failed")
            .. " recipe=" .. tostring(recipeName))
    else
        option.notAvailable = nil
        traceBatchAvailability("option state=enabled recipe=" .. tostring(recipeName))
    end
end

local function updateBatchRecipeAvailability(player, context)
    if not context or type(context.options) ~= "table" then return end
    local playerObj = getSpecificPlayer(player)
    if not playerObj then
        traceBatchAvailability("event=fallback reason=player-unavailable")
        return
    end

    local batchLabel = getText("ContextMenu_DismantleAllAtOnce")
    local foundBatchMenu = false
    for _, option in ipairs(context.options) do
        local subMenu = option and option.subOption
        if option and option.name == batchLabel and subMenu and type(subMenu.options) == "table" then
            foundBatchMenu = true
            for _, subOption in ipairs(subMenu.options) do
                markBatchRecipeAvailability(playerObj, subOption)
            end
        end
    end
    if foundBatchMenu then traceBatchAvailability("event=checked result=complete") end
end

Events.OnFillInventoryObjectContextMenu.Add(updateBatchRecipeAvailability)
traceBatchAvailability("event=loaded result=ready")
