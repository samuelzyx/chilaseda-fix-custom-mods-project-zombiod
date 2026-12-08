local TAG = "[ChilaSeda_ViewpointWaterMenu] "
local MAX_TRACE_LINES = 16
local traceLines = 0

local function trace(message)
	if rawget(_G, "ChilaSedaViewpointWaterMenuTraceEnabled") == false
			or traceLines >= MAX_TRACE_LINES then return end
	traceLines = traceLines + 1
	if type(print) == "function" then pcall(print, TAG .. message) end
end

local function hasWaterSource(worldobjects)
	for _, object in ipairs(worldobjects or {}) do
		local okAmount, amount = pcall(function() return object:getFluidAmount() end)
		local okTainted, tainted = pcall(function() return object:isTaintedWater() end)
		if okAmount and type(amount) == "number" and amount > 0 and okTainted and tainted ~= nil then
			return true
		end
	end
	return false
end

local function localized(key, ...)
	if type(getText) ~= "function" then return nil end
	local ok, value = pcall(getText, key, ...)
	return ok and type(value) == "string" and value ~= "" and value or nil
end

local function formatAccessibleFillOptions(context)
	if type(context) ~= "table" or type(context.options) ~= "table"
		or type(context.getSubMenu) ~= "function" or not ISWorldObjectContextMenu then
		return 0, "context-api-unavailable"
	end
	local fillRootLabel = localized("UI_ChilaSeda_FillContainers")
	local fillLabel = localized("ContextMenu_Fill")
	local allLabel = localized("UI_ChilaSeda_ViewpointFillAllShort")
	if not fillRootLabel or not fillLabel or not allLabel
		or type(ISWorldObjectContextMenu.onTakeWater) ~= "function" then
		return 0, "labels-or-vanilla-callback-unavailable"
	end

	local count = type(context.numOptions) == "number" and context.numOptions - 1 or #context.options
	for index = 1, count do
		local root = context.options[index]
		if root and root.name == fillRootLabel and root.subOption then
			local okMenu, submenu = pcall(context.getSubMenu, context, root.subOption)
			if not okMenu or type(submenu) ~= "table" or type(submenu.options) ~= "table" then
				return 0, "fill-submenu-unavailable"
			end
			local childCount = type(submenu.numOptions) == "number" and submenu.numOptions - 1 or #submenu.options
			local formatted = 0
			for childIndex = 1, childCount do
				local option = submenu.options[childIndex]
				if option and option.onSelect == ISWorldObjectContextMenu.onTakeWater then
					local items = option.param2
					local item = option.param3
					if type(items) == "table" and #items > 1 then
						option.name = allLabel:gsub("%%1", tostring(#items))
						formatted = formatted + 1
					elseif item then
						local okName, itemName = pcall(function() return item:getName() end)
						if okName and itemName then
							option.name = tostring(itemName)
							formatted = formatted + 1
						end
					end
				end
			end
			if formatted > 0 then
				root.name = fillLabel
				return formatted, "formatted"
			end
			return 0, "no-accessible-fill-actions"
		end
	end
	return 0, "accessible-fill-root-not-found"
end

local function containsWaterAction(context, option, depth)
	if not context or not option or depth > 5 then return false end
	if ISWorldObjectContextMenu and option.onSelect == ISWorldObjectContextMenu.onTakeWater then
		return true
	end
	if option.subOption and type(context.getSubMenu) == "function" then
		local ok, submenu = pcall(context.getSubMenu, context, option.subOption)
		if ok and submenu and type(submenu.options) == "table" then
			local count = type(submenu.numOptions) == "number" and submenu.numOptions - 1 or #submenu.options
			for index = 1, count do
				if containsWaterAction(submenu, submenu.options[index], depth + 1) then return true end
			end
		end
	end
	return false
end

local function deferWaterActions(context)
	if type(context) ~= "table" or type(context.options) ~= "table" then
		return 0, "context-api-unavailable"
	end
	local count = type(context.numOptions) == "number" and context.numOptions - 1 or #context.options
	local nonWater, water = {}, {}
	for index = 1, count do
		local option = context.options[index]
		if option then
			local bucket = containsWaterAction(context, option, 0) and water or nonWater
			bucket[#bucket + 1] = option
		end
	end
	if #water == 0 then return 0, "no-water-actions" end
	local ordered = {}
	for _, option in ipairs(nonWater) do ordered[#ordered + 1] = option end
	for _, option in ipairs(water) do ordered[#ordered + 1] = option end
	for index, option in ipairs(ordered) do
		option.id = index
		context.options[index] = option
	end
	return #water, "deferred"
end

local function install()
	local interaction = ViewpointInteract
	if type(interaction) ~= "table" or type(interaction.build) ~= "function" then
		trace("hook result=fallback reason=ViewpointInteract.build-unavailable")
		if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
			Events.OnGameStart.Add(install)
		end
		return false
	end
	if interaction.chilaSedaWaterMenuFormatWrapped then return true end
	local original = interaction.build
	interaction.build = function(playerNum, worldobjects, square)
		local ok, context = original(playerNum, worldobjects, square)
		if ok and context then
			local moved, orderResult = deferWaterActions(context)
			if moved > 0 then
				trace("menu-order result=object-actions-first deferred-water-groups=" .. tostring(moved))
			elseif orderResult ~= "no-water-actions" then
				trace("menu-order result=fallback reason=" .. tostring(orderResult))
			end
			if hasWaterSource(worldobjects) then
				local formatted, result = formatAccessibleFillOptions(context)
				if formatted > 0 then
					trace("menu result=formatted fill-actions=" .. tostring(formatted) .. " callbacks=vanilla icons=preserved")
				elseif result ~= "accessible-fill-root-not-found" then
					trace("menu result=fallback reason=" .. tostring(result))
				end
			end
		end
		return ok, context
	end
	interaction.chilaSedaWaterMenuFormatWrapped = true
	trace("hook result=installed target=ViewpointInteract.build")
	return true
end

install()
