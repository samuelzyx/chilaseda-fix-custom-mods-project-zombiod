local TAG = "[ChilaSeda_Viewpoint3DPlacement] "
local TRACE_ENABLED = true
local traceCount = 0
local MAX_TRACE_LINES = 8

local function trace(message)
    if not TRACE_ENABLED or traceCount >= MAX_TRACE_LINES then return end
    traceCount = traceCount + 1
    if type(print) == "function" then pcall(print, TAG .. message) end
end

local function actualItems(items)
    if not ISInventoryPane or type(ISInventoryPane.getActualItems) ~= "function" then return nil end
    local ok, result = pcall(ISInventoryPane.getActualItems, items)
    if ok and type(result) == "table" then return result end
    return nil
end

local function alreadyHasPlacementOption(context)
    local callback = ISInventoryPaneContextMenu and ISInventoryPaneContextMenu.onPlaceItemOnGround
    if type(callback) ~= "function" then return false end
    for _, option in ipairs(context.options or {}) do
        if option and option.onSelect == callback then return true end
    end
    return false
end

local function isVanillaPlaceable3D(item)
    if not item then return false end
    if type(item.getType) == "function" then
        local okType, itemType = pcall(item.getType, item)
        if okType and itemType == "CarBatteryCharger" then return false end
    end
    local static = false
    if type(item.getWorldStaticItem) == "function" then
        local okStatic, value = pcall(item.getWorldStaticItem, item)
        static = okStatic and value ~= nil and value ~= false
    end
    local weapon = type(instanceof) == "function" and instanceof(item, "HandWeapon")
    local clothing = type(instanceof) == "function" and instanceof(item, "Clothing")
    if not static and not weapon and not clothing then return false end
    if clothing then
        if type(item.canBe3DRender) ~= "function" then return false end
        local okRender, canRender = pcall(item.canBe3DRender, item)
        if not okRender or canRender ~= true then return false end
    end
    return true
end

local function addMissingVanillaPlacement(playerNum, context, items)
    if not context or type(context.addOption) ~= "function" then return end
    if alreadyHasPlacementOption(context) then
        trace("event=menu result=vanilla-option-present")
        return
    end
    if not ISInventoryPaneContextMenu
        or type(ISInventoryPaneContextMenu.onPlaceItemOnGround) ~= "function" then
        trace("event=menu result=fallback reason=placement-callback-unavailable")
        return
    end

    local player = type(getSpecificPlayer) == "function" and getSpecificPlayer(playerNum) or nil
    if not player then return end
    if type(player.getVehicle) == "function" then
        local okVehicle, vehicle = pcall(player.getVehicle, player)
        if not okVehicle or vehicle then return end
    end

    local selected = actualItems(items)
    if not selected or #selected == 0 then return end
    local noFavourites = true
    for _, item in ipairs(selected) do
        if not isVanillaPlaceable3D(item) then return end
        if type(item.isFavorite) == "function" then
            local okFavorite, favorite = pcall(item.isFavorite, item)
            if not okFavorite then return end
            if favorite then noFavourites = false end
        end
    end

    local option = context:addOption(getText("ContextMenu_PlaceItemOnGround"),
        selected, ISInventoryPaneContextMenu.onPlaceItemOnGround, player)
    if not noFavourites then
        option.notAvailable = true
        local tooltip = ISInventoryPaneContextMenu.addToolTip()
        tooltip.description = getText("Tooltip_CantPlaceFavoriteItems")
        option.toolTip = tooltip
    end
    local first = selected[1]
    if first and #selected > 1 and type(first.getContainer) == "function"
        and first:getContainer() ~= player:getInventory() and type(context.getNew) == "function"
        and type(context.addSubMenu) == "function" then
        option.onSelect = nil
        local subMenu = context:getNew(context)
        context:addSubMenu(option, subMenu)
        subMenu:addOption(getText("ContextMenu_PlaceOne"), { selected[1] },
            ISInventoryPaneContextMenu.onPlaceItemOnGround, player)
        if #selected > 2 then
            subMenu:addOption(getText("ContextMenu_PlaceHalf"),
                { unpack(selected, 1, math.ceil(#selected / 2)) },
                ISInventoryPaneContextMenu.onPlaceItemOnGround, player)
        end
        subMenu:addOption(getText("ContextMenu_PlaceAll"), selected,
            ISInventoryPaneContextMenu.onPlaceItemOnGround, player)
    end
    trace("event=menu result=fallback-added count=" .. tostring(#selected))
end

if Events and Events.OnFillInventoryObjectContextMenu
        and type(Events.OnFillInventoryObjectContextMenu.Add) == "function" then
    Events.OnFillInventoryObjectContextMenu.Add(addMissingVanillaPlacement)
    trace("event=install result=ready")
else
    trace("event=install result=fallback reason=inventory-context-event-unavailable")
end
