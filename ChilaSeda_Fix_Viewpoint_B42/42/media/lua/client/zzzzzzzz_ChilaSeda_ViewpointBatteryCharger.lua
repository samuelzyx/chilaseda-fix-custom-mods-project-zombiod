if ChilaSedaViewpointBatteryChargerTrace == nil then
    ChilaSedaViewpointBatteryChargerTrace = true
end

local MAX_TRACE_LINES = 24
local traceLines = 0

local function trace(event, details)
    if ChilaSedaViewpointBatteryChargerTrace ~= true or traceLines >= MAX_TRACE_LINES then return end
    traceLines = traceLines + 1
    print("[ChilaSeda_ViewpointBatteryCharger] event=" .. event .. " " .. (details or ""))
end

local function isCharger(object)
    if object == nil or type(instanceof) ~= "function" then return false end
    local ok, result = pcall(instanceof, object, "IsoCarBatteryCharger")
    return ok and result == true
end

local function objectSquare(object)
    if object == nil then return nil end
    local isSquare, squareResult = pcall(instanceof, object, "IsoGridSquare")
    if isSquare and squareResult then return object end
    local ok, square = pcall(function() return object:getSquare() end)
    return ok and square or nil
end

local function chargerOnSquare(square)
    if square == nil then return nil end
    local ok, objects = pcall(function() return square:getObjects() end)
    if not ok or objects == nil then return nil end
    local sizeOk, size = pcall(function() return objects:size() end)
    if not sizeOk or type(size) ~= "number" then return nil end
    for index = 0, size - 1 do
        local objectOk, object = pcall(function() return objects:get(index) end)
        if objectOk and isCharger(object) then return object end
    end
    return nil
end

local function findCharger(object)
    if isCharger(object) then return object, "direct" end
    local charger = chargerOnSquare(objectSquare(object))
    if charger then return charger, "same-square" end
    return nil, "unchanged"
end

local function install()
    local view = ViewpointInteract
    if type(view) ~= "table" or type(view.state) ~= "function" or type(view.harvest) ~= "function" then
        trace("install", "result=fallback reason=ViewpointInteract-unavailable")
        return
    end

    if not view.chilaBatteryChargerScopeInstalled then
        local originalState = view.state
        view.state = function(object, worldobjects, player, ...)
            local state = originalState(object, worldobjects, player, ...)
            if isCharger(object) and type(state) == "table" then
                state.everything = true
                trace("scope", "result=expanded target=charger")
            end
            return state
        end
        view.chilaBatteryChargerScopeInstalled = true
    end

    if not view.chilaBatteryChargerHarvestInstalled then
        local originalHarvest = view.harvest
        view.harvest = function(player, object, ...)
            local charger, route = findCharger(object)
            local target = charger or object
            local result = originalHarvest(player, target, ...)
            local labels = type(result) == "table" and result.labels or nil
            local actionCount = type(labels) == "table" and #labels or 0
            trace("menu", "route=" .. route .. " target=" .. (charger and "charger" or "other")
                .. " result=" .. (actionCount > 0 and "actions" or "empty")
                .. " actionCount=" .. tostring(actionCount))
            return result
        end
        view.chilaBatteryChargerHarvestInstalled = true
    end

    trace("install", "result=ready")
end

if Events and Events.OnGameBoot and Events.OnGameBoot.Add then
    Events.OnGameBoot.Add(install)
end
if Events and Events.OnGameStart and Events.OnGameStart.Add then
    Events.OnGameStart.Add(install)
end
