ViewpointVehicleTreeCollisionScan = ViewpointVehicleTreeCollisionScan or {}

local Scan = ViewpointVehicleTreeCollisionScan
local TRACE_ENABLED = true
local TRACE_LIMIT = 16
local traceCount = 0
local activeByPlayer = {}
local lastHiddenReason = {}
local cachedTreeTilesByPlayer = {}
local pendingClosedWindowByPlayer = {}
local restoreClosedWindowByPlayer = {}
local scanTick = 0
local RADIUS = 50
local TREE_COLOR = { r = 1.0, g = 0.0, b = 0.88, a = 0.88 }
local floorSprite

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print("[ChilaSeda_ViewpointTreeCollisionScan] " .. tostring(message))
end

local function call(object, method, ...)
    local fn = object and object[method]
    if type(fn) ~= "function" then return false, nil end
    local ok, value = pcall(fn, object, ...)
    return ok, value
end

local function hasChopTreeTool(player)
    if not player then return false end
    local okPrimary, primary = call(player, "getPrimaryHandItem")
    local okSecondary, secondary = call(player, "getSecondaryHandItem")
    if okPrimary and primary and not primary:isBroken() and primary:hasTag(ItemTag.CHOP_TREE) then return true end
    if okSecondary and secondary and not secondary:isBroken() and secondary:hasTag(ItemTag.CHOP_TREE) then return true end

    local okInventory, inventory = call(player, "getInventory")
    if not okInventory or not inventory then return false end
    local predicate = function(item)
        return item and not item:isBroken() and item:hasTag(ItemTag.CHOP_TREE)
    end
    local okAxes, axes = call(inventory, "getAllEvalRecurse", predicate)
    if not okAxes or not axes then return false end
    local okSize, size = call(axes, "size")
    return okSize and type(size) == "number" and size > 0
end

local function hasOpenWindowOrBrokenGlass(player, vehicle)
    local okPart, part = call(vehicle, "getClosestWindow", player)
    if not okPart or not part then return false, "window-missing" end
    local okWindow, window = call(part, "getWindow")
    if not okWindow or not window then return false, "window-missing" end
    local okDestroyed, destroyed = call(window, "isDestroyed")
    if okDestroyed and destroyed == true then return true, "glass-broken" end
    local okOpen, open = call(window, "isOpen")
    if okOpen and open == true then return true, "window-open" end
    local okOpenable, openable = call(window, "isOpenable")
    if okOpenable and openable == false then return false, "window-cannot-open" end
    return false, "window-needs-lowering"
end

local function viewpointIsOn()
    if not (Viewpoint and Viewpoint.Loot and type(Viewpoint.Loot.viewOn) == "function") then return false end
    local ok, enabled = pcall(Viewpoint.Loot.viewOn)
    return ok and enabled == true
end

function Scan.eligibility(player, vehicle)
    local reasons = {}
    if not player or not vehicle then return false, { "not-in-vehicle" } end
    local windowReady, windowReason = hasOpenWindowOrBrokenGlass(player, vehicle)
    if not windowReady then
        reasons[#reasons + 1] = windowReason
    end
    if not hasChopTreeTool(player) then
        reasons[#reasons + 1] = "axe-unavailable"
    end
    return #reasons == 0, reasons
end

local function restoreInitialWindow(playerNum, player, reason)
    local part = restoreClosedWindowByPlayer[playerNum]
    restoreClosedWindowByPlayer[playerNum] = nil
    pendingClosedWindowByPlayer[playerNum] = nil
    if not part or not player then return end
    local okWindow, window = call(part, "getWindow")
    if not okWindow or not window then
        trace("result=fallback reason=restore-window-unavailable")
        return
    end
    local okDestroyed, destroyed = call(window, "isDestroyed")
    if okDestroyed and destroyed then return end
    local okOpen, open = call(window, "isOpen")
    if not okOpen or not open then return end
    if not (ISVehiclePartMenu and type(ISVehiclePartMenu.onOpenCloseWindow) == "function") then
        trace("result=fallback reason=vanilla-window-action-unavailable")
        return
    end
    local okRestore = pcall(ISVehiclePartMenu.onOpenCloseWindow, player, part, false)
    trace("result=" .. (okRestore and "restore-queued" or "fallback") .. " reason="
        .. (okRestore and tostring(reason) or "restore-action-failed"))
end

local function stopScan(playerNum, player, reason)
    if not activeByPlayer[playerNum] then return end
    activeByPlayer[playerNum] = nil
    cachedTreeTilesByPlayer[playerNum] = nil
    restoreInitialWindow(playerNum, player, reason)
    trace("result=disabled reason=" .. tostring(reason) .. " player=" .. tostring(playerNum))
end

local function showBlockedNotice(player, reason)
    local keys = {
        ["axe-unavailable"] = "UI_ChilaSeda_ViewpointTreeScan_BlockedNoAxe",
        ["window-needs-lowering"] = "UI_ChilaSeda_ViewpointTreeScan_BlockedWindow",
        ["window-cannot-open"] = "UI_ChilaSeda_ViewpointTreeScan_BlockedWindowUnavailable",
        ["window-missing"] = "UI_ChilaSeda_ViewpointTreeScan_BlockedWindowUnavailable",
    }
    local key = keys[reason] or "UI_ChilaSeda_ViewpointTreeScan_BlockedWindow"
    local okText, message = pcall(getText, key)
    if okText and type(message) == "string" and HaloTextHelper
            and type(HaloTextHelper.addText) == "function" then
        local ok = pcall(HaloTextHelper.addText, player, message, " ", 255, 105, 97)
        if ok then return true end
    end
    trace("result=fallback reason=halo-note-unavailable condition=" .. tostring(reason))
    return false
end

function Scan.toggle(player)
    if not player then return false, "player-unavailable" end
    local playerNum = player:getPlayerNum()
    if activeByPlayer[playerNum] then
        stopScan(playerNum, player, "user-toggle")
        return false, "disabled"
    end
    local vehicle = player:getVehicle()
    local eligible, reasons = Scan.eligibility(player, vehicle)
    if not eligible then
        for _, reason in ipairs(reasons) do
            if reason == "window-needs-lowering" then
                local okPart, part = call(vehicle, "getClosestWindow", player)
                if okPart and part then pendingClosedWindowByPlayer[playerNum] = part end
            end
            showBlockedNotice(player, reason)
        end
        trace("result=blocked reasons=" .. table.concat(reasons, ","))
        return false, table.concat(reasons, ",")
    end
    activeByPlayer[playerNum] = true
    restoreClosedWindowByPlayer[playerNum] = pendingClosedWindowByPlayer[playerNum]
    pendingClosedWindowByPlayer[playerNum] = nil
    cachedTreeTilesByPlayer[playerNum] = Scan.findTreeTiles(vehicle)
    lastHiddenReason[playerNum] = nil
    trace("result=enabled radiusTiles=" .. tostring(RADIUS) .. " treeTiles="
        .. tostring(#cachedTreeTilesByPlayer[playerNum]) .. " color=magenta player=" .. tostring(playerNum))
    return true, "enabled"
end

function Scan.findTreeTiles(vehicle)
    if not vehicle then return {} end
    local x, y, z = math.floor(vehicle:getX()), math.floor(vehicle:getY()), math.floor(vehicle:getZ())
    local cell = getCell()
    local tiles = {}
    for dx = -RADIUS, RADIUS do
        for dy = -RADIUS, RADIUS do
            if dx * dx + dy * dy <= RADIUS * RADIUS then
                local square = cell:getGridSquare(x + dx, y + dy, z)
                if square and square:HasTree() then
                    tiles[#tiles + 1] = { x = x + dx, y = y + dy, z = z }
                end
            end
        end
    end
    return tiles
end

local function drawTreeTiles(playerNum)
    if not floorSprite then
        floorSprite = IsoSprite.new()
        floorSprite:LoadSingleTexture("carpentry_02_56")
    end
    local tiles = cachedTreeTilesByPlayer[playerNum] or {}
    for _, tile in ipairs(tiles) do
        floorSprite:RenderGhostTileColor(tile.x, tile.y, tile.z,
            TREE_COLOR.r, TREE_COLOR.g, TREE_COLOR.b, TREE_COLOR.a)
    end
    return #tiles
end

function Scan.refresh()
    scanTick = scanTick + 1
    if scanTick % 6 ~= 0 then return end
    if not viewpointIsOn() then
        for playerNum in pairs(activeByPlayer) do
            stopScan(playerNum, getSpecificPlayer(playerNum), "viewpoint-off")
        end
        return
    end
    for playerNum = 0, getNumActivePlayers() - 1 do
        if activeByPlayer[playerNum] then
            local player = getSpecificPlayer(playerNum)
            local vehicle = player and player:getVehicle()
            local eligible, reasons = Scan.eligibility(player, vehicle)
            if eligible then
                cachedTreeTilesByPlayer[playerNum] = Scan.findTreeTiles(vehicle)
                lastHiddenReason[playerNum] = nil
            else
                local reason = table.concat(reasons, ",")
                stopScan(playerNum, player, reason)
                if lastHiddenReason[playerNum] ~= reason then
                    lastHiddenReason[playerNum] = reason
                    trace("result=hidden reason=" .. tostring(reason) .. " player=" .. tostring(playerNum))
                end
            end
        end
    end
end

function Scan.render()
    if not viewpointIsOn() then return end
    local count = getNumActivePlayers()
    for playerNum = 0, count - 1 do
        if activeByPlayer[playerNum] then
            local player = getSpecificPlayer(playerNum)
            local vehicle = player and player:getVehicle()
            if vehicle then
                drawTreeTiles(playerNum)
            else
                stopScan(playerNum, player, "not-in-vehicle")
                if lastHiddenReason[playerNum] ~= "not-in-vehicle" then
                    lastHiddenReason[playerNum] = "not-in-vehicle"
                    trace("result=hidden reason=not-in-vehicle player=" .. tostring(playerNum))
                end
            end
        end
    end
end

local function addRadialOption(player)
    if not viewpointIsOn() then return end
    local vehicle = player and player:getVehicle()
    if not vehicle then return end
    local playerNum = player:getPlayerNum()
    local active = activeByPlayer[playerNum] == true
    local eligible = Scan.eligibility(player, vehicle)
    local menu = getPlayerRadialMenu(playerNum)
    if not menu or not menu:isReallyVisible() then return end
    local labelKey = active and "UI_ChilaSeda_ViewpointTreeScan_Disable"
        or eligible and "UI_ChilaSeda_ViewpointTreeScan_Enable"
        or "UI_ChilaSeda_ViewpointTreeScan_Blocked"
    local label = getText(labelKey)
    if type(menu.slices) == "table" then
        for _, slice in ipairs(menu.slices) do
            local command = slice and slice.command
            if slice and slice.text == label and type(command) == "table" and command[1] == Scan.toggle then
                trace("result=radial-option-skip reason=already-added player=" .. tostring(playerNum))
                return
            end
        end
    end
    menu:addSlice(label, getTexture("media/ui/chop_tree.png"), Scan.toggle, player)
    trace("result=radial-option player=" .. tostring(playerNum) .. " active=" .. tostring(active)
        .. " eligible=" .. tostring(eligible) .. " label=" .. tostring(labelKey))
end

local wrappedRadialMethod
local function installRadialHook(reason)
    if not (ISVehicleMenu and type(ISVehicleMenu.showRadialMenu) == "function") then return false end
    if ISVehicleMenu.showRadialMenu == wrappedRadialMethod then return true end
    local original = ISVehicleMenu.showRadialMenu
    local wrapped = function(player, ...)
        local result = original(player, ...)
        addRadialOption(player)
        return result
    end
    wrappedRadialMethod = wrapped
    ISVehicleMenu.showRadialMenu = wrapped
    trace("result=radial-hook-installed reason=" .. tostring(reason or "initial"))
    return true
end

if Events and Events.OnPostRender and type(Events.OnPostRender.Add) == "function" then
    Events.OnPostRender.Add(Scan.render)
else
    trace("result=fallback reason=OnPostRender-unavailable")
end

if Events and Events.OnTick and type(Events.OnTick.Add) == "function" then
    Events.OnTick.Add(Scan.refresh)
else
    trace("result=fallback reason=OnTick-unavailable")
end

if not installRadialHook() and Events and Events.OnGameStart then
    Events.OnGameStart.Add(installRadialHook)
end
if Events and Events.OnTick and type(Events.OnTick.Add) == "function" then
    Events.OnTick.Add(function() installRadialHook("tick-reinstall") end)
end
