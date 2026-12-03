local WINDOW_STATE = ClimbThroughWindowState.instance()
local FENCE_STATE = ClimbOverFenceState.instance()
local TRACE_KEY = "ChilaSedaAnimalClimbGuardTraceEnabled"
local TRACE_LIMIT = 16
local traceLines = 0

if _G[TRACE_KEY] == nil then _G[TRACE_KEY] = true end

local function trace(message)
    if not _G[TRACE_KEY] or traceLines >= TRACE_LIMIT then return end
    traceLines = traceLines + 1
    print("[ChilaSeda_ZombieClimbMoodlesGuard] " .. message)
end

local function onAIStateChange(character, currentState)
    if currentState ~= WINDOW_STATE and currentState ~= FENCE_STATE then return end
    if not instanceof(character, "IsoZombie") then return end

    local okTarget, target = pcall(function() return character:getTarget() end)
    if not okTarget then
        trace("event=fallback reason=target-read-failed state=" .. tostring(currentState))
        return
    end
    if target == nil then return end

    local okMoodles, moodles = pcall(function() return target:getMoodles() end)
    if okMoodles and moodles ~= nil then return end

    local okClear = pcall(function() character:setTarget(nil) end)
    if okClear then
        local reason = okMoodles and "moodles-null" or "moodles-read-failed"
        trace("event=target-cleared reason=" .. reason .. " state=" .. tostring(currentState))
    else
        trace("event=fallback reason=target-clear-failed state=" .. tostring(currentState))
    end
end

Events.OnAIStateChange.Add(onAIStateChange)
trace("event=loaded result=ready")
