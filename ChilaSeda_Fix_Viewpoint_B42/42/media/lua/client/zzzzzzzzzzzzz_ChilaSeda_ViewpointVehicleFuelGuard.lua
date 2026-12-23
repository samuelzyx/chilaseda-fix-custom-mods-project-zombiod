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

if ChilaSedaViewpointVehicleNoFuelHaloTraceEnabled == nil then
	ChilaSedaViewpointVehicleNoFuelHaloTraceEnabled = true
end
local MAX_START_TRACE_LINES = 8
local startTraceLines = 0
local pendingStarts = {}

local function traceStart(result, reason)
	if ChilaSedaViewpointVehicleNoFuelHaloTraceEnabled ~= true
			or startTraceLines >= MAX_START_TRACE_LINES then return end
	startTraceLines = startTraceLines + 1
	print("[ChilaSeda_ViewpointVehicleNoFuelHalo] result=" .. tostring(result)
		.. " reason=" .. tostring(reason))
end

local function callMethod(object, methodName, ...)
	if not object then return false, nil end
	local okMethod, method = pcall(function() return object[methodName] end)
	if not okMethod or type(method) ~= "function" then return false, nil end
	return pcall(method, object, ...)
end

local function engineState(vehicle)
	local ok, state = callMethod(vehicle, "getEngineState")
	if not ok or state == nil then return nil end
	return tostring(state)
end

local function batteryCharge(vehicle)
	local ok, charge = callMethod(vehicle, "getBatteryCharge")
	if not ok or type(charge) ~= "number" then return nil end
	return charge
end

local function hasEnoughGas(vehicle)
	local ok, enough = callMethod(vehicle, "hasEnoughGasToRun")
	if not ok or type(enough) ~= "boolean" then return nil end
	return enough
end

local function isLocalCharacter(character)
	if not character then return false end
	local okNum, playerNum = callMethod(character, "getPlayerNum")
	if okNum and type(playerNum) == "number" and type(getSpecificPlayer) == "function" then
		local okPlayer, localPlayer = pcall(getSpecificPlayer, playerNum)
		if okPlayer then return localPlayer == character end
	end
	if type(getPlayer) == "function" then
		local okPlayer, localPlayer = pcall(getPlayer)
		if okPlayer then return localPlayer == character end
	end
	return false
end

local function showNoFuelHalo(character)
	local notifications = ChilaSeda_ViewpointHaloNotifications
	if type(notifications) ~= "table" or type(notifications.showFixed) ~= "function" then
		traceStart("fallback", "halo-notifications-unavailable")
		return false
	end
	local text = type(getText) == "function"
		and getText("UI_ChilaSeda_ViewpointHalo_VehicleNoFuel")
		or "The vehicle has no fuel."
	if type(text) ~= "string" or text == "" or text == "UI_ChilaSeda_ViewpointHalo_VehicleNoFuel" then
		text = "The vehicle has no fuel."
	end
	local shown = notifications.showFixed(text, { r = 1, g = 0.42, b = 0.38 },
		"media/ui/vehicles/vehicle_add_gas.png", 6000, "VehicleNoFuel")
	traceStart(shown == true and "shown" or "fallback", "engine-failed-without-gas")
	return shown == true
end

local function nowMs()
	if type(getTimestampMs) == "function" then
		local ok, value = pcall(getTimestampMs)
		if ok and type(value) == "number" then return value end
	end
	return math.floor(os.clock() * 1000)
end

local function checkPendingStarts()
	local now = nowMs()
	for vehicle, pending in pairs(pendingStarts) do
		local state = engineState(vehicle)
		if state == "StartingFailed" then
			local charge = batteryCharge(vehicle)
			local enoughGas = hasEnoughGas(vehicle)
			if enoughGas == false and type(charge) == "number" and charge >= 0.1 then
				if isLocalCharacter(pending.character) then
					showNoFuelHalo(pending.character)
				else
					traceStart("skip", "non-local-driver")
				end
			elseif enoughGas == nil or type(charge) ~= "number" then
				traceStart("fallback", "engine-failure-state-api-unavailable")
			else
				traceStart("skip", enoughGas and "fuel-available" or "battery-below-start-threshold")
			end
			pendingStarts[vehicle] = nil
		elseif state ~= "Starting" or now - pending.startedAt > 15000 then
			pendingStarts[vehicle] = nil
		end
	end
end

local function wrapVehicleStartAction()
	if type(ISStartVehicleEngine) ~= "table" or type(ISStartVehicleEngine.complete) ~= "function"
			or ISStartVehicleEngine.chilaSedaNoFuelHaloWrapped then return false end
	local original = ISStartVehicleEngine.complete
	ISStartVehicleEngine.complete = function(action, ...)
		local character = action and action.character
		local vehicle
		if character then
			local okVehicle, value = callMethod(character, "getVehicle")
			if okVehicle then vehicle = value end
		end
		local result = original(action, ...)
		if vehicle and character and isLocalCharacter(character)
				and engineState(vehicle) == "Starting" then
			pendingStarts[vehicle] = { character = character, startedAt = nowMs() }
			traceStart("watch", "engine-entered-starting")
		end
		return result
	end
	ISStartVehicleEngine.chilaSedaNoFuelHaloWrapped = true
	return true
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
	local actionWrapped = wrapVehicleStartAction()
	return menu.chilaSedaFuelMenuGuarded == true and menu.chilaSedaTakeFuelGuarded == true
		and actionWrapped == true
end

if Events and Events.OnTick then Events.OnTick.Add(checkPendingStarts) end
if not wrapVehicleFuelMenu() and Events and Events.OnTick then
	local function retry()
		if wrapVehicleFuelMenu() then Events.OnTick.Remove(retry) end
	end
	Events.OnTick.Add(retry)
end
if Events and Events.OnGameStart then Events.OnGameStart.Add(wrapVehicleFuelMenu) end
