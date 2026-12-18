require "Foraging/forageSystem"

local TRACE_ENABLED = true
local TRACE_LIMIT = 12
local traceCount = 0

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print("[ChilaSeda_WayMoreCarsForageGuard] " .. tostring(message))
end

local system = forageSystem
if not (system and type(system.processEntries) == "function") then
    trace("fallback=processEntries-unavailable")
    return
end

if system.__chilasedaWayMoreCarsForageGuard then
    trace("fallback=already-installed")
    return
end

local originalProcessEntries = system.processEntries
local function isNumber(value)
    return type(value) == "number" and value == value and value ~= math.huge and value ~= -math.huge
end

local function copyTable(source)
    local result = {}
    if type(source) == "table" then
        for key, value in pairs(source) do result[key] = value end
    end
    return result
end

system.processEntries = function(zoneName, lootTable, ...)
    if type(lootTable) ~= "table" then
        trace("fallback=loot-table-not-table zone=" .. tostring(zoneName) .. " type=" .. type(lootTable))
        return originalProcessEntries(zoneName, lootTable, ...)
    end

    local month = getGameTime():getMonth() + 1
    local sanitizedLoot = nil
    local badCount = 0
    for name, entry in pairs(lootTable) do
        local def = type(entry) == "table" and entry.definition or nil
        local zones = type(def) == "table" and def.zones or nil
        local validMonths = type(def) == "table" and def.validMonths or nil
        local badFields = {}
        if type(zones) ~= "table" or not isNumber(zones[zoneName]) then badFields[#badFields + 1] = "zone" end
        if type(validMonths) ~= "table" or not isNumber(validMonths[month]) then badFields[#badFields + 1] = "month" end
        for _, field in ipairs({ "rainChance", "hasRainedChance", "snowChance", "dayChance", "nightChance" }) do
            if not isNumber(type(def) == "table" and def[field] or nil) then badFields[#badFields + 1] = field end
        end

        if #badFields > 0 then
            if not sanitizedLoot then sanitizedLoot = copyTable(lootTable) end
            local safeEntry = copyTable(entry)
            local safeDef = copyTable(def)
            safeDef.zones = copyTable(zones)
            safeDef.validMonths = copyTable(validMonths)
            if not isNumber(safeDef.zones[zoneName]) then safeDef.zones[zoneName] = 0 end
            if not isNumber(safeDef.validMonths[month]) then safeDef.validMonths[month] = 0 end
            for _, field in ipairs({ "rainChance", "hasRainedChance", "snowChance", "dayChance", "nightChance" }) do
                if not isNumber(safeDef[field]) then safeDef[field] = 0 end
            end
            safeEntry.definition = safeDef
            sanitizedLoot[name] = safeEntry
            badCount = badCount + 1
            trace("entry-sanitized zone=" .. tostring(zoneName) .. " entry=" .. tostring(name)
                .. " fields=" .. table.concat(badFields, ","))
        end
    end

    if sanitizedLoot then
        trace("fallback=neutralized-invalid-forage-values zone=" .. tostring(zoneName) .. " entries=" .. tostring(badCount))
        return originalProcessEntries(zoneName, sanitizedLoot, ...)
    end
    return originalProcessEntries(zoneName, lootTable, ...)
end

system.__chilasedaWayMoreCarsForageGuard = true
trace("installed; invalid forage weights use zero/neutral chance for affected entry")
