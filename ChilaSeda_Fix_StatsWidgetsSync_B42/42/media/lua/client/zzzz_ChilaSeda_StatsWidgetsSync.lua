local TRACE_ENABLED = true
local MAX_TRACE_LINES = 24
local traceLines = 0
local lastKillValue = nil
local lastClockValue = nil

local function trace(event, detail)
    if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES or type(print) ~= "function" then
        return
    end
    traceLines = traceLines + 1
    print("[ChilaSeda_StatsWidgetsSync] event=" .. tostring(event)
        .. (detail and (" detail=" .. tostring(detail)) or ""))
end

local function installKillCounterSync()
    if type(WKCSUI) ~= "table" or type(WKCSUI.getTotalZombieKills) ~= "function" then
        trace("kill-counter-fallback", "WKCS_API_unavailable")
        return
    end
    if WKCSUI.__ChilaSedaStatsWidgetsKillSync then
        trace("kill-counter", "already-installed")
        return
    end

    local originalGetTotalZombieKills = WKCSUI.getTotalZombieKills
    WKCSUI.getTotalZombieKills = function(player)
        if player then
            local ok, value = pcall(function()
                return tonumber(player:getZombieKills())
            end)
            if ok and value ~= nil then
                if value ~= lastKillValue then
                    lastKillValue = value
                    trace("kill-counter", "source=player-stat value=" .. tostring(value))
                end
                return value
            end
        end

        trace("kill-counter-fallback", "player-stat-unavailable")
        return originalGetTotalZombieKills(player)
    end
    WKCSUI.__ChilaSedaStatsWidgetsKillSync = true
    trace("kill-counter", "installed source=player-stat")
end

local function installCyberpunkClockSync()
    local briefing = SurvivorBriefing
    local look = briefing and briefing.Looks and briefing.Looks.cyberpunk
    if not look or type(look.render) ~= "function" then
        trace("clock-fallback", "Cyberpunk_render_unavailable")
        return
    end
    if look.__ChilaSedaStatsWidgetsClockSync then
        trace("clock", "already-installed")
        return
    end

    local originalRender = look.render
    look.render = function(card, elapsed, alpha)
        if card and type(card.liveClock) == "function" then
            local ok, value = pcall(card.liveClock, card)
            if ok and type(value) == "string" and value ~= "" then
                local clock = string.upper(value)
                card.sub = clock .. (card.date and ("  " .. card.date) or "")
                if clock ~= lastClockValue then
                    lastClockValue = clock
                    trace("clock", "source=game-time value=" .. clock)
                end
            else
                trace("clock-fallback", "live-clock-unavailable")
            end
        else
            trace("clock-fallback", "card-live-clock-unavailable")
        end
        return originalRender(card, elapsed, alpha)
    end
    look.__ChilaSedaStatsWidgetsClockSync = true
    trace("clock", "installed look=cyberpunk source=game-time")
end

installKillCounterSync()
installCyberpunkClockSync()
