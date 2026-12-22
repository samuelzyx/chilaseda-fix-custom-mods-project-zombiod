-- The Workshop file uses a B41 distribution key renamed by B42.
-- Its local copied script aliases the key before inserting loot, independent
-- of load order; this late alias remains a fallback for other consumers.

local traceCount = 0
local traceLimit = 24

local function trace(message)
	if not ChilaSedaMexicanArmoryB42TraceEnabled or traceCount >= traceLimit then return end
	traceCount = traceCount + 1
	print("[ChilaSeda_MexicanMeleeAncientWepons_B42] " .. tostring(message))
end

require "Items/ProceduralDistributions"

local lists = ProceduralDistributions and ProceduralDistributions.list
if not lists then
	trace("fallback: ProceduralDistributions.list unavailable; Workshop loot key was not aliased")
	return
end

if lists.BedroomSidetable and not lists.BedroomSideTable then
	lists.BedroomSideTable = lists.BedroomSidetable
	trace("distribution alias: BedroomSideTable -> BedroomSidetable")
elseif not lists.BedroomSideTable then
	trace("fallback: BedroomSidetable missing; Workshop bedroom loot remains unavailable")
else
	trace("distribution alias not needed; BedroomSideTable already exists")
end

local function auditZombieWeaponAttachments()
	local definitions = AttachedWeaponDefinitions
	if type(definitions) ~= "table" then
		trace("zombie attached-weapon audit fallback=definitions-unavailable")
		return
	end
	local outfits = definitions.attachedWeaponCustomOutfit
	if type(outfits) ~= "table" then
		trace("zombie attached-weapon audit fallback=custom-outfits-unavailable")
		return
	end
	for _, name in ipairs({ "Bandit_Early", "Bandit_Mid", "Bandit_Late" }) do
		if type(outfits[name]) ~= "table" then
			trace("zombie attached-weapon audit fallback=vanilla-outfit-missing name=" .. name)
			return
		end
	end
	local expected = {
		Bandit = 5,
		PrivateMilitia = 2,
		Police = 1,
		PoliceState = 1,
		PoliceRiot = 1,
		HockeyPsycho = 1,
	}
	local total = 0
	for name, expectedCount in pairs(expected) do
		local outfit = outfits[name]
		if type(outfit) ~= "table" or type(outfit.weapons) ~= "table" then
			trace("zombie attached-weapon audit fallback=custom-outfit-missing name=" .. name)
			return
		end
		local count = 0
		for _, weapon in ipairs(outfit.weapons) do
			if type(weapon) ~= "table" then
				trace("zombie attached-weapon audit fallback=invalid-entry name=" .. name)
				return
			end
			count = count + 1
		end
		if count ~= expectedCount then
			trace("zombie attached-weapon audit fallback=sparse-or-incomplete name=" .. name .. " count=" .. count)
			return
		end
		total = total + count
	end
	trace("zombie attached-weapon audit result=ready vanilla=Bandit_Early/Mid/Late custom=6 entries=" .. total)
end

if Events and Events.OnGameBoot and Events.OnGameBoot.Add then
	Events.OnGameBoot.Add(auditZombieWeaponAttachments)
else
	trace("zombie attached-weapon audit fallback=OnGameBoot-unavailable")
end
