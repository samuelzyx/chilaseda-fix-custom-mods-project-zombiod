local loaded, _ = pcall(require, "Viewpoint_Loot")
if not loaded or type(ViewpointLoot) ~= "table" then return end

local TRACE_ENABLED = true
local MAX_TRACE_LINES = 8
local traceLines = 0
local function trace(result, reason)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
	traceLines = traceLines + 1
	print("[ChilaSeda_ViewpointVehicleFuel] result=" .. tostring(result)
		.. " reason=" .. tostring(reason))
end

local function fuelAmount(part)
	if not part then return nil end
	local okMethod, method = pcall(function() return part.getContainerContentAmount end)
	if not okMethod or type(method) ~= "function" then return nil end
	local okAmount, amount = pcall(method, part)
	if not okAmount or type(amount) ~= "number" then return nil end
	return amount
end

local function wrapVehicleFuelMenu()
	if type(ISVehiclePartMenu) ~= "table" then return false end
	local menu = ISVehiclePartMenu
	if type(menu.doSiphonFuelMenu) == "function" and not menu.chilaSedaFuelMenuGuarded then
		local original = menu.doSiphonFuelMenu
		menu.doSiphonFuelMenu = function(player, part, context, ...)
			local amount = fuelAmount(part)
			if amount ~= nil and amount <= 0 then
				trace("hidden", "empty-tank-before-menu")
				return nil
			end
			if amount == nil then trace("fallback", "tank-amount-unavailable") end
			return original(player, part, context, ...)
		end
		menu.chilaSedaFuelMenuGuarded = true
	end
	if type(menu.onTakeGasoline) == "function" and not menu.chilaSedaTakeFuelGuarded then
		local original = menu.onTakeGasoline
		menu.onTakeGasoline = function(player, part, ...)
			local amount = fuelAmount(part)
			if amount ~= nil and amount <= 0 then
				trace("blocked", "empty-tank-before-action")
				return false
			end
			if amount == nil then trace("fallback", "tank-amount-unavailable-before-action") end
			return original(player, part, ...)
		end
		menu.chilaSedaTakeFuelGuarded = true
	end
	return menu.chilaSedaFuelMenuGuarded == true and menu.chilaSedaTakeFuelGuarded == true
end

if not wrapVehicleFuelMenu() and Events and Events.OnTick then
	local function retry()
		if wrapVehicleFuelMenu() then Events.OnTick.Remove(retry) end
	end
	Events.OnTick.Add(retry)
end
if Events and Events.OnGameStart then Events.OnGameStart.Add(wrapVehicleFuelMenu) end
