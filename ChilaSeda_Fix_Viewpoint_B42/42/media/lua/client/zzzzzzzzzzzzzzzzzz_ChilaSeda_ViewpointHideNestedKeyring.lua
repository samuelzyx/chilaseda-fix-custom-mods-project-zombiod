pcall(require, "Viewpoint_InvData")

local TAG = "[ChilaSeda_ViewpointNestedKeyRing] "
local TRACE_LIMIT = 8
local traceCount = 0
local data = rawget(_G, "ViewpointInvData")

local function trace(message)
	if rawget(_G, "ChilaSedaViewpointNestedKeyRingTraceEnabled") == false
			or traceCount >= TRACE_LIMIT then return end
	traceCount = traceCount + 1
	if type(print) == "function" then pcall(print, TAG .. message) end
end

local function isKeyRing(container)
	if not container or type(container.getContainingItem) ~= "function" then return false end
	local okItem, item = pcall(container.getContainingItem, container)
	if not okItem or not item then return false end
	local okType, isType = pcall(function()
		return ItemType and ItemType.KEY_RING and item:isItemType(ItemType.KEY_RING)
	end)
	if okType and isType == true then return true end
	local okTag, hasTag = pcall(function()
		return ItemTag and ItemTag.KEY_RING and item:hasTag(ItemTag.KEY_RING)
	end)
	return okTag and hasTag == true
end

if type(data) ~= "table" or type(data.bags) ~= "function" then
	trace("install result=fallback reason=ViewpointInvData.bags-unavailable")
	return
end

if data.chilaSedaNestedKeyRingWrapped then return end
local originalBags = data.bags
data.bags = function(page, ...)
	local result = originalBags(page, ...)
	if type(result) ~= "table" or type(result.inside) ~= "table" then
		trace("scan result=fallback reason=nested-bag-data-unavailable")
		return result
	end
	local removed = 0
	for parent, children in pairs(result.inside) do
		if type(children) == "table" then
			local kept = {}
			for _, child in ipairs(children) do
				if child and isKeyRing(child.inventory) then
					removed = removed + 1
				else
					kept[#kept + 1] = child
				end
			end
			result.inside[parent] = kept
		end
	end
	if removed > 0 then
		result.count = math.max(0, (tonumber(result.count) or 0) - removed)
		trace("scan result=hidden nested-key-rings=" .. tostring(removed))
	end
	return result
end
data.chilaSedaNestedKeyRingWrapped = true
trace("install result=ready source=ViewpointInvData.bags")
