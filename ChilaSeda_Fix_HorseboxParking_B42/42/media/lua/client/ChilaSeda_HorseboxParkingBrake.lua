HorseboxParkingBrake = HorseboxParkingBrake or {}

local TRACE_ENABLED = true
local TRACE_LIMIT = 16
local traceCount = 0
local lastState = setmetatable({}, { __mode = "k" })
local tickCount = 0

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print("[ChilaSeda_HorseboxParkingBrake] " .. tostring(message))
end

local function call(object, method, ...)
    local fn = object and object[method]
    if type(fn) ~= "function" then return false, nil end
    local ok, value = pcall(fn, object, ...)
    return ok, value
end

function HorseboxParkingBrake.evaluate(vehicle)
    local okScript, scriptName = call(vehicle, "getScriptName")
    if not okScript or scriptName ~= "Base.Trailer_Horsebox" then
        return false, "not-horsebox"
    end

    local okPartner, partner = call(vehicle, "getTowingPartner")
    if not okPartner then return false, "partner-unavailable" end
    if not partner then return true, "unattached" end

    local okRunning, running = call(partner, "isEngineRunning")
    if not okRunning or type(running) ~= "boolean" then
        return false, "partner-engine-unavailable"
    end
    if running then return false, "tow-engine-running" end
    return true, "tow-engine-off"
end

function HorseboxParkingBrake.updateVehicle(vehicle)
    local shouldBrake, reason = HorseboxParkingBrake.evaluate(vehicle)
    local previous = lastState[vehicle]
    if shouldBrake then
        local okBrake = call(vehicle, "setForceBrake")
        if not okBrake then
            reason = "force-brake-unavailable"
            shouldBrake = false
        end
    end

    local state = shouldBrake and "applied" or "unbraked"
    if previous ~= state .. ":" .. reason then
        lastState[vehicle] = state .. ":" .. reason
        trace("result=" .. state .. " reason=" .. reason)
    end
    return shouldBrake, reason
end

function HorseboxParkingBrake.onTick()
    tickCount = tickCount + 1
    if tickCount % 4 ~= 0 then return end

    local okCell, cell = pcall(getCell)
    if not okCell or not cell then return end
    local okVehicles, vehicles = call(cell, "getVehicles")
    if not okVehicles or not vehicles then return end
    local okIterator, iterator = call(vehicles, "iterator")
    if not okIterator or not iterator then
        trace("result=fallback reason=vehicle-iterator-unavailable")
        return
    end

    while true do
        local okHasNext, hasNext = call(iterator, "hasNext")
        if not okHasNext or not hasNext then break end
        local okNext, vehicle = call(iterator, "next")
        if not okNext then
            trace("result=fallback reason=vehicle-iteration-failed")
            break
        end
        HorseboxParkingBrake.updateVehicle(vehicle)
    end
end

if Events and Events.OnTick then
    Events.OnTick.Add(HorseboxParkingBrake.onTick)
else
    trace("result=fallback reason=OnTick-unavailable")
end
