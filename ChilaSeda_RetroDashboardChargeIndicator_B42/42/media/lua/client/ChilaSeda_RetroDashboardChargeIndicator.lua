-- Show the vehicle battery's remaining charge above Realistic Dashboard's
-- battery warning indicator, without replacing its warning logic.
require "YourDash/DashboardCore"

local render = ISVehicleDashboard and ISVehicleDashboard.render
if type(render) ~= "function" then
    print("[ChilaSeda_RetroDashboardChargeIndicator] dashboard render unavailable; patch not installed")
    return
end

local TRACE_LIMIT = 8
local traceCount = 0
ChilaSedaVehicleBatteryChargeTraceEnabled = true

local function trace(event, detail)
    if not ChilaSedaVehicleBatteryChargeTraceEnabled or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print("[ChilaSeda_VehicleBatteryChargeIndicator] event=" .. tostring(event)
        .. (detail and " " .. tostring(detail) or ""))
end

local function batteryCharge(vehicle)
    if not vehicle then return nil, "no-vehicle" end

    local source = "battery-item"
    local ok, charge = pcall(function()
        local part = vehicle:getPartById("Battery")
        local item = part and part:getInventoryItem()
        if item then return item:getCurrentUsesFloat() end
        source = "vehicle-fallback"
        return vehicle:getBatteryCharge()
    end)
    if not ok or type(charge) ~= "number" then
        source = "vehicle-fallback"
        ok, charge = pcall(function() return vehicle:getBatteryCharge() end)
    end
    if not ok or type(charge) ~= "number" then return nil, source end

    return math.max(0, math.min(1, charge)), source
end

function ISVehicleDashboard:render(...)
    render(self, ...)
    local batteryIcon = self.warnBatteryTex
    if not batteryIcon then
        trace("overlay-skip", "reason=no-battery-icon")
        return
    end
    local charge, source = batteryCharge(self.vehicle)
    if charge == nil then
        trace("overlay-skip", "reason=charge-unavailable source=" .. tostring(source))
        return
    end

    local ok, x, y, width = pcall(function()
        return batteryIcon:getX(), batteryIcon:getY(), batteryIcon:getWidth()
    end)
    if not ok or type(x) ~= "number" or type(y) ~= "number" or type(width) ~= "number" then
        trace("overlay-skip", "reason=icon-layout-unavailable source=" .. tostring(source))
        return
    end

    local percent = math.floor(charge * 100 + 0.5)
    local label = tostring(percent) .. "%"
    local red, green, blue
    if percent <= 20 then
        red, green, blue = 1.0, 0.20, 0.16
    elseif percent <= 50 then
        red, green, blue = 1.0, 0.72, 0.12
    else
        red, green, blue = 0.25, 1.0, 0.38
    end

    local font = UIFont.Small
    local textWidth = #label * 7
    local manager = type(getTextManager) == "function" and getTextManager() or nil
    if manager then
        local widthOk, measuredWidth = pcall(function() return manager:MeasureStringX(font, label) end)
        if widthOk and type(measuredWidth) == "number" then textWidth = measuredWidth end
    end
    local centerX = x + width / 2
    local textY = y - 17
    local textX = centerX - textWidth / 2

    -- A subtle dark outline keeps the small value legible over either dashboard.
    self:drawText(label, textX - 1, textY, 0, 0, 0, 1, font)
    self:drawText(label, textX + 1, textY, 0, 0, 0, 1, font)
    self:drawText(label, textX, textY - 1, 0, 0, 0, 1, font)
    self:drawText(label, textX, textY + 1, 0, 0, 0, 1, font)
    self:drawText(label, textX, textY, red, green, blue, 1, font)
    trace("overlay-drawn", "percent=" .. label .. " source=" .. tostring(source))
end

print("[ChilaSeda_RetroDashboardChargeIndicator] installed; charge percentage appears above the RealisticDash battery indicator")
