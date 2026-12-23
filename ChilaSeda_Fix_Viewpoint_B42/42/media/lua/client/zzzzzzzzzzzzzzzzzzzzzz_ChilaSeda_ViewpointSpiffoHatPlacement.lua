local TAG = "[ChilaSeda_ViewpointSpiffoHatPlacement] "
local TRACE_ENABLED = true
local traceCount = 0
local MAX_TRACE_LINES = 8

local SUPPORTED_TYPES = {
	["Base.Hat_Spiffo"] = true,
	["Base.Hat_BaseballCap_Spiffos"] = true,
	["Base.Hat_BaseballCap_Spiffos_Reverse"] = true,
	["Base.Hat_BaseballCap_SpiffosLogo"] = true,
	["Base.Hat_BaseballCap_SpiffosLogo_Reverse"] = true,
}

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

local function addSpiffoHatPlacement(playerNum, context, items)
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
	local okVehicle, vehicle = pcall(player.getVehicle, player)
	if not okVehicle or vehicle then return end

	local selected = actualItems(items)
	if not selected or #selected ~= 1 then return end
	local item = selected[1]
	if not item or type(item.getFullType) ~= "function" then return end
	local okType, fullType = pcall(item.getFullType, item)
	if not okType or not SUPPORTED_TYPES[fullType] then return end

	local option = context:addOption(getText("ContextMenu_PlaceItemOnGround"),
		selected, ISInventoryPaneContextMenu.onPlaceItemOnGround, player)
	if type(item.isFavorite) == "function" then
		local okFavorite, favorite = pcall(item.isFavorite, item)
		if okFavorite and favorite then
			option.notAvailable = true
			local tooltip = ISInventoryPaneContextMenu.addToolTip()
			tooltip.description = getText("Tooltip_CantPlaceFavoriteItems")
			option.toolTip = tooltip
		end
	end
	trace("event=menu result=fallback-added item=" .. tostring(fullType))
end

if Events and Events.OnFillInventoryObjectContextMenu
		and type(Events.OnFillInventoryObjectContextMenu.Add) == "function" then
	Events.OnFillInventoryObjectContextMenu.Add(addSpiffoHatPlacement)
	trace("event=install result=ready")
else
	trace("event=install result=fallback reason=inventory-context-event-unavailable")
end
