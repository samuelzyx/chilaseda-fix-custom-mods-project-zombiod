-- Runs in client Lua after B42 has defined the foraging action and before the
-- Workshop mod's client files, due to loadModBefore in this mod's metadata.

local traceCount = 0
local traceLimit = 24
local tracePrefix = "[ChilaSeda_MexicanMeleeAncientWepons_B42] "

local function trace(message)
	if not ChilaSedaMexicanArmoryB42TraceEnabled or traceCount >= traceLimit then return end
	traceCount = traceCount + 1
	print(tracePrefix .. tostring(message))
end

require "Foraging/ISForageAction"

local action = ISForageAction
local b42New = action and action.new
local b42Start = action and action.start

local function restoreB42ForageAction()
	if not ISForageAction or not b42New or not b42Start then
		trace("fallback: native B42 ISForageAction API missing; Workshop action left untouched")
		return
	end

	ISForageAction.new = b42New
	ISForageAction.start = b42Start
	ISForageAction.forage = nil -- B42 completes pickups through complete(), not legacy forage().
	trace("forage action restored to native B42 constructor/start; removed legacy forage method")
end

if Events.OnGameBoot then
	Events.OnGameBoot.Add(restoreB42ForageAction)
else
	trace("fallback: OnGameBoot event unavailable; Workshop forage action left untouched")
end
