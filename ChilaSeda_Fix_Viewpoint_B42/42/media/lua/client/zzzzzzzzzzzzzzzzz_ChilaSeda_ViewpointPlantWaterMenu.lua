local TAG = "[ChilaSeda_ViewpointPlantWaterMenu] "
local TRACE_LIMIT = 12
local traceCount = 0

local function trace(message)
	if rawget(_G, "ChilaSedaViewpointPlantWaterTraceEnabled") == false
			or traceCount >= TRACE_LIMIT then return end
	traceCount = traceCount + 1
	if type(print) == "function" then pcall(print, TAG .. message) end
end

local function translated(key, fallback, value)
	if type(getText) ~= "function" then return fallback end
	local ok, result
	if value ~= nil then
		ok, result = pcall(getText, key, value)
	else
		ok, result = pcall(getText, key)
	end
	if ok and type(result) == "string" and result ~= "" and result ~= key then return result end
	return fallback
end

local function waterStatus(item)
	if item and type(item.isTaintedWater) == "function" then
		local ok, tainted = pcall(item.isTaintedWater, item)
		if ok and type(tainted) == "boolean" then return tainted end
	end
	if item and type(item.getName) == "function" then
		local ok, name = pcall(item.getName, item)
		if ok and type(name) == "string" then
			local lower = string.lower(name)
			if string.find(lower, "contamin", 1, true) or string.find(lower, "tainted", 1, true) then
				return true
			end
		end
	end
	return nil
end

local function plantWaterAction(action, callback)
	local args = action and action.args
	return action and action.fn == callback and type(args) == "table"
		and type(args[2]) == "number" and args[3] ~= nil
end

local function waterItem(action)
	return action.args[3]
end

local function maxUsesByItem(actions, callback)
	local maxUses, sources = {}, 0
	for _, action in ipairs(actions) do
		if plantWaterAction(action, callback) then
			local item, uses = waterItem(action), action.args[2]
			if maxUses[item] == nil then sources = sources + 1 end
			maxUses[item] = math.max(maxUses[item] or 0, uses)
		end
	end
	return maxUses, sources
end

local function amountLabel(action, maxUses)
	local uses = action.args[2]
	local amount = uses * 10
	if uses == maxUses then
		return translated("ContextMenu_Full", "Lleno (" .. tostring(amount) .. ")", amount)
	end
	return tostring(amount)
end

local function headerLabel(item)
	local tainted = waterStatus(item)
	if tainted == true then
		return translated("UI_ChilaSeda_ViewpointPlantWaterContaminated", "Agua: Contaminada.")
	end
	if tainted == false then
		return translated("UI_ChilaSeda_ViewpointPlantWaterClean", "Agua: Limpia.")
	end
	return translated("UI_ChilaSeda_ViewpointPlantWaterUnknown", "Agua disponible.")
end

local function install()
	local interaction = rawget(_G, "ViewpointInteract")
	if type(interaction) ~= "table" or type(interaction.finish) ~= "function" then
		trace("install result=fallback reason=ViewpointInteract.finish-unavailable")
		return false
	end
	if interaction.chilaSedaPlantWaterWrapped then return true end
	pcall(require, "Farming/ISUI/ISFarmingMenu")
	local farming = rawget(_G, "ISFarmingMenu")
	local callback = farming and farming.onWater
	if type(callback) ~= "function" then
		trace("install result=fallback reason=ISFarmingMenu.onWater-unavailable")
		return false
	end
	local originalFinish = interaction.finish
	interaction.finish = function(actions, title, seen, thing)
		local result = originalFinish(actions, title, seen, thing)
		local current = interaction.actions
		if type(result) ~= "table" or type(current) ~= "table" then return result end
		local maxUses, sourceCount = maxUsesByItem(current, callback)
		if sourceCount == 0 then return result end

		local dropIcon
		if type(getTexture) == "function" then
			local ok, icon = pcall(getTexture, "Item_WaterDrop")
			if ok then dropIcon = icon end
		end
		local newActions, labels, enabled, deliberate, tips, icons = {}, {}, {}, {}, {}, {}
		local inserted = {}
		local insertedCount = 0
		local outputIndex = 0
		local function append(action, label, isEnabled, isDeliberate, tip, icon)
			outputIndex = outputIndex + 1
			newActions[outputIndex] = action
			labels[outputIndex] = label
			enabled[outputIndex] = isEnabled
			deliberate[outputIndex] = isDeliberate
			tips[outputIndex] = tip
			icons[outputIndex] = icon
		end
		for index, action in ipairs(current) do
			if plantWaterAction(action, callback) then
				local item = waterItem(action)
				if not inserted[item] then
					inserted[item] = true
					insertedCount = insertedCount + 1
					local headerIcon
					if item and type(item.getTex) == "function" then
						local ok, value = pcall(item.getTex, item)
						if ok then headerIcon = value end
					end
					local header = { name = headerLabel(item), enabled = false, menu = true, icon = headerIcon }
					append(header, header.name, false, false, nil, headerIcon)
				end
				action.name = amountLabel(action, maxUses[item])
				if dropIcon then action.icon = dropIcon end
				append(action, action.name, action.enabled, action.deliberate == true,
					result.tips and result.tips[index], dropIcon or (result.icons and result.icons[index]))
			else
				append(action, result.labels and result.labels[index] or action.name,
					result.enabled and result.enabled[index], result.deliberate and result.deliberate[index],
					result.tips and result.tips[index], result.icons and result.icons[index])
			end
		end
		interaction.actions = newActions
		result.labels, result.enabled = labels, enabled
		result.deliberate, result.tips, result.icons = deliberate, tips, icons
		trace("menu result=formatted plant-water-sources=" .. tostring(insertedCount)
			.. " callbacks=vanilla quantities=preserved")
		return result
	end
	interaction.chilaSedaPlantWaterWrapped = true
	trace("install result=ready target=ViewpointInteract.finish")
	return true
end

install()
if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
	Events.OnGameStart.Add(install)
end
