-- Restore the square minimap after SandboxSettings enables it during a session.
if ChilaSedaViewpointMinimapVisibilityTraceEnabled == nil then
    ChilaSedaViewpointMinimapVisibilityTraceEnabled = true
end

local TAG = "[ChilaSeda_ViewpointMinimapVisibility] "
local MAX_TRACE_LINES = 8
local traceCount = 0
local ready = false

local function trace(message)
    if traceCount >= MAX_TRACE_LINES then return end
    if ChilaSedaViewpointMinimapVisibilityTraceEnabled ~= true then return end
    traceCount = traceCount + 1
    print(TAG .. message)
end

local function syncMinimap()
    if ready or not ISMiniMap or type(ISMiniMap.IsAllowed) ~= "function" then return end

    local okAllowed, allowed = pcall(ISMiniMap.IsAllowed)
    if not okAllowed then
        trace("result=deferred reason=IsAllowed-error")
        return
    end
    if allowed ~= true then return end

    local okSettings, settings = pcall(function()
        return WorldMapSettings.getInstance()
    end)
    if not okSettings or not settings then return end
    local okPreference, startVisible = pcall(function()
        return settings:getBoolean("MiniMap.StartVisible")
    end)
    if not okPreference or startVisible ~= true then
        ready = okPreference
        if ready then trace("result=skip reason=user-preference-hidden") end
        return
    end
    if ISUIHandler and ISUIHandler.allUIVisible == false then return end

    local okData, playerData = pcall(getPlayerData, 0)
    if not okData or not playerData then return end
    if playerData.miniMap then
        ready = true
        trace("result=already-initialized")
        return
    end

    local okCreate, minimap = pcall(ISMiniMap.InitPlayer, 0)
    if not okCreate or not minimap then
        trace("result=deferred reason=InitPlayer-failed")
        return
    end
    playerData.miniMap = minimap
    local okShow = pcall(function()
        if type(minimap.setPosition) == "function" then minimap:setPosition() end
        minimap:addToUIManager()
    end)
    if not okShow then
        trace("result=deferred reason=add-to-ui-manager-failed")
        return
    end
    ready = true
    local okVisible, visible = pcall(function() return minimap:isReallyVisible() end)
    trace("result=" .. (okVisible and visible and "restored" or "add-requested") .. " created=true")
end

if Events and Events.OnTick and Events.OnTick.Add then
    Events.OnTick.Add(syncMinimap)
else
    trace("result=unavailable reason=OnTick-missing")
end
