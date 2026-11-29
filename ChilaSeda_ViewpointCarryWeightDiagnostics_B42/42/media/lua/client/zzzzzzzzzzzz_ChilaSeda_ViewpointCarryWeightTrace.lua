local TAG = "[ChilaSeda_ViewpointCarryWeight] "
local MAX_TRACE_LINES = 512
local KEY_SAMPLE_INTERVAL = 30
local MAX_PLAYER_UPDATES = 108000
local NATIVE_UI_READ_INTERVAL = 300
local NATIVE_UI_RESTACK_SAMPLE_INTERVAL = 60
local MAX_CONTAINER_DEPTH = 16
local WEIGHT_DELTA_EPSILON = 0.005
local EVENT_LINE_LIMITS = {
    ["native-inventory-read"] = 8,
    ["native-inventory-restack"] = 4,
    ["zero-key-check"] = 8,
    ["zero-key-apply"] = 16,
    ["zero-key-container-apply"] = 8,
    ["viewpoint-state"] = 16,
    ["view-mode"] = 128,
    ["heavy-load"] = 128,
    ["inventory-weight"] = 128,
    ["key-weight"] = 16,
}
local TRACE_ENABLED = rawget(_G, "ChilaSedaViewpointCarryWeightTraceEnabled") ~= false
local traceLines = 0
local eventLines = {}
local updateCount = 0
local nativeUiReadCount = 0
local nativeUiRestackCount = 0
local nonLocalSkipTraced = false
local apiFallbackTraced = false
local state = { player = nil, level = nil, inventoryWeight = nil, maxWeight = nil, keys = nil, viewpoint = nil }
local viewpointViewClass = nil
local viewpointFixedTickClass = nil
local unpackValues = unpack or (table and table.unpack)
local numberText

if rawget(_G, "ChilaSedaViewpointCarryWeightTraceLoaded") then return end
ChilaSedaViewpointCarryWeightTraceLoaded = true

local function trace(eventName, detail)
    if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
    local eventLimit = EVENT_LINE_LIMITS[eventName]
    local eventCount = eventLines[eventName] or 0
    if eventLimit and eventCount >= eventLimit then return end
    traceLines = traceLines + 1
    eventLines[eventName] = eventCount + 1
    if type(print) == "function" then
        pcall(print, TAG .. "event=" .. tostring(eventName) .. " " .. tostring(detail))
    end
end

local function bindClass(name)
    if not luajava or type(luajava.bindClass) ~= "function" then return nil end
    local ok, value = pcall(luajava.bindClass, name)
    if ok then return value end
    return nil
end

local function readStaticField(class, fieldName)
    if not class then return nil end
    local ok, value = pcall(function() return class[fieldName] end)
    if ok then return value end
    return nil
end

local function callStatic(class, methodName)
    if not class then return nil end
    local okMethod, method = pcall(function() return class[methodName] end)
    if not okMethod or type(method) ~= "function" then return nil end
    local okValue, value = pcall(method)
    if okValue then return value end
    return nil
end

local function boolText(value)
    if value == true then return "true" end
    if value == false then return "false" end
    return "na"
end

local function viewpointMode()
    local api = rawget(_G, "Viewpoint")
    local loot = api and api.Loot
    local isOn = loot and loot.viewOn
    if type(isOn) ~= "function" then return "na" end
    local ok, value = pcall(isOn)
    if not ok or type(value) ~= "boolean" then return "na" end
    return value and "viewpoint" or "isometric"
end

local function viewpointSnapshot(mode)
    return "mode=" .. tostring(mode or viewpointMode())
        .. " viewEnabled=" .. boolText(readStaticField(viewpointViewClass, "enabled"))
        .. " thirdPerson=" .. boolText(readStaticField(viewpointViewClass, "thirdPerson"))
        .. " fixedTick=" .. boolText(callStatic(viewpointFixedTickClass, "running"))
        .. " fixedUpdating=" .. boolText(callStatic(viewpointFixedTickClass, "updating"))
        .. " fixedMultiplier=" .. numberText(callStatic(viewpointFixedTickClass, "multiplier"))
end

local function packValues(...)
    return { n = select("#", ...), ... }
end

local function unpackPacked(values)
    if type(unpackValues) == "function" then
        return unpackValues(values, 1, values.n)
    end
    return values[1], values[2], values[3]
end

numberText = function(value)
    if type(value) ~= "number" then return "na" end
    return string.format("%.3f", value)
end

local function callNumber(object, methodName)
    if not object then return nil end
    local okMethod, method = pcall(function() return object[methodName] end)
    if not okMethod or type(method) ~= "function" then return nil end
    local okValue, value = pcall(method, object)
    if okValue and type(value) == "number" then return value end
    return nil
end

local function heavyLoadLevel(player)
    if not player then return nil end
    local moodleTypes = MoodleType
    local heavyLoadType = moodleTypes and moodleTypes.HEAVY_LOAD
    if heavyLoadType == nil then return nil end
    local okMoodles, moodles = pcall(function() return player:getMoodles() end)
    if not okMoodles or not moodles then return nil end
    local okGetter, getter = pcall(function() return moodles.getMoodleLevel end)
    if not okGetter or type(getter) ~= "function" then return nil end
    local okLevel, level = pcall(getter, moodles, heavyLoadType)
    if okLevel and type(level) == "number" then return level end
    return nil
end

local function newKeyTotals()
    return {
        key1 = { count = 0, actualWeight = 0, weight = 0, customCount = 0 },
        carKey = { count = 0, actualWeight = 0, weight = 0, customCount = 0 },
    }
end

local function addKey(totals, item, fullType)
    local row = fullType == "Base.Key1" and totals.key1
        or fullType == "Base.CarKey" and totals.carKey or nil
    if not row then return end
    row.count = row.count + 1
    local okActual, actualWeight = pcall(function() return item:getActualWeight() end)
    if okActual and type(actualWeight) == "number" then
        row.actualWeight = row.actualWeight + actualWeight
    else
        row.incomplete = true
    end
    local okWeight, weight = pcall(function() return item:getWeight() end)
    if okWeight and type(weight) == "number" then
        row.weight = row.weight + weight
    else
        row.incomplete = true
    end
    local okCustom, customWeight = pcall(function() return item:isCustomWeight() end)
    if okCustom and type(customWeight) == "boolean" then
        if customWeight then row.customCount = row.customCount + 1 end
    else
        row.incomplete = true
    end
end

local function scanContainer(container, totals, visited, depth)
    if not container or depth > MAX_CONTAINER_DEPTH or visited[container] then return true end
    visited[container] = true
    local okItems, items = pcall(function() return container:getItems() end)
    if not okItems or not items then return false end
    local okSize, size = pcall(function() return items:size() end)
    if not okSize or type(size) ~= "number" then return false end

    for index = 0, size - 1 do
        local okItem, item = pcall(function() return items:get(index) end)
        if okItem and item then
            local okType, fullType = pcall(function() return item:getFullType() end)
            if okType and type(fullType) == "string" then addKey(totals, item, fullType) end

            local okKeyMethod, getKeys = pcall(function() return item.getKeys end)
            if okKeyMethod and type(getKeys) == "function" then
                local okKeys, keys = pcall(getKeys, item)
                if not okKeys then return false end
                if keys then
                    local okSize, keyCount = pcall(function() return keys:size() end)
                    if not okSize or type(keyCount) ~= "number" then return false end
                    for keyIndex = 0, keyCount - 1 do
                        local okKey, key = pcall(function() return keys:get(keyIndex) end)
                        if not okKey then return false end
                        if key then
                            local okKeyType, keyFullType = pcall(function() return key:getFullType() end)
                            if okKeyType and type(keyFullType) == "string" then
                                addKey(totals, key, keyFullType)
                            end
                        end
                    end
                end
            end

            -- Only call getInventory on item classes that expose that API.
            local okMethod, getInventory = pcall(function() return item.getInventory end)
            if okMethod and type(getInventory) == "function" then
                local okNested, nested = pcall(getInventory, item)
                if okNested and nested and not scanContainer(nested, totals, visited, depth + 1) then
                    return false
                end
            end
        end
    end
    return true
end

local function keyTotals(player)
    local totals = newKeyTotals()
    local okInventory, inventory = pcall(function() return player:getInventory() end)
    if not okInventory or not inventory then return totals, false end
    local complete = scanContainer(inventory, totals, {}, 0)
    return totals, complete
end

local function keyTotalsForContainer(container)
    local totals = newKeyTotals()
    local complete = scanContainer(container, totals, {}, 0)
    return totals, complete
end

local function keyText(keys)
    if not keys then return "unavailable" end
    return "Base.Key1=" .. tostring(keys.key1.count)
        .. "/actual=" .. numberText(keys.key1.actualWeight)
        .. "/weight=" .. numberText(keys.key1.weight)
        .. "/custom=" .. tostring(keys.key1.customCount) .. "/" .. tostring(keys.key1.count)
        .. ",Base.CarKey=" .. tostring(keys.carKey.count)
        .. "/actual=" .. numberText(keys.carKey.actualWeight)
        .. "/weight=" .. numberText(keys.carKey.weight)
        .. "/custom=" .. tostring(keys.carKey.customCount) .. "/" .. tostring(keys.carKey.count)
end

local function keysDiffer(left, right)
    if not left or not right then return true end
    return left.key1.count ~= right.key1.count
        or left.carKey.count ~= right.carKey.count
        or math.abs(left.key1.actualWeight - right.key1.actualWeight) >= 0.0005
        or math.abs(left.key1.weight - right.key1.weight) >= 0.0005
        or left.key1.customCount ~= right.key1.customCount
        or math.abs(left.carKey.actualWeight - right.carKey.actualWeight) >= 0.0005
        or math.abs(left.carKey.weight - right.carKey.weight) >= 0.0005
        or left.carKey.customCount ~= right.carKey.customCount
end

local function localPlayerFor(eventPlayer)
    if not eventPlayer or type(getSpecificPlayer) ~= "function" then return nil end
    local ok, player = pcall(getSpecificPlayer, 0)
    if ok and player == eventPlayer then return player end
    return nil
end

local function installNativeInventoryReadTrace()
    if not TRACE_ENABLED then return end
    local data = rawget(_G, "ViewpointInvData")
    if not data or type(data.load) ~= "function" or data.__ChilaSedaCarryWeightReadTrace then
        return
    end

    local originalLoad = data.load
    local lastWeight, lastCapacity
    data.load = function(section, player, ...)
        local values = packValues(originalLoad(section, player, ...))
        if TRACE_ENABLED and traceLines < MAX_TRACE_LINES and section and section.main
                and localPlayerFor(player) then
            nativeUiReadCount = nativeUiReadCount + 1
            local weight, capacity = values[1], values[2]
            local changed = weight ~= lastWeight or capacity ~= lastCapacity
            if nativeUiReadCount == 1 or changed
                    or nativeUiReadCount % NATIVE_UI_READ_INTERVAL == 0 then
                local screen = rawget(_G, "ViewpointInvScreen")
                local screenUp = screen and type(screen.isUp) == "function"
                    and screen.isUp() == true
                trace("native-inventory-read", "calls=" .. tostring(nativeUiReadCount)
                    .. " ui=" .. (screenUp and "up" or "down")
                    .. " inventory=" .. numberText(weight) .. "/" .. numberText(capacity)
                    .. " " .. viewpointSnapshot())
            end
            lastWeight, lastCapacity = weight, capacity
        end
        return unpackPacked(values)
    end

    local originalRestack = data.restack
    if type(originalRestack) == "function" then
        data.restack = function(sections, player, every, ...)
            local isMainInventory = false
            if type(sections) == "table" then
                for _, section in ipairs(sections) do
                    if section and section.main then
                        isMainInventory = true
                        break
                    end
                end
            end
            local values = packValues(originalRestack(sections, player, every, ...))
            if TRACE_ENABLED and traceLines < MAX_TRACE_LINES and isMainInventory
                    and localPlayerFor(player) then
                nativeUiRestackCount = nativeUiRestackCount + 1
                if nativeUiRestackCount == 1
                        or nativeUiRestackCount % NATIVE_UI_RESTACK_SAMPLE_INTERVAL == 0 then
                    trace("native-inventory-restack", "calls=" .. tostring(nativeUiRestackCount)
                        .. " every=" .. boolText(every)
                        .. " sections=" .. tostring(#sections)
                        .. " " .. viewpointSnapshot())
                end
            end
            return unpackPacked(values)
        end
    end
    data.__ChilaSedaCarryWeightReadTrace = true
    trace("native-inventory", "result=wrapped ViewpointInvData.load for local-player main inventory")
end

local function installZeroWeightHooks()
    if not TRACE_ENABLED then return end
    local module = rawget(_G, "ZWKOnDemand")
    if type(module) ~= "table" or module.__ChilaSedaViewpointTraceInstalled then return end

    local playerGetter = rawget(_G, "getSpecificPlayer")
    if type(playerGetter) ~= "function" then return end
    local okPlayer, localPlayer = pcall(playerGetter, 0)
    if not okPlayer or not localPlayer then return end

    local wrapped = {}
    local function wrap(methodName, eventName, captureBefore)
        local original = module[methodName]
        if type(original) ~= "function" then return end
        module[methodName] = function(player, ...)
            if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES or not localPlayerFor(player) then
                return original(player, ...)
            end
            local beforeKeys
            if captureBefore then beforeKeys = keyTotals(player) end
            local results = packValues(original(player, ...))
            local afterKeys, complete = keyTotals(player)
            local weight = callNumber(player, "getInventoryWeight")
            local capacity = callNumber(player, "getMaxWeight")
            local level = heavyLoadLevel(player)
            trace(eventName, "method=" .. methodName
                .. " update=" .. tostring(updateCount)
                .. (methodName == "GetPlayerInventoryFingerprint"
                    and " fingerprint=" .. tostring(results[1]) or "")
                .. (beforeKeys and " before=" .. keyText(beforeKeys) or "")
                .. " after=" .. keyText(afterKeys)
                .. " inventory=" .. numberText(weight) .. "/" .. numberText(capacity)
                .. " heavyLoad=" .. tostring(level or "na")
                .. " keyScan=" .. (complete and "complete" or "partial")
                .. " " .. viewpointSnapshot())
            return unpackPacked(results)
        end
        wrapped[#wrapped + 1] = methodName
    end

    wrap("GetPlayerInventoryFingerprint", "zero-key-check", false)
    wrap("ProcessPlayer", "zero-key-apply", true)
    wrap("ProcessPlayerAndGetFingerprint", "zero-key-apply", true)

    local directContainer = module.ProcessDirectContainer
    if type(directContainer) == "function" then
        module.ProcessDirectContainer = function(container, ...)
            if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then
                return directContainer(container, ...)
            end
            local beforeKeys, beforeComplete = keyTotalsForContainer(container)
            local results = packValues(directContainer(container, ...))
            local afterKeys, afterComplete = keyTotalsForContainer(container)
            local inPlayerInventory = "na"
            local playerGetter = rawget(_G, "getSpecificPlayer")
            if type(playerGetter) == "function" then
                local okPlayer, player = pcall(playerGetter, 0)
                if okPlayer and player and container then
                    local okCheck, result = pcall(function()
                        return container:isInCharacterInventory(player)
                    end)
                    if okCheck then inPlayerInventory = boolText(result) end
                end
            end
            trace("zero-key-container-apply", "update=" .. tostring(updateCount)
                .. " changed=" .. tostring(results[1] or 0)
                .. " inPlayerInventory=" .. inPlayerInventory
                .. " before=" .. keyText(beforeKeys) .. " after=" .. keyText(afterKeys)
                .. " keyScan=" .. (beforeComplete and afterComplete and "complete" or "partial")
                .. " " .. viewpointSnapshot())
            return unpackPacked(results)
        end
        wrapped[#wrapped + 1] = "ProcessDirectContainer"
    end
    module.__ChilaSedaViewpointTraceInstalled = true
    trace("zero-key-hooks", "result=wrapped methods=" .. table.concat(wrapped, ",")
        .. " lightInterval=" .. tostring(module.CLIENT_LIGHT_CHECK_INTERVAL or "na")
        .. " forceInterval=" .. tostring(module.CLIENT_FORCE_SCAN_INTERVAL or "na"))
end

local function onPlayerUpdate(eventPlayer)
    if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
    local player = localPlayerFor(eventPlayer)
    if not player then
        if not nonLocalSkipTraced then
            nonLocalSkipTraced = true
            trace("player", "result=skipped reason=event-is-not-local-player")
        end
        return
    end

    updateCount = updateCount + 1
    if updateCount >= MAX_PLAYER_UPDATES then
        trace("stop", "reason=player-update-limit updates=" .. tostring(updateCount))
        TRACE_ENABLED = false
        return
    end
    installNativeInventoryReadTrace()
    installZeroWeightHooks()

    local level = heavyLoadLevel(player)
    local inventoryWeight = callNumber(player, "getInventoryWeight")
    local maxWeight = callNumber(player, "getMaxWeight")
    local shouldSampleKeys = state.player ~= player or updateCount % KEY_SAMPLE_INTERVAL == 0
    local levelChanged = state.player == player and state.level ~= nil
        and level ~= nil and state.level ~= level
    local keys = state.keys
    local keysComplete = true
    if shouldSampleKeys or levelChanged then
        keys, keysComplete = keyTotals(player)
    end

    local mode = viewpointMode()
    if mode ~= "na" and state.viewMode ~= mode then
        trace("view-mode", "player=0 updates=" .. tostring(updateCount)
            .. " before=" .. tostring(state.viewMode or "na") .. " after=" .. mode
            .. " heavyLoad=" .. tostring(level or "na")
            .. " inventory=" .. numberText(inventoryWeight) .. "/" .. numberText(maxWeight))
    end
    local viewpoint = state.viewpoint
    if shouldSampleKeys or state.player ~= player or levelChanged then
        viewpoint = viewpointSnapshot(mode)
        if state.viewpoint ~= nil and state.viewpoint ~= viewpoint then
            trace("viewpoint-state", "player=0 updates=" .. tostring(updateCount)
                .. " before=" .. state.viewpoint .. " after=" .. viewpoint)
        elseif state.viewpoint == nil then
            trace("viewpoint-state", "player=0 updates=" .. tostring(updateCount)
                .. " initial=" .. viewpoint)
        end
    end

    if not state.player or state.player ~= player then
        state.player = player
        state.level = level
        state.inventoryWeight = inventoryWeight
        state.maxWeight = maxWeight
        state.keys = keys
        state.viewpoint = viewpoint
        state.viewMode = mode
        trace("baseline", "player=0 heavyLoad=" .. tostring(level or "na")
            .. " inventory=" .. numberText(inventoryWeight) .. "/" .. numberText(maxWeight)
            .. " keys=" .. keyText(keys) .. " keyScan=" .. (keysComplete and "complete" or "partial")
            .. " " .. tostring(viewpoint or "viewpoint=unavailable"))
        if level == nil and not apiFallbackTraced then
            apiFallbackTraced = true
            trace("fallback", "reason=HEAVY_LOAD-level-unavailable")
        end
        return
    end

    if levelChanged then
        trace("heavy-load", "player=0 level=" .. tostring(state.level) .. "->" .. tostring(level)
            .. " updates=" .. tostring(updateCount) .. " mode=" .. mode
            .. " inventory=" .. numberText(inventoryWeight) .. "/" .. numberText(maxWeight)
            .. " keys=" .. keyText(keys) .. " keyScan=" .. (keysComplete and "complete" or "partial")
            .. " " .. tostring(viewpoint or "viewpoint=unavailable"))
    end

    if inventoryWeight ~= nil and state.inventoryWeight ~= nil
            and math.abs(inventoryWeight - state.inventoryWeight) >= WEIGHT_DELTA_EPSILON then
        trace("inventory-weight", "player=0 value=" .. numberText(state.inventoryWeight) .. "->"
            .. numberText(inventoryWeight) .. " max=" .. numberText(maxWeight)
            .. " heavyLoad=" .. tostring(level or "na")
            .. " updates=" .. tostring(updateCount) .. " mode=" .. mode
            .. " " .. tostring(viewpoint or "viewpoint=unavailable"))
    end

    if shouldSampleKeys and keysDiffer(state.keys, keys) then
        trace("key-weight", "player=0 before=" .. keyText(state.keys) .. " after=" .. keyText(keys)
            .. " inventory=" .. numberText(inventoryWeight) .. "/" .. numberText(maxWeight)
            .. " heavyLoad=" .. tostring(level or "na")
            .. " keyScan=" .. (keysComplete and "complete" or "partial")
            .. " " .. tostring(viewpoint or "viewpoint=unavailable"))
    end

    state.level = level
    state.viewMode = mode
    state.inventoryWeight = inventoryWeight
    state.maxWeight = maxWeight
    if shouldSampleKeys or levelChanged then state.keys = keys end
    if viewpoint ~= nil then state.viewpoint = viewpoint end
end

if TRACE_ENABLED then
    viewpointViewClass = bindClass("viewpoint.core.View")
    viewpointFixedTickClass = bindClass("viewpoint.game.FixedTick")
    local mode = viewpointMode()
    if mode ~= "na" then
        trace("viewpoint-api", "result=ready mode=" .. mode .. " source=Viewpoint.Loot.viewOn")
    else
        trace("viewpoint-api", "result=fallback reason=Viewpoint-Lua-API-unavailable")
    end
    if not viewpointViewClass or not viewpointFixedTickClass then
        trace("viewpoint-java-api", "result=fallback reason=luajava-bindClass-unavailable")
    end
    if Events and Events.OnPlayerUpdate and type(Events.OnPlayerUpdate.Add) == "function" then
        Events.OnPlayerUpdate.Add(onPlayerUpdate)
        trace("install", "result=ready keySampleUpdates=" .. tostring(KEY_SAMPLE_INTERVAL)
            .. " nativeUiReadInterval=" .. tostring(NATIVE_UI_READ_INTERVAL)
            .. " nativeUiRestackInterval=" .. tostring(NATIVE_UI_RESTACK_SAMPLE_INTERVAL)
            .. " maxLines=" .. tostring(MAX_TRACE_LINES))
    else
        trace("install", "result=fallback reason=OnPlayerUpdate-unavailable")
    end
end
