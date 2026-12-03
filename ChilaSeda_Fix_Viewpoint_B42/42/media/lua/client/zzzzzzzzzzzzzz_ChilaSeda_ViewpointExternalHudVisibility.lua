-- Keep third-party HUD widgets in step with the native HUD visibility toggle.
-- The widgets retain their own visibility preferences; this only gates drawing
-- while ISUIHandler says the player HUD is hidden.
local TAG = "[ChilaSeda_ViewpointExternalHudVisibility] "
if ChilaSedaViewpointExternalHudVisibilityTraceEnabled == nil then
    ChilaSedaViewpointExternalHudVisibilityTraceEnabled = false
end
local MAX_TRACE_LINES = 16
local traceCount = 0
local lastHudVisible = nil

local function trace(message)
    if ChilaSedaDiagnosticTraceFocusMode == true then return end
    if ChilaSedaViewpointExternalHudVisibilityTraceEnabled ~= false
            and traceCount < MAX_TRACE_LINES then
        traceCount = traceCount + 1
        print(TAG .. message)
    end
end

local function hudVisibility()
    local handler = ISUIHandler
    if type(handler) == "table" and type(handler.allUIVisible) == "boolean" then
        return handler.allUIVisible, "ISUIHandler.allUIVisible"
    end
    return true, "fallback-visible"
end

local function visibleNow(panel)
    local getter = panel.getIsVisible or panel.isVisible
    if type(getter) ~= "function" then return nil end
    local ok, result = pcall(getter, panel)
    if ok and type(result) == "boolean" then return result end
    return nil
end

local function bindPanel(name, panel, hudVisible)
    if type(panel) ~= "table" then return false end
    local state = panel.chilaSedaExternalHudVisibility
    if type(state) ~= "table" then
        local originalSetVisible = panel.setVisible
        if type(originalSetVisible) ~= "function" then
            trace("bind-skipped widget=" .. name .. " reason=no-setVisible")
            return false
        end
        local initialVisible = visibleNow(panel)
        if initialVisible == nil then initialVisible = true end
        state = {
            requestedVisible = initialVisible,
            hudVisible = hudVisible,
            originalSetVisible = originalSetVisible,
            widget = name,
        }
        panel.chilaSedaExternalHudVisibility = state
        panel.setVisible = function(self, requestedVisible)
            state.requestedVisible = requestedVisible == true
            local effectiveVisible = state.requestedVisible and state.hudVisible
            local result = state.originalSetVisible(self, effectiveVisible)
            trace("widget=" .. state.widget .. " requested="
                .. (state.requestedVisible and "visible" or "hidden") .. " effective="
                .. (effectiveVisible and "visible" or "hidden"))
            return result
        end
        trace("bound widget=" .. name)
    else
        state.hudVisible = hudVisible
    end

    local effectiveVisible = state.requestedVisible and hudVisible
    local currentVisible = visibleNow(panel)
    if currentVisible ~= effectiveVisible then
        state.originalSetVisible(panel, effectiveVisible)
        trace("synced widget=" .. name .. " effective="
            .. (effectiveVisible and "visible" or "hidden"))
    end
    return true
end

local function syncExternalHudVisibility()
    local hudVisible, source = hudVisibility()
    if lastHudVisible ~= hudVisible then
        lastHudVisible = hudVisible
        trace("hud=" .. (hudVisible and "visible" or "hidden") .. " source=" .. source)
    end

    local compass = MC and MC.Runtime and MC.Runtime.panel
    local thermal = ThermalHUD and ThermalHUD.overlay
    bindPanel("MiniCompass", compass, hudVisible)
    bindPanel("TSW_ThermalHUD", thermal, hudVisible)
end

if Events and Events.OnTick and type(Events.OnTick.Add) == "function" then
    Events.OnTick.Add(syncExternalHudVisibility)
else
    trace("install-fallback=OnTick-unavailable")
end

print(TAG .. "ready")
