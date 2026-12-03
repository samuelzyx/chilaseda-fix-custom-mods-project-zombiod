require "Viewpoint_InvGrid"
require "Viewpoint_InvList"

local grid = rawget(_G, "ViewpointInvGrid")
local list = rawget(_G, "ViewpointInvList")
local style = rawget(_G, "ViewpointInvStyle")
local icon = type(getTexture) == "function" and getTexture("media/ui/SkullPoison.png") or nil
local traceCount = 0
local MAX_TRACE_LINES = 12

local function trace(message)
    if ChilaSedaDiagnosticTraceFocusMode == true then return end
    if rawget(_G, "ChilaSedaViewpointNativePoisonIconTraceEnabled") == false
            or traceCount >= MAX_TRACE_LINES or type(print) ~= "function" then return end
    traceCount = traceCount + 1
    pcall(print, "[ChilaSeda_ViewpointNativePoisonIcon] " .. tostring(message))
end

local function sandboxShowsTaintedWater()
    if type(getSandboxOptions) ~= "function" then return false end
    local ok, enabled = pcall(function()
        return getSandboxOptions():getOptionByName("EnableTaintedWaterText"):getValue()
    end)
    return ok and enabled == true
end

local function fluidIndicatorKind(item, showTaintedWater)
    local ok, fluid = pcall(function()
        local container = item:getFluidContainer()
        if not container and item:getWorldItem() then
            container = item:getWorldItem():getFluidContainer()
        end
        return container
    end)
    if not ok or not fluid then return nil end

    local checked, kind = pcall(function()
        if fluid:isEmpty() then return nil end
        if fluid:contains(Fluid.TaintedWater) and fluid:getPoisonRatio() > 0.1 then
            return showTaintedWater and "tainted-water" or nil
        end
        if fluid:contains(Fluid.Bleach) then return "poison" end
        return nil
    end)
    return checked and kind or nil
end

local function itemIndicatorKind(player, item, showTaintedWater)
    if not player or not item then return nil end
    if instanceof and instanceof(item, "Food") and showTaintedWater then
        local taintedOk, tainted = pcall(function() return item:isTainted() end)
        if taintedOk and tainted == true then return "tainted-water" end
    end

    local fluidKind = fluidIndicatorKind(item, showTaintedWater)
    if fluidKind then return fluidKind end
    local knownOk, known = pcall(function() return player:isKnownPoison(item) end)
    if knownOk and known == true then return "poison" end
    return nil
end

local function stackIndicatorKind(player, stack, showTaintedWater)
    if type(stack) ~= "table" then return nil end
    local hasPoison = false
    local items = stack.items
    if type(items) == "table" then
        for _, item in ipairs(items) do
            local kind = itemIndicatorKind(player, item, showTaintedWater)
            if kind == "tainted-water" then return kind end
            if kind == "poison" then hasPoison = true end
        end
    end
    local kind = itemIndicatorKind(player, stack.item, showTaintedWater)
    if kind == "tainted-water" then return kind end
    if kind == "poison" then hasPoison = true end
    return hasPoison and "poison" or nil
end

local function drawSkull(ui, x, y, size, kind)
    if not ui or not ui.javaObject or not icon or not style
            or type(style.icon) ~= "function" then return false end
    local textureSize = 16
    if type(icon.getWidth) == "function" then
        local ok, width = pcall(icon.getWidth, icon)
        if ok and type(width) == "number" and width > 0 then textureSize = width end
    end
    local side = math.max(1, math.min(textureSize, math.floor(size * 0.45)))
    local r, g, b = 1, 1, 1
    if kind == "tainted-water" then r, g, b = 0.72, 0.36, 1.0 end
    local ok = pcall(style.icon, ui, icon, x + 2, y + 2, side, 1, r, g, b)
    return ok
end

if not grid or type(grid.tiles) ~= "function" or not list or type(list.rows) ~= "function"
        or not style or type(style.icon) ~= "function" or not icon then
    trace("install result=fallback reason=viewpoint-inventory-render-api-unavailable")
    return
end

if not grid.chilaSedaNativePoisonIconInstalled then
    local originalTiles = grid.tiles
    grid.tiles = function(self, ui, section, stacks, top, bottomEdge, view)
        local result = originalTiles(self, ui, section, stacks, top, bottomEdge, view)
        local player = view and view.player
        local showTaintedWater = sandboxShowsTaintedWater()
        local size, step = self.tile, self.tile + self.m.gap
        for index, stack in ipairs(stacks or {}) do
            local col, row = (index - 1) % self.cols, math.floor((index - 1) / self.cols)
            local x = self.x0 + col * step
            local y = top + self.m.gap + row * step
            if y + size >= self.bodyTop and y <= bottomEdge
                    then
                local kind = stackIndicatorKind(player, stack, showTaintedWater)
                if kind then
                    drawSkull(ui, x, y, size, kind)
                    trace("draw result=shown mode=grid kind=" .. kind .. " count=" .. tostring(stack.count or 1))
                end
            end
        end
        return result
    end
    grid.chilaSedaNativePoisonIconInstalled = true
end

if not list.chilaSedaNativePoisonIconInstalled then
    local originalRows = list.rows
    list.rows = function(self, ui, section, stacks, top, bottomEdge, view)
        local result = originalRows(self, ui, section, stacks, top, bottomEdge, view)
        local player = view and view.player
        local showTaintedWater = sandboxShowsTaintedWater()
        local m, layout = self.m, self.lm
        local y, group = top + m.gap, nil
        local function shows(at)
            return at + layout.row >= self.bodyTop and at <= bottomEdge
        end
        for _, stack in ipairs(stacks or {}) do
            if stack.group and stack.group ~= group then
                if shows(y) then
                    local kind = stackIndicatorKind(player, stack.group, showTaintedWater)
                    if kind then
                        drawSkull(ui, layout.tileX, y + layout.tileIn, layout.tile, kind)
                        trace("draw result=shown mode=list-group kind=" .. kind .. " count=" .. tostring(stack.group.count or 1))
                    end
                end
                y = y + layout.row
            end
            group = stack.group
            if shows(y) then
                local kind = stackIndicatorKind(player, stack, showTaintedWater)
                if kind then
                    drawSkull(ui, layout.tileX + (stack.group and m.pad or 0), y + layout.tileIn, layout.tile, kind)
                    trace("draw result=shown mode=list kind=" .. kind .. " count=" .. tostring(stack.count or 1))
                end
            end
            y = y + layout.row
        end
        return result
    end
    list.chilaSedaNativePoisonIconInstalled = true
end

trace("install result=ready vanilla=SkullPoison.png known-poison=green tainted-water=purple")
