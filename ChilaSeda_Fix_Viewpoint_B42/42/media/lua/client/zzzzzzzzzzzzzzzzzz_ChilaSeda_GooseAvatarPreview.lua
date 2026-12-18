require "ISUI/Animal/ISAnimalUI"

local TRACE_ENABLED = true
local MAX_TRACE_LINES = 12
local traceLines = 0
local unpackValues = table.unpack or unpack

local function trace(message)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
	traceLines = traceLines + 1
	print("[ChilaSeda_GooseAvatarPreview] " .. tostring(message))
end

local function animalType(animal)
	if not animal then return nil end
	local ok, value = pcall(function() return animal:getAnimalType() end)
	return ok and type(value) == "string" and value or nil
end

local function isCanadaGoose(animal)
	local value = animalType(animal)
	return value and string.find(string.lower(value), "rrar_canadagoose_", 1, true) ~= nil
end

local function previewDefinition(definition)
	if type(definition) ~= "table" then return nil end
	local copy = {}
	for key, value in pairs(definition) do copy[key] = value end
	copy.zoom = definition.trailerZoom or definition.zoom
	copy.xoffset = definition.trailerXoffset or definition.xoffset
	copy.yoffset = definition.trailerYoffset or definition.yoffset
	copy.avatarDir = definition.trailerDir or definition.avatarDir
	return copy
end

local function applyPreview(self)
	if not self or not isCanadaGoose(self.animal) then return end
	local modelTrace = ChilaSedaViewpointGooseModelTrace
	if type(modelTrace) == "table" and type(modelTrace.capture) == "function" then
		pcall(modelTrace.capture, "animal-info-avatar", self.animal)
	end
	local originalDefinition = AnimalAvatarDefinition
		and AnimalAvatarDefinition[animalType(self.animal)]
	local adjusted = previewDefinition(originalDefinition)
	local avatar = self.avatarPanel
	if not adjusted or not avatar then
		trace("event=apply result=fallback reason=avatar-or-definition-unavailable")
		return
	end

	self.avatarDefinition = adjusted
	local ok, reason = pcall(function()
		avatar:setState("trailer")
		avatar:setDirection(adjusted.avatarDir)
		avatar:setVariable("TrailerAnimation", "idle1")
	end)
	if ok then
		trace("event=apply result=ready type=" .. animalType(self.animal)
			.. " state=trailer animation=idle1 camera=trailer")
	else
		trace("event=apply result=fallback reason=" .. tostring(reason))
	end
end

if type(ISAnimalUI) == "table" and type(ISAnimalUI.updateAvatar) == "function"
		and not ISAnimalUI.ChilaSedaGooseAvatarPreviewInstalled then
	local originalUpdateAvatar = ISAnimalUI.updateAvatar
	ISAnimalUI.updateAvatar = function(self, ...)
		local results = { n = 0 }
		local function capture(...) results = { n = select("#", ...), ... } end
		capture(originalUpdateAvatar(self, ...))
		applyPreview(self)
		return unpackValues(results, 1, results.n)
	end
	ISAnimalUI.ChilaSedaGooseAvatarPreviewInstalled = true
	trace("event=install result=ready target=RRAR_Canada_Goose")
else
	trace("event=install result=fallback reason=animal-ui-update-unavailable")
end
