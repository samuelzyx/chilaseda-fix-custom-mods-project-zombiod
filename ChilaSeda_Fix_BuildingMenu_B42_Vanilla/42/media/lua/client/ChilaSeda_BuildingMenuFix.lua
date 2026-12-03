require "ISUI/BuildRecipe/ISBuildPanel"

local TRACE_ENABLED = true
local TRACE_LIMIT = 24
local traceCount = 0

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then
        return
    end
    traceCount = traceCount + 1
    print("[ChilaSeda_BuildingMenuFix] " .. message)
end

local function install()
    if not ISBuildPanel then
        trace("install-failed reason=ISBuildPanel-missing")
        return false
    end

    if not ISBuildPanel.ChilaSedaOriginalUpdateContainers then
        ISBuildPanel.ChilaSedaOriginalUpdateContainers = ISBuildPanel.updateContainers
        ISBuildPanel.updateContainers = function(self, forceRefresh)
            local result = ISBuildPanel.ChilaSedaOriginalUpdateContainers(self, true)
            trace("materials-refreshed moved-or-panel-refresh=true")
            return result
        end
    end

    if not ISBuildPanel.ChilaSedaOriginalCreateChildren then
        ISBuildPanel.ChilaSedaOriginalCreateChildren = ISBuildPanel.createChildren
        ISBuildPanel.createChildren = function(self, ...)
            local result = ISBuildPanel.ChilaSedaOriginalCreateChildren(self, ...)
            if self.logic and type(self.setSortMode) == "function" then
                self:setSortMode("LastUsed")
                trace("recipe-sort mode=LastUsed result=applied")
            else
                trace("recipe-sort mode=LastUsed result=fallback-vanilla")
            end
            return result
        end
    end

    trace("installed")
    return true
end

if not install() and Events and Events.OnGameStart then
    Events.OnGameStart.Add(install)
end
