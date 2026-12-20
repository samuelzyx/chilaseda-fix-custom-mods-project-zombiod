-- Runs at game boot after client mods have loaded. Reinstall the Build 42
-- action contract even when the Workshop mod was loaded first from mods.txt.

local traceCount = 0
local traceLimit = 24
local tracePrefix = "[ChilaSeda_MexicanMeleeAncientWepons_B42] "

local function trace(message)
	if not ChilaSedaMexicanArmoryB42TraceEnabled or traceCount >= traceLimit then return end
	traceCount = traceCount + 1
	print(tracePrefix .. tostring(message))
end

require "Foraging/ISForageAction"

local function b42New(self, character, iconID, itemDataList, targetContainer, itemType)
	local o = ISBaseTimedAction.new(self, character)
	o.targetContainer = targetContainer
	o.itemType = itemType
	o.itemDataList = itemDataList
	if not isServer() then
		o.manager = ISSearchManager.getManager(character)
		o.forageIcon = o.manager.forageIcons[iconID]
		o.zoneData = o.forageIcon.zoneData
	end
	o.iconID = iconID
	o.itemDef = forageSystem.itemDefs[o.itemType]
	o.stopOnWalk = false
	o.stopOnRun = true
	o.maxTime = o:getDuration()
	o.currentTime = 0
	o.started = false
	return o
end

local function b42Start(self)
	self.action:setUseProgressBar(false)
	self:setActionAnim("Forage")
	self:setOverrideHandModels(nil, nil)
	self.character:playSound("ForagingPickup")
end

local function restoreB42ForageAction()
	if not ISForageAction or type(ISBaseTimedAction) ~= "table"
			or type(ISBaseTimedAction.new) ~= "function"
			or type(ISSearchManager) ~= "table"
			or type(ISSearchManager.getManager) ~= "function"
			or type(forageSystem) ~= "table" or type(forageSystem.itemDefs) ~= "table" then
		trace("fallback: B42 forage action dependencies missing; Workshop action left untouched")
		return
	end

	ISForageAction.new = b42New
	ISForageAction.start = b42Start
	ISForageAction.forage = nil -- B42 completes pickups through complete(), not legacy forage().
	trace("B42 forage constructor/start installed after mod load; removed legacy forage method")
end

if Events.OnGameBoot then
	Events.OnGameBoot.Add(restoreB42ForageAction)
else
	trace("fallback: OnGameBoot event unavailable; Workshop forage action left untouched")
end
