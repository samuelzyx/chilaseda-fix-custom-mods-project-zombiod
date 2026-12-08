local TAG = "[ChilaSeda_ViewpointEquippedBagRefresh] "
local MAX_TRACE_LINES = 24
local traceLines = 0
local nonLocalSkipTraced = false

local viewpointInventory = ViewpointInventory
if type(viewpointInventory) ~= "table" then
    viewpointInventory = {}
    ViewpointInventory = viewpointInventory
end
if viewpointInventory.chilaSedaEquippedBagRefreshLoaded then return end
viewpointInventory.chilaSedaEquippedBagRefreshLoaded = true
if viewpointInventory.chilaSedaEquippedBagRefreshTraceEnabled == nil then
    viewpointInventory.chilaSedaEquippedBagRefreshTraceEnabled = false
end

local function traceEnabled()
    return viewpointInventory.chilaSedaEquippedBagRefreshTraceEnabled ~= false
end

local function trace(message)
    if not traceEnabled() or traceLines >= MAX_TRACE_LINES then return end
    traceLines = traceLines + 1
    if type(print) == "function" then pcall(print, TAG .. message) end
end

local function countButtons(page)
    local buttons = page and page.backpacks
    if type(buttons) ~= "table" then return 0 end
    return #buttons
end

local function inventoryOf(item)
    if not item then return nil end
    local okContainer, isContainer = pcall(function() return item:IsInventoryContainer() end)
    if not okContainer or not isContainer then return nil end
    local okInventory, inventory = pcall(function() return item:getInventory() end)
    return okInventory and inventory or nil
end

local function isListed(page, inventory)
    if not inventory or type(page.backpacks) ~= "table" then return false end
    for _, button in ipairs(page.backpacks) do
        if button and button.inventory == inventory then return true end
    end
    return false
end

local function refresh(eventName, eventPlayer)
    if eventPlayer == nil then
        if not nonLocalSkipTraced then
            nonLocalSkipTraced = true
            trace("event=" .. eventName .. " result=skipped reason=event-character-unavailable")
        end
        return
    end
    if type(getSpecificPlayer) ~= "function" then
        trace("event=" .. eventName .. " result=fallback reason=player-api-unavailable")
        return
    end
    local okPlayer, player = pcall(getSpecificPlayer, 0)
    if not okPlayer then
        trace("event=" .. eventName .. " result=fallback reason=player-lookup-failed error=" .. tostring(player))
        return
    end
    if not player then
        trace("event=" .. eventName .. " result=fallback reason=local-player-unavailable")
        return
    end
    if eventPlayer ~= player then
        if not nonLocalSkipTraced then
            nonLocalSkipTraced = true
            trace("event=" .. eventName .. " result=skipped reason=event-character-not-local-player")
        end
        return
    end
    if type(getPlayerInventory) ~= "function" then
        trace("event=" .. eventName .. " result=fallback reason=inventory-page-api-unavailable")
        return
    end
    local okPage, page = pcall(getPlayerInventory, 0)
    if not okPage then
        trace("event=" .. eventName .. " result=fallback reason=inventory-page-lookup-failed error=" .. tostring(page))
        return
    end
    if not page or type(page.refreshBackpacks) ~= "function" then
        trace("event=" .. eventName .. " result=fallback reason=refreshBackpacks-unavailable")
        return
    end

    local before = countButtons(page)
    local okSecondary, secondary = pcall(function()
        if type(player.getSecondaryHandItem) == "function" then
            return player:getSecondaryHandItem()
        end
        return nil
    end)
    if not okSecondary then
        trace("event=" .. eventName .. " result=fallback reason=secondary-hand-read-failed error=" .. tostring(secondary))
        secondary = nil
    end
    local secondaryInventory = inventoryOf(secondary)
    local okRefresh, err = pcall(page.refreshBackpacks, page)

    local screen = ViewpointInvScreen and ViewpointInvScreen.instance
    if screen then screen.dirty = true end

    local after = countButtons(page)
    if not okRefresh then
        trace("event=" .. eventName .. " result=fallback reason=refresh-call-failed error=" .. tostring(err))
    elseif secondaryInventory and not isListed(page, secondaryInventory) then
        trace("event=" .. eventName .. " result=fallback reason=secondary-container-not-listed buttons="
            .. tostring(before) .. "->" .. tostring(after))
    else
        local state = secondaryInventory and "listed" or "none"
        trace("event=" .. eventName .. " result=refreshed secondary-container=" .. state
            .. " buttons=" .. tostring(before) .. "->" .. tostring(after))
    end
end

local function subscribe(eventName, event, label)
    if event and type(event.Add) == "function" then
        event.Add(function(player)
            local function runRefresh()
                local ok, err = pcall(refresh, label, player)
                if not ok then
                    trace("event=" .. label .. " result=protected-failure error=" .. tostring(err))
                end
            end

            -- Clothing callbacks can fire before ISInventoryPage's next rebuild sees
            -- the changed worn-item state. Defer one tick so all equipped containers
            -- are enumerated from the final player state.
            if label == "clothing" and Events and Events.OnTick
                    and type(Events.OnTick.Add) == "function"
                    and type(Events.OnTick.Remove) == "function" then
                local callback
                callback = function()
                    Events.OnTick.Remove(callback)
                    runRefresh()
                end
                Events.OnTick.Add(callback)
                trace("event=clothing result=scheduled reason=post-update-tick")
            else
                runRefresh()
            end
        end)
    else
        trace("event=" .. label .. " result=fallback reason=" .. eventName .. "-unavailable")
    end
end

if Events then
    subscribe("OnEquipPrimary", Events.OnEquipPrimary, "primary")
    subscribe("OnEquipSecondary", Events.OnEquipSecondary, "secondary")
    subscribe("OnClothingUpdated", Events.OnClothingUpdated, "clothing")
else
    trace("event=register result=fallback reason=Events-unavailable")
end
