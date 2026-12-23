if ChilaSedaViewpointBatteryChargerTrace == nil then
    ChilaSedaViewpointBatteryChargerTrace = true
end

local MAX_TRACE_LINES = 24
local traceLines = 0
local scopeTraceReported = false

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

local function findCharger(object)
    if isCharger(object) then return object, "direct" end
    -- ViewpointInteract.harvest() passes the exact object under the reticle.
    -- Never replace a generator, floor object, or other selected target with
    -- a charger merely because they share a square or sit nearby.
    return nil, "unchanged"
end

local function newCapturedContext(playerNum, root)
    root = root or { submenus = {}, nextSubMenu = 0 }
    local context = { options = {}, numOptions = 1, player = playerNum, root = root }

    function context:addOption(name, target, onSelect, ...)
        local option = { name = name, target = target, onSelect = onSelect }
        local params = { ... }
        for index = 1, 10 do option["param" .. index] = params[index] end
        table.insert(self.options, option)
        self.numOptions = #self.options + 1
        return option
    end

    function context:addGetUpOption(name, target, onSelect, ...)
        return self:addOption(name, self, ISContextMenu.onGetUpAndThen, onSelect, target, ...)
    end

    function context:getNew()
        return newCapturedContext(playerNum, root)
    end

    function context:addSubMenu(option, submenu)
        root.nextSubMenu = root.nextSubMenu + 1
        submenu.subOptionNums = root.nextSubMenu
        root.submenus[root.nextSubMenu] = submenu
        option.subOption = root.nextSubMenu
    end

    function context:getSubMenu(id)
        return root.submenus[id]
    end

    function context:isEmpty()
        return self.numOptions == 1
    end

    function context:removeLastOption()
        if #self.options > 0 then
            table.remove(self.options)
            self.numOptions = #self.options + 1
        end
    end

    return context
end

local function buildVanillaChargerMenu(view, charger, player)
    local worldMenu = ISWorldObjectContextMenu
    if type(worldMenu) ~= "table" or type(worldMenu.handleCarBatteryCharger) ~= "function"
            or type(view.collect) ~= "function" or type(view.finish) ~= "function" then
        return nil, "vanilla-handler-unavailable"
    end

    local playerNum = player:getPlayerNum()
    local context = newCapturedContext(playerNum)
    local fetch = worldMenu.fetchVars
    if type(fetch) ~= "table" then return nil, "vanilla-fetch-unavailable" end
    local previousCharger = fetch.carBatteryCharger
    fetch.carBatteryCharger = charger
    local ok, err = pcall(worldMenu.handleCarBatteryCharger, false, context, { charger }, player,
        player:getInventory())
    fetch.carBatteryCharger = previousCharger
    if not ok then return nil, "vanilla-handler-error:" .. tostring(err) end

    local state = view.state(charger, { charger }, player)
    if type(state) ~= "table" then return nil, "viewpoint-state-unavailable" end
    state.everything = true
    local actions = {}
    view.collect(context, 0, nil, actions, state)
    for _, action in ipairs(actions) do action.name = view.label(action, state.title) end
    local result = view.finish(actions, state.title, state.seen or #actions,
        ViewpointInteractIcons.thing(charger))
    trace("menu-vanilla", "state=" .. (charger:getBattery() and "connected" or "empty")
        .. " result=" .. (#actions > 0 and "actions" or "empty")
        .. " actionCount=" .. tostring(#actions))
    return result
end

local function hideUnavailableActions(actions)
    if type(actions) ~= "table" then return 0 end
    local removed = 0
    for index = #actions, 1, -1 do
        local action = actions[index]
        if type(action) == "table" and action.enabled ~= true then
            table.remove(actions, index)
            removed = removed + 1
        end
    end
    return removed
end

local function install()
    local view = ViewpointInteract
    if type(view) ~= "table" or type(view.state) ~= "function" or type(view.harvest) ~= "function" then
        trace("install", "result=fallback reason=ViewpointInteract-unavailable")
        return
    end

    if type(view.finish) == "function" then
        if not view.chilaUnavailableActionFilterInstalled then
            local originalFinish = view.finish
            view.finish = function(actions, title, seen, thing, ...)
                local total = type(actions) == "table" and #actions or 0
                local hidden = hideUnavailableActions(actions)
                if hidden > 0 then
                    trace("unavailable-options", "result=hidden count=" .. tostring(hidden)
                        .. " remaining=" .. tostring(total - hidden))
                end
                return originalFinish(actions, title, seen, thing, ...)
            end
            view.chilaUnavailableActionFilterInstalled = true
            trace("availability-filter", "result=ready source=vanilla-enabled-state")
        end
    else
        trace("availability-filter", "result=fallback reason=finish-unavailable")
    end

    -- Vehicle menus use a private local finish() in Viewpoint_Interact.lua,
    -- so their disabled radial stand-ins never pass through view.finish.
    if type(view.harvestVehicle) == "function" and not view.chilaVehicleAvailabilityFilterInstalled then
        local originalHarvestVehicle = view.harvestVehicle
        view.harvestVehicle = function(player, vehicle, ...)
            local result = originalHarvestVehicle(player, vehicle, ...)
            if type(result) ~= "table" or type(view.actions) ~= "table" then
                trace("vehicle-unavailable-options", "result=fallback reason=vehicle-menu-state-unavailable")
                return result
            end

            local total = #view.actions
            local hidden = hideUnavailableActions(view.actions)
            if hidden == 0 then return result end
            trace("vehicle-unavailable-options", "result=hidden count=" .. tostring(hidden)
                .. " remaining=" .. tostring(total - hidden))

            if type(view.finish) ~= "function" then
                trace("vehicle-unavailable-options", "result=fallback reason=finish-unavailable")
                return result
            end
            return view.finish(view.actions, result.title, result.seen)
        end
        view.chilaVehicleAvailabilityFilterInstalled = true
        trace("availability-filter", "result=ready target=vehicle-radial")
    else
        trace("availability-filter", "result=fallback reason=vehicle-harvest-unavailable")
    end

    if not view.chilaBatteryChargerScopeInstalled then
        local originalState = view.state
        view.state = function(object, worldobjects, player, ...)
            local state = originalState(object, worldobjects, player, ...)
            if isCharger(object) and type(state) == "table" then
                state.everything = true
                if not scopeTraceReported then
                    scopeTraceReported = true
                    trace("scope", "result=expanded target=charger")
                end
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
            local ok, result = pcall(originalHarvest, player, target, ...)
            local labels = ok and type(result) == "table" and result.labels or nil
            local actionCount = type(labels) == "table" and #labels or 0
            if charger and actionCount == 0 then
                local nativeResult, reason = buildVanillaChargerMenu(view, charger, player)
                if nativeResult then
                    result = nativeResult
                    labels = result.labels
                    actionCount = type(labels) == "table" and #labels or 0
                else
                    trace("menu-vanilla", "result=fallback reason=" .. tostring(reason))
                end
            elseif not ok then
                error(result)
            end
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
