ChilaSedaViewpointLightSwitchRouteTraceEnabled =
    ChilaSedaViewpointLightSwitchRouteTraceEnabled ~= false

local viewpoint = ViewpointInteract
local nativeToggleLight = ISWorldObjectContextMenu and ISWorldObjectContextMenu.onToggleLight
local getUpHandler = ISContextMenu and ISContextMenu.onGetUpAndThen
local originalRun = viewpoint and viewpoint.run
local MAX_TRACE_LINES = 24
local traceLines = 0

local function trace(event, details)
    if ChilaSedaViewpointLightSwitchRouteTraceEnabled ~= true or traceLines >= MAX_TRACE_LINES then
        return
    end
    traceLines = traceLines + 1
    print("[ChilaSeda_ViewpointLightSwitchRoute] event=" .. tostring(event)
        .. " " .. tostring(details or ""))
end

local function squarePosition(square)
    if not square then return "none" end
    return tostring(square:getX()) .. "," .. tostring(square:getY()) .. "," .. tostring(square:getZ())
end

local function fallbackToNative(worldobjects, light, playerNum, reason)
    trace("route", "result=fallback reason=" .. tostring(reason))
    if nativeToggleLight then
        return nativeToggleLight(worldobjects, light, playerNum)
    end
end

local function approachSquare(light, player)
    local square = light and light:getSquare()
    if not square then return nil, "switch-square-missing" end

    local current = player:getCurrentSquare()
    if current == square then return square, "already-on-switch-square" end

    local sprite = light:getSprite()
    local properties = sprite and sprite:getProperties()
    local direction
    if properties and IsoFlagType then
        if properties:has(IsoFlagType.attachedN) then direction = IsoDirections.N
        elseif properties:has(IsoFlagType.attachedS) then direction = IsoDirections.S
        elseif properties:has(IsoFlagType.attachedW) then direction = IsoDirections.W
        elseif properties:has(IsoFlagType.attachedE) then direction = IsoDirections.E
        end
    end

    if direction and AdjacentFreeTileFinder and AdjacentFreeTileFinder.FindEdge then
        local ok, target = pcall(AdjacentFreeTileFinder.FindEdge, square, direction, player, false)
        if ok and target and target ~= square then
            return target, "edge"
        end
    end

    if AdjacentFreeTileFinder and AdjacentFreeTileFinder.Find then
        local ok, target = pcall(AdjacentFreeTileFinder.Find, square, player)
        if ok and target and target ~= square then
            return target, "adjacent-fallback"
        end
    end
    return nil, "no-adjacent-free-square"
end

local function queueToggle(player, light)
    if not light or light:getObjectIndex() == -1 then
        trace("toggle", "result=fallback reason=switch-no-longer-in-world")
        return
    end

    local action = ISToggleLightAction:new(player, light)
    local originalComplete = action.complete
    if type(originalComplete) == "function" then
        action.complete = function(self)
            local result = originalComplete(self)
            local state = "unknown"
            local ok, active = pcall(function() return light:isActivated() end)
            if ok then state = active and "on" or "off" end
            trace("toggle", "result=completed state=" .. state)
            return result
        end
    end
    ISTimedActionQueue.add(action)
    trace("toggle", "result=queued")
end

local function onWalkComplete(player, light)
    trace("route", "result=arrived target=" .. squarePosition(player:getCurrentSquare()))
    queueToggle(player, light)
end

local function toggleFromViewpoint(worldobjects, light, playerNum)
    local player = getSpecificPlayer(playerNum)
    if not player then
        return fallbackToNative(worldobjects, light, playerNum, "player-missing")
    end
    if not light or light:getObjectIndex() == -1 then
        trace("route", "result=fallback reason=switch-no-longer-in-world")
        return
    end

    local target, reason = approachSquare(light, player)
    if not target then
        return fallbackToNative(worldobjects, light, playerNum, reason)
    end
    if not ISTimedActionQueue or not ISTimedActionQueue.add
        or not ISToggleLightAction or not ISToggleLightAction.new then
        return fallbackToNative(worldobjects, light, playerNum, "native-action-api-missing")
    end

    local current = player:getCurrentSquare()
    if target == current then
        trace("route", "result=already-in-range target=" .. squarePosition(target)
            .. " mode=" .. reason)
        queueToggle(player, light)
        return
    end
    if not ISWalkToTimedAction or not ISWalkToTimedAction.new then
        return fallbackToNative(worldobjects, light, playerNum, "walk-action-api-missing")
    end

    local walk = ISWalkToTimedAction:new(player, target)
    if not walk or type(walk.setOnComplete) ~= "function" then
        return fallbackToNative(worldobjects, light, playerNum, "walk-completion-api-missing")
    end
    local originalStop = walk.stop
    if type(originalStop) == "function" then
        walk.stop = function(self)
            trace("route", "result=stopped reason=path-failed-or-cancelled target="
                .. squarePosition(target))
            return originalStop(self)
        end
    end
    walk:setOnComplete(onWalkComplete, player, light)
    ISTimedActionQueue.add(walk)
    trace("route", "result=queued target=" .. squarePosition(target) .. " mode=" .. reason)
end

local function isSwitch(object)
    return object ~= nil and type(instanceof) == "function"
        and instanceof(object, "IsoLightSwitch")
end

local function switchAction(action)
    if not action or type(action.args) ~= "table" then return nil end
    if nativeToggleLight and action.fn == nativeToggleLight and isSwitch(action.args[2]) then
        return "direct", 1
    end
    if getUpHandler and action.fn == getUpHandler
        and action.args[2] == nativeToggleLight and isSwitch(action.args[4]) then
        return "get-up", 2
    end
    return nil
end

if type(originalRun) == "function" and nativeToggleLight then
    viewpoint.run = function(player, index, side)
        local action = viewpoint.actions and viewpoint.actions[index]
        local mode, slot = switchAction(action)
        if not mode then return originalRun(player, index, side) end

        local oldFunction = action.fn
        local oldCallback
        if mode == "direct" then
            action.fn = toggleFromViewpoint
        else
            oldCallback = action.args[slot]
            action.args[slot] = toggleFromViewpoint
        end

        local ok, result = pcall(originalRun, player, index, side)
        if mode == "direct" then
            action.fn = oldFunction
        else
            action.args[slot] = oldCallback
        end
        if not ok then error(result) end
        return result
    end
    trace("install", "result=ready method=ViewpointInteract.run maxLines=" .. MAX_TRACE_LINES)
else
    trace("install", "result=fallback reason=Viewpoint-or-native-switch-handler-missing")
end
