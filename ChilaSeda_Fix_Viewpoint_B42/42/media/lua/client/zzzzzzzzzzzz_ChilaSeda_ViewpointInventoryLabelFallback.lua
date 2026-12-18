local TRACE_MAX = 8
local traceLines = 0
if ChilaSedaViewpointInventoryLabelTrace == nil then
	ChilaSedaViewpointInventoryLabelTrace = false
end

local function trace(message)
	if ChilaSedaViewpointInventoryLabelTrace ~= true or traceLines >= TRACE_MAX then return end
	traceLines = traceLines + 1
	if type(print) == "function" then
		pcall(print, "[ChilaSeda_ViewpointInventoryLabels] " .. tostring(message))
	end
end

local function install()
	local data = ViewpointInvData
	if type(data) ~= "table" or type(data.words) ~= "function" then return false end
	if data.chilaSedaEquipLabelFallbackInstalled == true then return true end
	local original = data.words
	data.words = function(key, english, ...)
		local translated = original(key, english, ...)
		if key == "CtlEquip" and (translated == "Equip" or translated == "IGUI_Viewpoint_CtlEquip") then
			trace("event=fallback-fixed key=CtlEquip result=Equipar")
			return "Equipar"
		end
		return translated
	end
	data.chilaSedaEquipLabelFallbackInstalled = true
	return true
end

install()
if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
	Events.OnGameStart.Add(install)
end
if Events and Events.OnTick and type(Events.OnTick.Add) == "function" and not install() then
	local function retry()
		if install() and type(Events.OnTick.Remove) == "function" then Events.OnTick.Remove(retry) end
	end
	Events.OnTick.Add(retry)
end
