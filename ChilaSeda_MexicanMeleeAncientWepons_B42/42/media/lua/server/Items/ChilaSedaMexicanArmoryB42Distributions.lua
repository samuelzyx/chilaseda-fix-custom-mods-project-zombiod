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
