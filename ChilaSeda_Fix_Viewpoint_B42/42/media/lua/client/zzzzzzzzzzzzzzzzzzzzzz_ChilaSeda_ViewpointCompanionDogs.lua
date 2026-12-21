local TAG = "[ChilaSeda_ViewpointCompanionDogs] "
if ChilaSedaViewpointCompanionDogsTraceEnabled == nil then
    ChilaSedaViewpointCompanionDogsTraceEnabled = true
end
local MAX_TRACE_LINES = 16
local traceCount = 0

local function trace(message)
    if ChilaSedaDiagnosticTraceFocusMode == true then return end
    if ChilaSedaViewpointCompanionDogsTraceEnabled == true and traceCount < MAX_TRACE_LINES then
        traceCount = traceCount + 1
        print(TAG .. message)
    end
end

local function pack(...)
    return { n = select("#", ...), ... }
end

local function isCompanionDog(animal)
    local companionDogs = CompanionDogs
    if type(companionDogs) ~= "table" or type(companionDogs.isDog) ~= "function" then
        return false
    end
    local ok, result = pcall(companionDogs.isDog, animal)
    return ok and result == true
end

local function collectCompanionDogs(worldobjects)
    local dogs, seen = {}, {}
    if type(worldobjects) ~= "table" then return dogs end
    for _, object in ipairs(worldobjects) do
        if not seen[object] and isCompanionDog(object) then
            seen[object] = true
            dogs[#dogs + 1] = object
        end
    end
    return dogs
end

local function install()
    local interact = ViewpointInteract
    if type(interact) ~= "table" or type(interact.build) ~= "function" then
        trace("install-fallback=waiting-for-ViewpointInteract.build")
        return false
    end
    if interact.ChilaSedaCompanionDogMenuInstalled then return true end

    local originalBuild = interact.build
    interact.build = function(playerNum, worldobjects, square, ...)
        local results = pack(originalBuild(playerNum, worldobjects, square, ...))
        local context = results[2]
        local dogs = results[1] == true and collectCompanionDogs(worldobjects) or {}
        if #dogs > 0 and type(context) == "table" and type(triggerEvent) == "function" then
            local ok, err = pcall(triggerEvent, "OnClickedAnimalForContext", playerNum, context, dogs, false)
            trace("event=OnClickedAnimalForContext result=" .. (ok and "dispatched" or "failed")
                .. " dogs=" .. tostring(#dogs)
                .. (ok and "" or " reason=" .. tostring(err)))
        elseif #dogs > 0 then
            trace("event=OnClickedAnimalForContext result=skipped dogs=" .. tostring(#dogs)
                .. " reason=" .. (type(context) ~= "table" and "context-unavailable" or "event-unavailable"))
        end
        return unpack(results, 1, results.n)
    end
    interact.ChilaSedaCompanionDogMenuInstalled = true
    trace("install=result=wrapped target=ViewpointInteract.build")
    return true
end

install()
if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
    Events.OnGameStart.Add(install)
end
