local TAG = "[ChilaSeda_ViewpointCompanionDogHudToggle] "
if ChilaSedaViewpointCompanionDogHudToggleTraceEnabled == nil then
    ChilaSedaViewpointCompanionDogHudToggleTraceEnabled = true
end
local MAX_TRACE_LINES = 16
local traceCount = 0

local function trace(message)
    if ChilaSedaDiagnosticTraceFocusMode == true then return end
    if ChilaSedaViewpointCompanionDogHudToggleTraceEnabled == true and traceCount < MAX_TRACE_LINES then
        traceCount = traceCount + 1
        print(TAG .. message)
    end
end

local function safeCall(object, method, ...)
    if not object or type(object[method]) ~= "function" then return false, nil end
    return pcall(object[method], object, ...)
end

local function shouldPrioritizeHudToggle(key)
    local core = type(getCore) == "function" and getCore() or nil
    if not core or not KeybindId or KeybindId.TOGGLE_UI == nil then return false end
    local keyOk, isToggleKey = safeCall(core, "isKey", KeybindId.TOGGLE_UI, key)
    if not keyOk or isToggleKey ~= true then return false end
    local tutorialOk, tutorial = safeCall(core, "isTutorial")
    if tutorialOk and tutorial == true then return false end

    local player = type(getSpecificPlayer) == "function" and getSpecificPlayer(0) or nil
    if not player then return false end
    local deadOk, dead = safeCall(player, "isDead")
    if deadOk and dead == true then return false end

    -- Toggle UI remains available while driving, even though vehicle interaction
    -- detection normally owns this key path.
    local vehicleStateOk, currentVehicle = safeCall(player, "getVehicle")
    if vehicleStateOk and currentVehicle then return true end

    local vehicleMenu = ISVehicleMenu
    if type(vehicleMenu) ~= "table" or type(vehicleMenu.getVehicleToInteractWith) ~= "function" then
        return false
    end
    local vehicleOk, vehicle = pcall(vehicleMenu.getVehicleToInteractWith, player)
    if not vehicleOk or vehicle then return false end

    local animalMenu = AnimalContextMenu
    if type(animalMenu) ~= "table" or type(animalMenu.getAnimalToInteractWith) ~= "function" then
        return false
    end
    local animalOk, animal = pcall(animalMenu.getAnimalToInteractWith, player)
    if not animalOk or not animal then return false end

    local companionDogs = CompanionDogs
    if type(companionDogs) ~= "table" or type(companionDogs.isDog) ~= "function" then return false end
    local dogOk, isDog = pcall(companionDogs.isDog, animal)
    return dogOk and isDog == true
end

local function install()
    if type(ISUIHandler) ~= "table" or type(ISUIHandler.onKeyStartPressed) ~= "function"
            or type(ISUIHandler.onKeyPressed) ~= "function" then
        trace("install-fallback=ISUIHandler-callback-unavailable")
        return false
    end
    local startEvent = Events and Events.OnKeyStartPressed
    local pressedEvent = Events and Events.OnKeyPressed
    if not startEvent or type(startEvent.Add) ~= "function" or type(startEvent.Remove) ~= "function"
            or not pressedEvent or type(pressedEvent.Add) ~= "function" or type(pressedEvent.Remove) ~= "function" then
        trace("install-fallback=key-event-remove-unavailable")
        return false
    end
    if ISUIHandler.ChilaSedaCompanionDogHudToggleInstalled then return true end

    local originalStart = ISUIHandler.onKeyStartPressed
    local originalPressed = ISUIHandler.onKeyPressed
    local wrappedStart = function(key, ...)
        if shouldPrioritizeHudToggle(key) then
            trace("event=OnKeyStartPressed result=suppressed-animal-radial reason=toggle-ui-dog")
            return
        end
        return originalStart(key, ...)
    end
    local wrappedPressed = function(key, ...)
        if shouldPrioritizeHudToggle(key) then
            ISUIHandler.toggleUI()
            trace("event=OnKeyPressed result=toggled-ui reason=companion-dog-nearby")
            return
        end
        return originalPressed(key, ...)
    end

    startEvent.Remove(originalStart)
    pressedEvent.Remove(originalPressed)
    ISUIHandler.onKeyStartPressed = wrappedStart
    ISUIHandler.onKeyPressed = wrappedPressed
    startEvent.Add(wrappedStart)
    pressedEvent.Add(wrappedPressed)
    ISUIHandler.ChilaSedaCompanionDogHudToggleInstalled = true
    trace("install=result=wrapped-vanilla-key-handlers")
    return true
end

if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
    Events.OnGameStart.Add(install)
else
    trace("install-fallback=OnGameStart-unavailable")
end
