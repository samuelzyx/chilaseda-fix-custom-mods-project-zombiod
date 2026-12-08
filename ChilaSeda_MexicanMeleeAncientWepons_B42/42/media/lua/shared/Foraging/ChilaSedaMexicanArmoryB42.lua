-- Independent compatibility bridge for the B41 Workshop mod.
-- Keep this mod before MexicanMeleeAncientWepons via loadModBefore so the
-- legacy file can see the B42 backing tables it expects.

ChilaSedaMexicanArmoryB42TraceEnabled = false

local traceCount = 0
local traceLimit = 24

local function trace(message)
	if not ChilaSedaMexicanArmoryB42TraceEnabled or traceCount >= traceLimit then
		return
	end
	traceCount = traceCount + 1
	print("[ChilaSeda_MexicanMeleeAncientWepons_B42] " .. tostring(message))
end

require "Foraging/forageSystem"

local forage = forageSystem
if not forage then
	trace("fallback: B42 forageSystem missing; legacy forage aliases not installed")
	return
end

-- The Workshop Lua expects these B41 globals. Point them at B42's own tables
-- before its scripts load; no Workshop file or asset is copied or changed.
forageDefaultDefs = forage.defaultDefinitions
forageCategories = forage.categoryDefinitions
forageDefs = forage.forageDefinitions

if not forageDefaultDefs or not forageCategories or not forageDefs then
	trace("fallback: one or more B42 forage definition tables are unavailable")
else
	trace("bootstrap: legacy forage globals mapped to B42 tables")
end

local function normalizeZones(definition)
	if not definition then
		return 0
	end

	local zones = definition.zones or definition.zoneChance
	if not zones then
		return 0
	end

	definition.zones = zones
	definition.zoneChance = nil

	if zones.Nav and forage.zoneDefinitions and forage.zoneDefinitions.ForagingNav then
		zones.ForagingNav = zones.ForagingNav or zones.Nav
		zones.Nav = nil
	end

	local removed = 0
	if forage.zoneDefinitions then
		for zoneName in pairs(zones) do
			if not forage.zoneDefinitions[zoneName] then
				zones[zoneName] = nil
				removed = removed + 1
			end
		end
	end
	return removed
end

local function normalizeCategoryDefinitions(_forageSystem)
	local system = _forageSystem or forage
	local category = system.categoryDefinitions and system.categoryDefinitions.CraftStones
	if not category then
		trace("fallback: CraftStones definition was not supplied by the Workshop mod")
		return
	end

	local removed = normalizeZones(category)
	trace("forage category normalized; removed unsupported zones=" .. tostring(removed))
end

local function normalizeItemDefinitions(_forageSystem)
	local system = _forageSystem or forage
	local definitions = system.forageDefinitions
	local removed = 0
	if definitions then
		for _, definition in pairs(definitions) do
			if definition.categories then
				local usesCraftStones = false
				for _, categoryName in ipairs(definition.categories) do
					if categoryName == "CraftStones" then usesCraftStones = true end
				end
				if usesCraftStones then
					removed = removed + normalizeZones(definition)
				end
			end
		end
	end
	trace("forage items normalized; removed unsupported zones=" .. tostring(removed))
end

-- These hooks run during forageSystem.init after the Workshop files populate
-- the tables and before B42 converts them into runtime definitions.
if Events.preAddCatDefs then
	Events.preAddCatDefs.Add(normalizeCategoryDefinitions)
else
	trace("fallback: preAddCatDefs event unavailable")
end

if Events.preAddItemDefs then
	Events.preAddItemDefs.Add(normalizeItemDefinitions)
else
	trace("fallback: preAddItemDefs event unavailable")
end
