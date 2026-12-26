HorseboxParkingBrake = HorseboxParkingBrake or {}

local TRACE_ENABLED = true
local TRACE_LIMIT = 16
local PARKING_BRAKING_FORCE = 25
local traceCount = 0
local lastState = setmetatable({}, { __mode = "k" })
local originalBrakingForce = setmetatable({}, { __mode = "k" })
local tickCount = 0

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print("[ChilaSeda_HorseboxParkingBrake] " .. tostring(message))
end

local function call(object, method, ...)
    if object == nil then return false, nil end
    -- Kahlua can throw while indexing an unexposed Java method on userdata,
    -- before the method invocation itself reaches pcall. Keep that lookup safe
    -- so optional controller methods can fall through to BaseVehicle methods.
    local okLookup, fn = pcall(function() return object[method] end)
    if not okLookup or type(fn) ~= "function" then return false, nil end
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

local function restoreBrakingForce(vehicle)
    local originalForce = originalBrakingForce[vehicle]
    if originalForce == nil then return true end

    local okCurrent, currentForce = call(vehicle, "getBrakingForce")
    local restored = okCurrent
    if okCurrent and currentForce == PARKING_BRAKING_FORCE then
        restored = call(vehicle, "setBrakingForce", originalForce)
    end
    originalBrakingForce[vehicle] = nil
    return restored
end

function HorseboxParkingBrake.updateVehicle(vehicle)
    local shouldBrake, reason = HorseboxParkingBrake.evaluate(vehicle)
    local previous = lastState[vehicle]
    if shouldBrake then
        if originalBrakingForce[vehicle] == nil then
            local okForce, brakingForce = call(vehicle, "getBrakingForce")
            if okForce and type(brakingForce) == "number" then
                originalBrakingForce[vehicle] = brakingForce
            end
        end
        local okStrength = false
        if originalBrakingForce[vehicle] ~= nil then
            okStrength = call(vehicle, "setBrakingForce", PARKING_BRAKING_FORCE)
        end
        if not okStrength then
            reason = "braking-force-unavailable"
        end
        local okBrake
        if reason == "unattached" then
            -- setForceBrake only refreshes a timestamp for CarController's next
            -- control update. With no tow vehicle, park() sends the brake force
            -- directly to Bullet and clears stale throttle/control state.
            local okController, controller = call(vehicle, "getController")
            if okController and controller then
                okBrake = call(controller, "park")
                if okBrake then reason = "unattached-controller-park" end
            end
            if not okBrake then
                okBrake = call(vehicle, "setForceBrake")
                if okBrake then reason = "unattached-force-brake-fallback" end
            end
        else
            okBrake = call(vehicle, "setForceBrake")
        end
        if not okBrake then
            if reason ~= "unattached" then
                reason = "force-brake-unavailable"
            end
            shouldBrake = false
            restoreBrakingForce(vehicle)
        end
    else
        if not restoreBrakingForce(vehicle) then
            reason = "braking-force-restore-failed"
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
