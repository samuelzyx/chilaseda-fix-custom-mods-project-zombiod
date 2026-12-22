-- Independent compatibility bridge for the B41 Workshop mod.
-- The copied legacy definitions also establish their own B42 table aliases,
-- since the observed script load order may run them before this bridge.

ChilaSedaMexicanArmoryB42TraceEnabled = true

local traceCount = 0
local traceLimit = 40

local function trace(message)
	if not ChilaSedaMexicanArmoryB42TraceEnabled or traceCount >= traceLimit then
		return
	end
	traceCount = traceCount + 1
	print("[ChilaSeda_MexicanMeleeAncientWepons_B42] " .. tostring(message))
end

local weaponItemIds = {
	"macuahitultdemano", "hachadesilex", "hachadecobre", "hachaobsidiana",
	"espadamacuahuitl", "cuchillotecpal", "lanzateputzopilli", "espadaezilacatzin",
	"lanzadenamor", "espadaderosita", "masodeplebeyo", "garrotedeguerrero",
	"cuauhololli", "bateconobsidiana", "bateconsilex", "armamaya",
}

local sharpenableWeaponIds = {
	macuahitultdemano = true,
	hachadesilex = true,
	hachadecobre = true,
	hachaobsidiana = true,
	espadamacuahuitl = true,
	cuchillotecpal = true,
	lanzateputzopilli = true,
	espadaezilacatzin = true,
	lanzadenamor = true,
	espadaderosita = true,
	armamaya = true,
}

local function itemHasTag(item, expectedTag)
	local ok, tags = pcall(function() return item:getTags() end)
	if not ok or not tags then return nil end
	local iteratorOk, iterator = pcall(function() return tags:iterator() end)
	if not iteratorOk or not iterator then return nil end
	while true do
		local hasNextOk, hasNext = pcall(function() return iterator:hasNext() end)
		if not hasNextOk then return nil end
		if not hasNext then return false end
		local nextOk, tag = pcall(function() return iterator:next() end)
		if not nextOk or not tag then return nil end
		local nameOk, name = pcall(function() return tag:toString() end)
		if nameOk and name == expectedTag then return true end
	end
end

local function auditWeaponItemTypes()
	local manager = ScriptManager and ScriptManager.instance
	if not manager or not ItemType or not ItemType.WEAPON then
		trace("weapon audit fallback=missing-script-manager-or-weapon-type")
		return
	end

	local valid = 0
	local invalid = {}
	local invalidModels = {}
	local sharpenableTagReady = true
	local sharpenableFound = 0
	local sharpenableMismatches = {}
	for _, id in ipairs(weaponItemIds) do
		local item = manager:FindItem("MexicanMeleeAncientWepons." .. id)
		if item and item:isItemType(ItemType.WEAPON) then
			valid = valid + 1
			local collisionOk, weaponLength, maxRange, minAngle = pcall(function()
				return item.weaponLength, item:getMaxRange(), item:getMinAngle()
			end)
			if collisionOk and type(weaponLength) == "number" and type(maxRange) == "number"
				and type(minAngle) == "number" then
				trace("weapon collision result=ready item=" .. id
					.. " weaponLength=" .. tostring(weaponLength)
					.. " maxRange=" .. tostring(maxRange)
					.. " minAngle=" .. tostring(minAngle))
			else
				trace("weapon collision fallback=script-properties-unavailable item=" .. id)
			end
			if sharpenableTagReady then
				local sharpenable = itemHasTag(item, "base:sharpenable")
				local expected = sharpenableWeaponIds[id] == true
				if sharpenable == nil then
					sharpenableTagReady = false
				elseif sharpenable == expected then
					if sharpenable then sharpenableFound = sharpenableFound + 1 end
				else
					sharpenableMismatches[#sharpenableMismatches + 1] = id
				end
			end
			local weaponSprite = item:getWeaponSprite()
			local weaponScript = weaponSprite and manager:getModelScript(weaponSprite)
			if weaponScript then
				local heldMesh = weaponScript:getMeshName()
				local heldTexture = weaponScript:getTextureName()
				local worldAttachment = weaponScript:getAttachmentById("world")
				local handAttachment = weaponScript:getAttachmentById("Bip01_Prop2")
				if heldMesh and heldTexture and worldAttachment and handAttachment then
					trace("weapon model result=ready item=" .. id
						.. " weaponSprite=" .. tostring(weaponSprite)
						.. " heldMesh=" .. tostring(heldMesh) .. " heldTexture=" .. tostring(heldTexture)
						.. " worldAttachment=ready handAttachment=ready groundSource=WeaponSprite")
				else
					invalidModels[#invalidModels + 1] = id .. "=incomplete-model-script"
					trace("weapon model fallback=incomplete-model-script item=" .. id
						.. " weaponSprite=" .. tostring(weaponSprite) .. " heldMesh=" .. tostring(heldMesh)
						.. " worldAttachment=" .. tostring(worldAttachment ~= nil)
						.. " handAttachment=" .. tostring(handAttachment ~= nil))
				end
			else
				invalidModels[#invalidModels + 1] = id .. "=missing-weapon-sprite-model"
				trace("weapon model fallback=missing-model-script item=" .. id
					.. " weaponSprite=" .. tostring(weaponSprite)
					.. " weaponScript=" .. tostring(weaponScript ~= nil))
			end
		else
			invalid[#invalid + 1] = id
		end
	end
	if valid == #weaponItemIds then
		trace("weapon audit result=ready itemType=base:weapon count=" .. tostring(valid))
	else
		trace("weapon audit fallback=invalid-item-type valid=" .. tostring(valid)
			.. " missing=" .. table.concat(invalid, ","))
	end
	if #invalidModels > 0 then
		trace("weapon model audit fallback=unresolved count=" .. tostring(#invalidModels)
			.. " items=" .. table.concat(invalidModels, ","))
	else
		trace("weapon model audit result=ready count=" .. tostring(valid))
	end
	if sharpenableTagReady and #sharpenableMismatches == 0 and sharpenableFound == 11 and valid == #weaponItemIds then
		trace("weapon sharpen audit result=ready eligible=11 blunt=5 tag=base:sharpenable")
	elseif not sharpenableTagReady then
		trace("weapon sharpen audit fallback=ItemScript.getTags-unavailable")
	else
		trace("weapon sharpen audit fallback=tag-mismatch eligible=" .. tostring(sharpenableFound)
			.. " mismatched=" .. table.concat(sharpenableMismatches, ","))
	end
end

if Events.OnGameBoot then
	Events.OnGameBoot.Add(auditWeaponItemTypes)
else
	trace("weapon audit fallback=OnGameBoot-unavailable")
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
