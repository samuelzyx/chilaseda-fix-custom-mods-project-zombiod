require "ISUI/ISUIElement"

ChilaSeda_AnomalousStorm_Rect = ISUIElement:derive("ChilaSeda_AnomalousStorm_Rect")
local HUD_TRACE_ENABLED = false
local stormVisibilityFallbackLogged = false
local stormOverlayPreserveLogged = false

local function preserveStormOverlayWhenHudHidden()
	local handler = ISUIHandler
	if not handler or type(handler.setVisibleAllUI) ~= "function" then
		if not stormVisibilityFallbackLogged then
			stormVisibilityFallbackLogged = true
			print("[Anomalous Storm HUD] fallback=ISUIHandler.setVisibleAllUI-unavailable")
		end
		return false
	end
	if handler.chilaSedaStormVisibilityHook then return true end

	local original = handler.setVisibleAllUI
	handler.setVisibleAllUI = function(visible)
		original(visible)
		local overlay = ChilaSeda_AnomalousStorm_Rect.instance
		if not visible and overlay and (tonumber(overlay.a) or 0) > 0 then
			overlay:setVisible(true)
			if HUD_TRACE_ENABLED and not stormOverlayPreserveLogged then
				stormOverlayPreserveLogged = true
				print("[Anomalous Storm HUD] event=overlay-preserved hudVisible=false alpha=" .. tostring(overlay.a))
			end
		end
	end
	handler.chilaSedaStormVisibilityHook = true
	if HUD_TRACE_ENABLED then print("[Anomalous Storm HUD] event=visibility-hook-installed") end
	return true
end

if Events and Events.OnGameStart and Events.OnGameStart.Add then
	Events.OnGameStart.Add(preserveStormOverlayWhenHudHidden)
end

function ChilaSeda_AnomalousStorm_Rect:initialise()
	ISUIElement.initialise(self)
	self:backMost()
end

function ChilaSeda_AnomalousStorm_Rect:instantiate()
	self.javaObject = UIElement.new(self)
	self.javaObject:setConsumeMouseEvents(false)
	self.javaObject:setForceCursorVisible(true)
end

function ChilaSeda_AnomalousStorm_Rect:containsPoint()
	return false
end

function ChilaSeda_AnomalousStorm_Rect:containsPointLocal()
	return false
end

function ChilaSeda_AnomalousStorm_Rect:onMouseMove()
	self.mouseOver = false
end

function ChilaSeda_AnomalousStorm_Rect:isMouseOver()
	return false
end

function ChilaSeda_AnomalousStorm_Rect:onMouseDown()
	return false
end

function ChilaSeda_AnomalousStorm_Rect:onMouseUp()
	return false
end

function ChilaSeda_AnomalousStorm_Rect:onRightMouseDown()
	return false
end

function ChilaSeda_AnomalousStorm_Rect:onRightMouseUp()
	return false
end

function ChilaSeda_AnomalousStorm_Rect:prerender()
	local core = getCore()
	local width = core:getScreenWidth()
	local height = core:getScreenHeight()
	if self.width ~= width then self:setWidth(width) end
	if self.height ~= height then self:setHeight(height) end
	self:drawRect(0, 0, self.width, self.height, self.a, self.r, self.g, self.b)
end

function ChilaSeda_AnomalousStorm_Rect:setAlpha(alpha)
	self.a = alpha
	if self.a <= 0 then
		ChilaSeda_AnomalousStorm_Rect.instance = nil
		self:removeFromUIManager()
	end
end

function ChilaSeda_AnomalousStorm_Rect:new(alpha, red, green, blue)
	preserveStormOverlayWhenHudHidden()
	local core = getCore()
	local object = ISUIElement.new(self, 0, 0, core:getScreenWidth(), core:getScreenHeight())
	setmetatable(object, self)
	self.__index = self
	object.mouseOver = false
	object.a = alpha
	object.r = red
	object.g = green
	object.b = blue
	ChilaSeda_AnomalousStorm_Rect.instance = object
	return object
end
