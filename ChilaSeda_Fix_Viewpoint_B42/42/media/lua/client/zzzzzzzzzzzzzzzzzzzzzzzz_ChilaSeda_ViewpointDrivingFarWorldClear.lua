local TAG = "[ChilaSeda_ViewpointDrivingFarWorldClear] "
local TRACE_ENABLED = true
local MAX_TRACE_LINES = 8
local traceLines = 0
local DISTANCE_THRESHOLD = 208

local activeVehicle = nil
local lastX = nil
local lastY = nil
local distanceSinceClear = 0
local farWorldClass = nil
local farWorldBindingAttempted = false
local fallbackTraced = false

local function trace(message)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
	traceLines = traceLines + 1
	if type(print) == "function" then pcall(print, TAG .. message) end
end

local function stopTracking(reason)
	if activeVehicle ~= nil then
		trace("event=drive-stop reason=" .. reason .. " distanceTiles=" .. string.format("%.1f", distanceSinceClear))
	end
	activeVehicle = nil
	lastX = nil
	lastY = nil
	distanceSinceClear = 0
end

local function viewpointIsActive()
	if not Viewpoint or not Viewpoint.Loot or type(Viewpoint.Loot.viewOn) ~= "function" then
		return false
	end
	local ok, enabled = pcall(Viewpoint.Loot.viewOn)
	return ok and enabled == true
end

local function getFarWorldClass()
	if farWorldClass then return farWorldClass end
	if farWorldBindingAttempted then return nil, "far-world-class-unavailable" end
	farWorldBindingAttempted = true
	if not luajava or type(luajava.bindClass) ~= "function" then
		return nil, "luajava-bindClass-unavailable"
	end
	local ok, result = pcall(luajava.bindClass, "viewpoint.far.FarWorld")
	if not ok or result == nil then return nil, "far-world-bind-failed" end
	farWorldClass = result
	return farWorldClass
end

local function clearFarWorld()
	local class, reason = getFarWorldClass()
	if not class then return false, reason end
	local okReach, reach = pcall(function() return class.reach() end)
	if not okReach or type(reach) ~= "number" then return false, "far-world-reach-unavailable" end
	if reach <= 0 then return false, "far-world-disabled" end
	local ok, err = pcall(function() class.clear() end)
	if not ok then return false, "far-world-clear-failed:" .. tostring(err) end
	return true
end

local function onTick()
	if not viewpointIsActive() then
		stopTracking("viewpoint-off")
		return
	end
	if type(getSpecificPlayer) ~= "function" then
		stopTracking("local-player-unavailable")
		return
	end
	local okPlayer, player = pcall(getSpecificPlayer, 0)
	if not okPlayer or not player then
		stopTracking("local-player-unavailable")
		return
	end
	local okVehicle, vehicle = pcall(function() return player:getVehicle() end)
	if not okVehicle or not vehicle then
		stopTracking("vehicle-unavailable")
		return
	end
	local okEngine, engineRunning = pcall(function() return vehicle:isEngineRunning() end)
	if not okEngine or engineRunning ~= true then
		stopTracking("engine-off")
		return
	end
	local okX, x = pcall(function() return player:getX() end)
	local okY, y = pcall(function() return player:getY() end)
	if not okX or not okY or type(x) ~= "number" or type(y) ~= "number" then
		stopTracking("position-unavailable")
		return
	end
	if activeVehicle ~= vehicle then
		activeVehicle = vehicle
		lastX = x
		lastY = y
		distanceSinceClear = 0
		trace("event=drive-start thresholdTiles=" .. DISTANCE_THRESHOLD)
		return
	end
	local dx = x - lastX
	local dy = y - lastY
	lastX = x
	lastY = y
	distanceSinceClear = distanceSinceClear + math.sqrt(dx * dx + dy * dy)
	if distanceSinceClear < DISTANCE_THRESHOLD then return end
	local completedDistance = distanceSinceClear
	distanceSinceClear = distanceSinceClear % DISTANCE_THRESHOLD
	local okClear, reason = clearFarWorld()
	if okClear then
		trace("event=far-world-clear result=cleared thresholdTiles=" .. DISTANCE_THRESHOLD
			.. " distanceTiles=" .. string.format("%.1f", completedDistance))
	elseif reason == "far-world-disabled" and not fallbackTraced then
		fallbackTraced = true
		trace("event=far-world-clear result=skipped reason=far-world-disabled")
	elseif not fallbackTraced then
		fallbackTraced = true
		trace("event=far-world-clear result=fallback reason=" .. tostring(reason))
	end
end

local tickEvent = Events and Events.OnTick
if not tickEvent or type(tickEvent.Add) ~= "function" then
	trace("event=hook result=skipped reason=OnTick-unavailable")
	return
end

tickEvent.Add(onTick)
trace("event=hook result=ready thresholdTiles=" .. DISTANCE_THRESHOLD)
