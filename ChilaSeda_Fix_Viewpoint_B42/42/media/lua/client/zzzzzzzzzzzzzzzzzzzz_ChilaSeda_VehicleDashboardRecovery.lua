local TAG = "[ChilaSeda_ViewpointVehicleDashboard]"
local TRACE_ENABLED = true
local TRACE_LIMIT = 24
local TRACE_COUNT = 0
local traceLimitLogged = false
local installed = false
local currentDriverVehicle = nil
local bindAttempts = 0
local BIND_ATTEMPT_LIMIT = 6
local hiddenUiWaitLogged = false

local function trace(event, fields)
	if not TRACE_ENABLED then return end
	if TRACE_COUNT >= TRACE_LIMIT then
		if not traceLimitLogged then
			traceLimitLogged = true
			print(TAG .. " event=trace-limit limit=" .. tostring(TRACE_LIMIT))
		end
		return
	end
	TRACE_COUNT = TRACE_COUNT + 1
	print(TAG .. " event=" .. tostring(event) .. " " .. tostring(fields or ""))
end

local function vehicleName(vehicle)
	local ok, name = pcall(function() return vehicle:getScriptName() end)
	if ok and name then return tostring(name) end
	return "unknown"
end

local function dashboardVisible(dashboard)
	local ok, visible = pcall(function() return dashboard:getIsVisible() end)
	if ok then return visible == true, "getIsVisible" end
	return nil, "visibility-unavailable"
end

local function dashboardBinding(dashboard)
	local ok, vehicle = pcall(function() return dashboard.vehicle end)
	if ok then return vehicle end
	return nil
end

local function recoverDriverDashboard(player, vehicle)
	local playerNum = player:getPlayerNum()
	local uiVisible = ISUIHandler and ISUIHandler.allUIVisible == true
	local dashboardGetter = getPlayerVehicleDashboard
	if type(dashboardGetter) ~= "function" then
		trace("dashboard-unavailable", "reason=getPlayerVehicleDashboard-missing vehicle=" .. vehicleName(vehicle))
		return false
	end
	if not uiVisible then
		trace("recovery-skipped", "reason=global-ui-hidden vehicle=" .. vehicleName(vehicle))
		return false
	end

	local ok, dashboard = pcall(dashboardGetter, playerNum)
	if not ok or not dashboard then
		trace("dashboard-unavailable", "reason=getPlayerVehicleDashboard-failed vehicle=" .. vehicleName(vehicle)
			.. " error=" .. tostring(dashboard))
		return false
	end

	local bound = dashboardBinding(dashboard)
	local visible, visibilitySource = dashboardVisible(dashboard)
	if bound == vehicle and visible == true then
		trace("dashboard-ready", "vehicle=" .. vehicleName(vehicle) .. " visibility=" .. visibilitySource)
		return true
	end

	local setter = dashboard.setVehicle
	if type(setter) ~= "function" then
		trace("recovery-skipped", "reason=setVehicle-missing vehicle=" .. vehicleName(vehicle))
		return false
	end

	local before = bound == vehicle and "same-vehicle" or "not-bound"
	trace("rebind-attempt", "vehicle=" .. vehicleName(vehicle) .. " before=" .. before
		.. " visible=" .. tostring(visible) .. " attempt=" .. tostring(bindAttempts))
	local called, err = pcall(setter, dashboard, vehicle)
	local after = dashboardBinding(dashboard)
	local afterVisible = dashboardVisible(dashboard)
	local ready = called and after == vehicle and afterVisible == true
	trace("rebind-result", "vehicle=" .. vehicleName(vehicle) .. " called=" .. tostring(called)
		.. " bound=" .. tostring(after == vehicle) .. " visible=" .. tostring(afterVisible)
		.. " error=" .. tostring(err))
	if ready then
		trace("dashboard-ready", "vehicle=" .. vehicleName(vehicle) .. " source=local-recovery")
	end
	return ready
end

local function tick()
	if not installed then
		if type(ISVehicleDashboard) == "table" and type(ISVehicleDashboard.setVehicle) == "function"
			and type(ISVehicleDashboard.onEnterVehicle) == "function" then
			installed = true
			trace("hook-ready", "target=ISVehicleDashboard.onEnterVehicle,setVehicle")
		else
			return
		end
	end

	local player = getSpecificPlayer(0)
	if not player then
		currentDriverVehicle = nil
		bindAttempts = 0
		hiddenUiWaitLogged = false
		return
	end

	local ok, vehicle = pcall(function() return player:getVehicle() end)
	if not ok or not vehicle then
		currentDriverVehicle = nil
		bindAttempts = 0
		hiddenUiWaitLogged = false
		return
	end

	local driverOk, isDriver = pcall(function() return vehicle:isDriver(player) end)
	if not driverOk or not isDriver then
		currentDriverVehicle = nil
		bindAttempts = 0
		hiddenUiWaitLogged = false
		return
	end

	if currentDriverVehicle ~= vehicle then
		currentDriverVehicle = vehicle
		bindAttempts = 0
		hiddenUiWaitLogged = false
		trace("driver-seated", "vehicle=" .. vehicleName(vehicle))
	end

	if not ISUIHandler or ISUIHandler.allUIVisible ~= true then
		if not hiddenUiWaitLogged then
			hiddenUiWaitLogged = true
			trace("recovery-waiting", "reason=global-ui-hidden vehicle=" .. vehicleName(vehicle))
		end
		return
	end
	hiddenUiWaitLogged = false

	if bindAttempts >= BIND_ATTEMPT_LIMIT then return end
	bindAttempts = bindAttempts + 1
	if recoverDriverDashboard(player, vehicle) then
		bindAttempts = BIND_ATTEMPT_LIMIT
	end
end

local tickEvent = Events and Events.OnTick
if not tickEvent or type(tickEvent.Add) ~= "function" then
	trace("hook-skipped", "reason=OnTick-unavailable")
	return
end

tickEvent.Add(tick)
trace("hook-waiting", "target=ISVehicleDashboard")
