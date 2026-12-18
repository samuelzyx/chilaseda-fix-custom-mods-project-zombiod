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

local function auditWeaponItemTypes()
	local manager = ScriptManager and ScriptManager.instance
	if not manager or not ItemType or not ItemType.WEAPON then
		trace("weapon audit fallback=missing-script-manager-or-weapon-type")
		return
	end

	local valid = 0
	local invalid = {}
	local invalidModels = {}
	local sharpenableTag
	local sharpenableTagReady = false
	if luajava and type(luajava.bindClass) == "function" then
		local ok, itemTagClass = pcall(luajava.bindClass, "zombie.scripting.objects.ItemTag")
		if ok and itemTagClass then
			sharpenableTag = itemTagClass.SHARPENABLE
			sharpenableTagReady = sharpenableTag ~= nil
		end
	end
	local sharpenableFound = 0
	local sharpenableMismatches = {}
	for _, id in ipairs(weaponItemIds) do
		local item = manager:FindItem("MexicanMeleeAncientWepons." .. id)
		if item and item:isItemType(ItemType.WEAPON) then
			valid = valid + 1
			if sharpenableTagReady then
				local ok, sharpenable = pcall(function() return item:hasTag(sharpenableTag) end)
				local expected = sharpenableWeaponIds[id] == true
				if ok and sharpenable == expected then
					if sharpenable then sharpenableFound = sharpenableFound + 1 end
				else
					sharpenableMismatches[#sharpenableMismatches + 1] = id
				end
			end
			local worldModel = item:getWorldStaticModel()
			local weaponSprite = item:getWeaponSprite()
			local worldScript = worldModel and manager:getModelScript(worldModel)
			local weaponScript = weaponSprite and manager:getModelScript(weaponSprite)
			if worldScript and weaponScript then
				local worldMesh = worldScript:getMeshName()
				local worldTexture = worldScript:getTextureName()
				local heldMesh = weaponScript:getMeshName()
				local heldTexture = weaponScript:getTextureName()
				local worldAttachment = worldScript:getAttachmentById("world")
				local handAttachment = weaponScript:getAttachmentById("Bip01_Prop2")
				if worldMesh and worldTexture and heldMesh and heldTexture and worldAttachment and handAttachment then
					trace("weapon model result=ready item=" .. id .. " world=" .. tostring(worldModel)
						.. " worldMesh=" .. tostring(worldMesh) .. " worldTexture=" .. tostring(worldTexture)
						.. " weaponSprite=" .. tostring(weaponSprite)
						.. " heldMesh=" .. tostring(heldMesh) .. " heldTexture=" .. tostring(heldTexture)
						.. " worldAttachment=ready handAttachment=ready")
				else
					invalidModels[#invalidModels + 1] = id .. "=incomplete-model-script"
					trace("weapon model fallback=incomplete-model-script item=" .. id
						.. " world=" .. tostring(worldModel) .. " worldMesh=" .. tostring(worldMesh)
						.. " weaponSprite=" .. tostring(weaponSprite) .. " heldMesh=" .. tostring(heldMesh)
						.. " worldAttachment=" .. tostring(worldAttachment ~= nil)
						.. " handAttachment=" .. tostring(handAttachment ~= nil))
				end
			else
				invalidModels[#invalidModels + 1] = id .. "=" .. tostring(worldModel)
					.. "/" .. tostring(weaponSprite)
				trace("weapon model fallback=missing-model-script item=" .. id
					.. " world=" .. tostring(worldModel) .. " weaponSprite=" .. tostring(weaponSprite)
					.. " worldScript=" .. tostring(worldScript ~= nil)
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
		trace("weapon sharpen audit fallback=ItemTag.SHARPENABLE-unavailable")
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
