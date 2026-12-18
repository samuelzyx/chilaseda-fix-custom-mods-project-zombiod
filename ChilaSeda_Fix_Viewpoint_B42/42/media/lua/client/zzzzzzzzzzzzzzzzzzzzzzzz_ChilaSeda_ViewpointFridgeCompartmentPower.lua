require "TimedActions/ISBaseTimedAction"
require "ISUI/ISWorldObjectContextMenu"

local TAG = "[ChilaSeda_ViewpointFridgePower] "
local TRACE_ENABLED = true
local MAX_TRACE_LINES, traceLines = 24, 0
local FRIDGE_KEY = "ChilaSeda_ViewpointFridgePower_fridge"
local FREEZER_KEY = "ChilaSeda_ViewpointFridgePower_freezer"
local keys = { fridge = FRIDGE_KEY, freezer = FREEZER_KEY }

local function trace(message)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
	traceLines = traceLines + 1
	if type(print) == "function" then pcall(print, TAG .. message) end
end

local function containerOf(object, containerType)
	if not object or type(object.getContainerByType) ~= "function" then return nil end
	local ok, container = pcall(object.getContainerByType, object, containerType)
	if ok then return container end
	return nil
end

local function hasIndependentCompartments(object)
	return containerOf(object, "fridge") ~= nil and containerOf(object, "freezer") ~= nil
end

local function isDisconnected(object, containerType)
	local key = keys[containerType]
	if not key or type(object.getModData) ~= "function" then return nil end
	local ok, modData = pcall(object.getModData, object)
	if not ok or not modData then return nil end
	local value = modData[key]
	if type(value) == "boolean" then return value end
	if type(object.isUnplugged) == "function" then
		local okState, state = pcall(object.isUnplugged, object)
		if okState and type(state) == "boolean" then return state end
	end
	return nil
end

ISPlugUnplugCompartmentAction = ISBaseTimedAction:derive("ISPlugUnplugCompartmentAction")

function ISPlugUnplugCompartmentAction:isValid()
	if not self.object or type(self.object.getObjectIndex) ~= "function" then return false end
	local ok, objectIndex = pcall(self.object.getObjectIndex, self.object)
	return ok and objectIndex ~= -1 and containerOf(self.object, self.containerType) ~= nil
end

function ISPlugUnplugCompartmentAction:update()
	self.character:faceThisObject(self.object)
end

function ISPlugUnplugCompartmentAction:start()
	self:setActionAnim("Loot")
	self.character:SetVariable("LootPosition", "Low")
end

function ISPlugUnplugCompartmentAction:stop()
	ISBaseTimedAction.stop(self)
end

function ISPlugUnplugCompartmentAction:perform()
	ISBaseTimedAction.perform(self)
end

function ISPlugUnplugCompartmentAction:complete()
	if not self:isValid() then
		trace("event=complete result=skipped reason=compartment-no-longer-available")
		return false
	end
	local key = keys[self.containerType]
	local modData = self.object:getModData()
	local current = isDisconnected(self.object, self.containerType)
	if not key or type(current) ~= "boolean" then
		trace("event=complete result=fallback reason=compartment-state-unavailable")
		return false
	end
	local disconnected = not current
	modData[key] = disconnected
	if type(self.object.transmitModData) == "function" then
		local ok, err = pcall(self.object.transmitModData, self.object)
		if not ok then trace("event=sync result=fallback reason=" .. tostring(err)) end
	else
		trace("event=sync result=fallback reason=transmitModData-unavailable")
	end
	if type(triggerEvent) == "function" then pcall(triggerEvent, "OnContainerUpdate") end
	trace("event=complete result=changed compartment=" .. self.containerType
		.. " disconnected=" .. tostring(disconnected))
	return true
end

function ISPlugUnplugCompartmentAction:getDuration()
	if self.character:isTimedActionInstant() then return 1 end
	return 100
end

function ISPlugUnplugCompartmentAction:new(character, object, containerType)
	local action = ISBaseTimedAction.new(self, character)
	action.object = object
	action.containerType = containerType
	action.maxTime = action:getDuration()
	return action
end

local function toggleCompartment(_worldobjects, object, containerType, playerNum)
	if not hasIndependentCompartments(object) or not containerOf(object, containerType) then
		trace("event=queue result=fallback reason=compartment-pair-unavailable")
		return false
	end
	local player = getSpecificPlayer(playerNum)
	local square = object:getSquare()
	if not player or not square or not luautils.walkAdj(player, square) then
		trace("event=queue result=blocked reason=adjacency-failed compartment=" .. containerType)
		return false
	end
	ISTimedActionQueue.add(ISPlugUnplugCompartmentAction:new(player, object, containerType))
	trace("event=queue result=added compartment=" .. containerType)
	return true
end

local function matchingNativeToggle(option, object, callback)
	return option and option.onSelect == callback and option.param1 == object
end

local function targetAppliances(worldobjects)
	local viewpointTarget = ViewpointInteract and ViewpointInteract.target
	local pointedObject = type(viewpointTarget) == "table" and viewpointTarget.object or nil
	if pointedObject then
		if hasIndependentCompartments(pointedObject) then return { pointedObject } end
		return {}
	end
	local targets = {}
	for _, object in ipairs(worldobjects or {}) do
		if hasIndependentCompartments(object) then targets[#targets + 1] = object end
	end
	return targets
end

local function onFillWorldObjectContextMenu(playerNum, context, worldobjects, test)
	if test or not context or type(context.addOption) ~= "function" then return end
	if context._ChilaSedaFridgePowerAdded then return end
	local targets = targetAppliances(worldobjects)
	if #targets == 0 then return end

	local callback = ISWorldObjectContextMenu and ISWorldObjectContextMenu.onPlugUnplug
	local nativeDisabled = 0
	for _, target in ipairs(targets) do
		for _, option in ipairs(context.options or {}) do
			if matchingNativeToggle(option, target, callback) then
				option.notAvailable = true
				nativeDisabled = nativeDisabled + 1
			end
		end
	end
	context._ChilaSedaFridgePowerAdded = true

	for _, target in ipairs(targets) do
		local function addCompartmentOption(containerType, translationKey)
			local state = isDisconnected(target, containerType)
			local actionKey = state and "ContextMenu_PlugIn" or "ContextMenu_Unplug"
			local action = getText(actionKey)
			local compartment = getText(translationKey)
			local label = action .. ": " .. compartment
			context:addOption(label, worldobjects, toggleCompartment, target, containerType, playerNum)
		end

		addCompartmentOption("fridge", "IGUI_ContainerTitle_fridge")
		addCompartmentOption("freezer", "IGUI_ContainerTitle_freezer")
	end
	trace("event=menu result=split-options targets=" .. tostring(#targets)
		.. " native-disabled=" .. tostring(nativeDisabled))
end

local function install()
	if not Events or not Events.OnFillWorldObjectContextMenu
		or type(Events.OnFillWorldObjectContextMenu.Add) ~= "function" then
		trace("event=install result=fallback reason=OnFillWorldObjectContextMenu-unavailable")
		return false
	end
	Events.OnFillWorldObjectContextMenu.Add(onFillWorldObjectContextMenu)
	trace("event=install result=ready")
	return true
end

local function guardNativeWholeObjectToggle()
	if type(ISWorldObjectContextMenu) ~= "table"
		or type(ISWorldObjectContextMenu.onPlugUnplug) ~= "function" then
		trace("event=native-toggle result=fallback reason=callback-unavailable")
		return false
	end
	if ISWorldObjectContextMenu._ChilaSedaFridgePowerGuard then return true end
	local vanilla = ISWorldObjectContextMenu.onPlugUnplug
	ISWorldObjectContextMenu.onPlugUnplug = function(worldobjects, object, playerNum)
		if hasIndependentCompartments(object) then
			trace("event=native-toggle result=blocked reason=dual-compartment")
			return false
		end
		return vanilla(worldobjects, object, playerNum)
	end
	ISWorldObjectContextMenu._ChilaSedaFridgePowerGuard = true
	trace("event=native-toggle result=guarded")
	return true
end

guardNativeWholeObjectToggle()
install()
