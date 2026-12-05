require "ISUI/ISWorldObjectContextMenu"
require "TimedActions/ISTakeWaterAction"

local TRACE_ENABLED = true
local MAX_TRACE_LINES = 32
local traceLines = 0
local actionStates = setmetatable({}, { __mode = "k" })

local function pack(...)
	return { n = select("#", ...), ... }
end

local function trace(event, fields)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
	traceLines = traceLines + 1
	if type(print) == "function" then
		pcall(print, "[ChilaSeda_WaterFillRuntimeTrace] " .. event .. " " .. fields)
	end
end

local function call(object, method, ...)
	if not object then return nil end
	local okMethod, fn = pcall(function() return object[method] end)
	if not okMethod or type(fn) ~= "function" then return nil end
	local args = {...}
	local unpackValues = table.unpack or unpack
	local okCall, value = pcall(function() return fn(object, unpackValues(args)) end)
	return okCall and value or nil
end

local function fluidAmount(item)
	return call(call(item, "getFluidContainer"), "getAmount")
end

local function sourceAmount(source)
	return call(source, "getFluidAmount")
end

local function selectedItems(list, item)
	local names = {}
	if type(list) == "table" then
		for index, value in ipairs(list) do
			if index > 8 then names[#names + 1] = "+" .. tostring(#list - 8); break end
			names[#names + 1] = tostring(call(value, "getFullType") or call(value, "getName") or "?")
		end
	else
		local size = call(list, "size")
		if type(size) == "number" then
			for index = 0, math.min(size - 1, 7) do
				local value = call(list, "get", index)
				names[#names + 1] = tostring(call(value, "getFullType") or call(value, "getName") or "?")
			end
			if size > 8 then names[#names + 1] = "+" .. tostring(size - 8) end
		end
	end
	if #names == 0 and item then
		names[1] = tostring(call(item, "getFullType") or call(item, "getName") or "?")
	end
	return #names > 0 and table.concat(names, ",") or "none"
end

local function installCallbackTrace()
	local menu = ISWorldObjectContextMenu
	if type(menu) ~= "table" or type(menu.onTakeWater) ~= "function"
		or menu._ChilaSedaWaterFillRuntimeTrace then return end
	local original = menu.onTakeWater
	menu.onTakeWater = function(worldobjects, waterObject, waterContainerList,
			waterContainer, playerIndex, ...)
		local selected = selectedItems(waterContainerList, waterContainer)
		trace("FILL_CALLBACK_BEGIN", "source=" .. tostring(call(waterObject, "getObjectName")
			or call(waterObject, "getName") or "unknown")
			.. " sourceAmount=" .. tostring(sourceAmount(waterObject))
			.. " selected=" .. selected .. " player=" .. tostring(playerIndex))
		local unpackValues = table.unpack or unpack
		local results = pack(original(worldobjects, waterObject, waterContainerList,
			waterContainer, playerIndex, ...))
		trace("FILL_CALLBACK_END", "selected=" .. selected .. " result=" .. tostring(results[1]))
		return unpackValues(results, 1, results.n)
	end
	menu._ChilaSedaWaterFillRuntimeTrace = true
end

local function actionState(action)
	local state = actionStates[action]
	if not state then
		state = { validCalls = 0, lastValid = nil, transferCalls = 0, requested = 0 }
		actionStates[action] = state
	end
	return state
end

local function isFillAction(action)
	return action and action.item ~= nil and action.waterObject ~= nil
end

local function actionFields(action, state)
	return "item=" .. tostring(call(action.item, "getFullType") or call(action.item, "getName") or "?")
		.. " itemAmount=" .. tostring(fluidAmount(action.item))
		.. " sourceAmount=" .. tostring(sourceAmount(action.waterObject))
		.. " planned=" .. tostring(action.waterUnit)
		.. " start=" .. tostring(action.startUsedAmount)
		.. " target=" .. tostring(action.endUsedAmount)
		.. " validCalls=" .. tostring(state.validCalls)
		.. " lastValid=" .. tostring(state.lastValid)
		.. " transfers=" .. tostring(state.transferCalls)
		.. " requested=" .. tostring(state.requested)
end

local function installActionTrace()
	local actionClass = ISTakeWaterAction
	if type(actionClass) ~= "table" or actionClass._ChilaSedaWaterFillRuntimeTrace then return end
	local unpackValues = table.unpack or unpack
	for _, methodName in ipairs({ "start", "isValid", "transferFluid", "complete", "perform", "stop" }) do
		local capturedMethodName = methodName
		local original = actionClass[capturedMethodName]
		if type(original) == "function" then
			actionClass[methodName] = function(action, ...)
				if not isFillAction(action) then return original(action, ...) end
				local state = actionState(action)
				if capturedMethodName == "isValid" then state.validCalls = state.validCalls + 1 end
				if capturedMethodName == "transferFluid" then
					state.transferCalls = state.transferCalls + 1
					local requested = select(1, ...)
					if type(requested) == "number" then state.requested = state.requested + requested end
				end
				local results = pack(original(action, ...))
				local result = results[1]
				if capturedMethodName == "start" then
					trace("ACTION_START", actionFields(action, state))
				elseif capturedMethodName == "isValid" then
					if state.lastValid == nil or state.lastValid ~= result or result == false then
						trace("ACTION_VALID", actionFields(action, state) .. " result=" .. tostring(result))
					end
					state.lastValid = result
				elseif capturedMethodName == "transferFluid" and state.transferCalls == 1 then
					trace("FIRST_TRANSFER", actionFields(action, state)
						.. " requested=" .. tostring(select(1, ...)))
				elseif capturedMethodName == "complete" or capturedMethodName == "perform" or capturedMethodName == "stop" then
					trace("ACTION_" .. string.upper(capturedMethodName), actionFields(action, state)
						.. " result=" .. tostring(result))
				end
				return unpackValues(results, 1, results.n)
			end
		end
	end
	actionClass._ChilaSedaWaterFillRuntimeTrace = true
end

installCallbackTrace()
installActionTrace()
