local TRACE_LIMIT = 24
local traceCount = 0
local DELETE_KIND = "chilaSedaDeleteSelected"
local DELETE_ALL_KIND = "chilaSedaDeleteAllNearby"
local DELETE_SOURCE = "viewpoint-native-inventory-footer"
local PLAYER = 0

local function trace(event, result, selected, reason)
    if rawget(_G, "ChilaSedaViewpointNativeInventoryDeleteTraceEnabled") == false
            or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print("[ChilaSeda_ViewpointNativeInventoryDelete] event=" .. tostring(event)
        .. " result=" .. tostring(result)
        .. " selected=" .. tostring(selected or 0)
        .. " reason=" .. tostring(reason or "-"))
end

local grid = rawget(_G, "ViewpointInvGrid")
local screen = rawget(_G, "ViewpointInvScreen")
local style = rawget(_G, "ViewpointInvStyle")
local data = rawget(_G, "ViewpointInvData")

if not grid or type(grid.footer) ~= "function"
        or not screen or type(screen.click) ~= "function" or type(screen.track) ~= "function"
        or not style or type(style.button) ~= "function" or type(style.rect) ~= "function"
        or type(style.fit) ~= "function" or type(style.text) ~= "function"
        or type(style.weight) ~= "function" or type(style.icon) ~= "function"
        or type(getTexture) ~= "function" or type(data) ~= "table"
        or type(data.chosen) ~= "function" or type(data.items) ~= "function"
        or type(data.words) ~= "function" or type(getText) ~= "function"
        or type(getTextManager) ~= "function" then
    trace("install", "fallback", 0, "missing-viewpoint-ui-api")
    return
end

local function loadIcon(path)
    local ok, texture = pcall(getTexture, path)
    return ok and texture or nil
end

local function loadContextMenuIcon(optionKey, fallbackPath)
    local contextIcons = rawget(_G, "ContextMenuIcons")
    local preferences = contextIcons and contextIcons.preferences
    local packName = preferences and preferences.iconPackName
    local pack = packName and contextIcons.iconPacks and contextIcons.iconPacks[packName]
    local inventory = pack and pack.options and pack.options.inventory
    local details = inventory and inventory[optionKey]
    if type(details) == "table" then details = details.iconTextureName end

    local path
    if type(details) == "string" and details ~= "" then
        local folderName = pack.settings and pack.settings.textureFolderName or packName
        path = "media/ui/cmi/" .. tostring(folderName) .. "/" .. details
        local texture = loadIcon(path)
        if texture then return texture, path end
    end

    local texture = fallbackPath and loadIcon(fallbackPath) or nil
    if texture then return texture, fallbackPath end
    return nil, path or "unavailable"
end

local function loadContextDeleteIcon()
    local texture = loadIcon("media/ui/LootableMaps/map_garbage.png")
    if texture then return texture, "media/ui/LootableMaps/map_garbage.png" end
    if type(getScriptManager) == "function" then
        local okManager, manager = pcall(getScriptManager)
        if okManager and manager and type(manager.FindItem) == "function" then
            local okItem, item = pcall(manager.FindItem, manager, "Base.Garbagebag")
            if okItem and item and type(item.getNormalTexture) == "function" then
                local okTexture, itemTexture = pcall(item.getNormalTexture, item)
                if okTexture and itemTexture then return itemTexture, "Base.Garbagebag" end
            end
        end
    end
    texture = loadIcon("media/ui/trashIcon.png")
    if texture then return texture, "media/ui/trashIcon.png" end
    return nil, "unavailable"
end

local trashIcon, trashIconSource = loadContextDeleteIcon()
trace("trash-icon", trashIcon and "ready" or "fallback", 0,
    "source=" .. tostring(trashIconSource))

local deleteAllIcon = trashIcon or loadIcon("media/ui/Entity/icon_clear_fluids.png")
trace("delete-all-icon", deleteAllIcon and "ready" or "fallback", 0,
    trashIcon and "reuse=context-menu-delete-icon" or "vanilla-fallback=media/ui/Entity/icon_clear_fluids.png")

local takeIcon, takeIconSource = loadContextMenuIcon("ContextMenu_Grab_all",
    "media/ui/inventoryPanes/TakeSameTypeOneContainer.png")
local sendIcon, sendIconSource = loadContextMenuIcon("ContextMenu_Drop",
    "media/ui/MP/mp_ui_droplist.png")
local clearIcon, clearIconSource = loadContextMenuIcon("UI_chat_Clear",
    "media/ui/inventoryPanes/Tickbox_Cross.png")
local buttonIcons = { take = takeIcon, send = sendIcon, clear = clearIcon }
trace("action-icons", "ready", 0,
    "take=" .. tostring(takeIconSource) .. " drop=" .. tostring(sendIconSource)
        .. " clear=" .. tostring(clearIconSource))

local function deleteApi()
    local helper = rawget(_G, "ChilaSedaConfirmItemDelete")
    if type(helper) == "table" and type(helper.confirmSelectedInventoryItems) == "function" then
        return helper
    end
    return nil
end

local function deleteLabel()
    local key = "UI_ChilaSeda_DeleteItem_Button"
    local label = getText(key)
    if not label or label == key then label = getText("UI_ChilaSeda_DeleteItem_OptionOne") end
    return label or "Delete"
end

local function addHit(target, x, y, w, h)
    target.x, target.y, target.w, target.h = x, y, w, h
    table.insert(target.grid.hits, { x = x, y = y, w = w, h = h, target = target })
end

local originalHeader = grid.header
if type(originalHeader) == "function" and type(style.textRight) == "function" then
    grid.header = function(self, ui, section, shown, x, y, w, view, ...)
        local before = #self.hits
        local label = getText("UI_ChilaSeda_DeleteAllContainer_Button")
        if not label or label == "UI_ChilaSeda_DeleteAllContainer_Button" then label = "Borrar todo" end
        local m = self.m
        local eligible = (not section.mine or section.main == false) and not section.locked
            and type(section.stacks) == "table" and #section.stacks > 0
        local buttonWidth = deleteAllIcon and m.header
            or getTextManager():MeasureStringX(UIFont.Small, label) + m.pad * 2
        local headerWidth = eligible and (w - buttonWidth - m.pad) or w
        local results = { pcall(originalHeader, self, ui, section, shown,
            x, y, headerWidth, view, ...) }
        if not results[1] then error(results[2]) end

        if not eligible then
            return unpack(results, 2)
        end
        local takeAllHit
        for index = before + 1, #self.hits do
            local hit = self.hits[index]
            local target = hit and hit.target
            if target and target.kind == "takeAll" and target.section == section then
                takeAllHit = hit
                break
            end
        end
        if not takeAllHit then
            trace("header", "fallback", 0, "take-all-hit-not-found")
            return unpack(results, 2)
        end
        takeAllHit.target.x, takeAllHit.target.y = takeAllHit.x, takeAllHit.y
        takeAllHit.target.w, takeAllHit.target.h = takeAllHit.w, takeAllHit.h

        local xButton = x + w - m.pad - buttonWidth
        local buttonY, buttonH = takeAllHit.y, takeAllHit.h
        local takeAllLabel = getText("IGUI_invpage_Loot_all")
        local over = view and view.hover and view.hover.kind == DELETE_ALL_KIND
            and view.hover.section == section
        local off = deleteApi() == nil
        local takeOver = view and view.hover and view.hover.kind == "takeAll"
            and view.hover.section == section
        style.button(ui, m, takeAllHit.x, takeAllHit.y, takeAllHit.w, takeAllHit.h,
            buttonIcons.take and "" or takeAllLabel, takeOver, false, true)
        if buttonIcons.take then
            local size = math.max(1, math.min(takeAllHit.h - m.pad * 2, m.font * 2))
            style.icon(ui, buttonIcons.take, takeAllHit.x + math.floor((takeAllHit.w - size) / 2),
                takeAllHit.y + math.floor((takeAllHit.h - size) / 2), size, takeOver and 1 or 0.9)
            takeAllHit.target.label = takeAllLabel
        else
            trace("take-all-icon", "fallback", 0, "vanilla-take-icon-unavailable")
        end
        style.button(ui, m, xButton, buttonY, buttonWidth, buttonH,
            deleteAllIcon and "" or label, over, off, false)
        if deleteAllIcon then
            local iconSize = math.max(1, math.min(buttonH - m.pad * 2, m.font))
            style.icon(ui, deleteAllIcon, xButton + math.floor((buttonWidth - iconSize) / 2),
                buttonY + math.floor((buttonH - iconSize) / 2), iconSize, over and 1 or 0.9)
        end
        addHit({ grid = self, kind = DELETE_ALL_KIND, section = section, label = label },
            xButton, buttonY, buttonWidth, buttonH)
        trace("header", off and "disabled" or "ready", #section.stacks,
            "nearby-container layout=reserved header-width=" .. tostring(headerWidth))
        return unpack(results, 2)
    end
else
    trace("header", "fallback", 0, "header-or-layout-api-unavailable")
end

local originalTrack = screen.track
screen.track = function(self, ...)
    local result = originalTrack(self, ...)
    local hover = self.hover
    if hover and (hover.kind == "takeAll" or hover.kind == DELETE_ALL_KIND
            or hover.kind == "sendSelected" or hover.kind == DELETE_KIND
            or hover.kind == "clearSelected") and hover.y then
        local m = self.m
        self.pointer = {
            x = hover.x + math.floor(hover.w / 2),
            y = hover.y - ((m and m.font or 14) * 2 + (m and m.pad or 4) * 2 + 20),
        }
    end
    return result
end

local originalFooter = grid.footer
grid.footer = function(self, ui, view, chosen, y)
    if type(chosen) ~= "table" or type(self.hits) ~= "table" or type(self.m) ~= "table" then
        trace("footer", "fallback", 0, "invalid-grid-state")
        return originalFooter(self, ui, view, chosen, y)
    end

    local m = self.m
    local x, w, h = self.x + m.pad, self.w - m.pad * 2, m.header
    addHit({ grid = self, kind = "footer" }, x, y - 1, w, h)
    style.rect(ui, x, y - 1, w, 1, style.panelEdge)
    local right = x + w
    local selectedCount, load = 0, 0
    for _, stack in ipairs(chosen) do
        selectedCount = selectedCount + (stack.count or #(stack.items or {}))
        load = load + (stack.weight or 0)
    end

    local apiReady = deleteApi() ~= nil
    local buttons = {
        { kind = "sendSelected", label = getText(self.mine and "ContextMenu_Drop" or "ContextMenu_Grab"),
            icon = self.mine and buttonIcons.send or buttonIcons.take, strong = true },
        { kind = DELETE_KIND, label = deleteLabel(), icon = trashIcon, off = selectedCount == 0 or not apiReady },
        { kind = "clearSelected", label = getText("UI_chat_Clear"), icon = buttonIcons.clear },
    }
    for _, button in ipairs(buttons) do
        local width = button.icon and math.max(h - 2, m.font + m.pad * 2)
            or getTextManager():MeasureStringX(UIFont.Small, button.label) + m.pad * 2
        local xButton = right - width
        local over = view and view.hover and view.hover.kind == button.kind and view.hover.grid == self
        style.button(ui, m, xButton, y + 2, width, h - 4, button.icon and "" or button.label,
            over, button.off or false, button.strong or false)
        if button.icon then
            local size = math.max(1, math.min(h - m.pad * 3, m.font + m.pad))
            style.icon(ui, button.icon, xButton + math.floor((width - size) / 2),
                y + 2 + math.floor((h - 4 - size) / 2), size,
                button.off and 0.45 or over and 1 or 0.9)
        end
        addHit({ grid = self, kind = button.kind, label = button.label }, xButton, y + 2, width, h - 4)
        right = xButton - m.pad
    end

    local summary = style.fit(
        data.words("Selected", "%1 selected, %2 weight", selectedCount, style.weight(load)),
        right - x - m.pad
    )
    style.text(ui, summary, x + m.pad, y + math.floor((h - m.font) / 2), style.muted)
end

local originalClick = screen.click
screen.click = function(self, hit)
    if not hit or (hit.kind ~= DELETE_KIND and hit.kind ~= DELETE_ALL_KIND) then
        return originalClick(self, hit)
    end
    if not hit.grid then
        trace("click", "fallback", 0, "missing-inventory-grid")
        return
    end

    if hit.kind == DELETE_ALL_KIND then
        local section = hit.section
        local ownBackpack = section and section.mine and section.main == false
        if not section or (section.mine and not ownBackpack) or section.locked then
            trace("delete-all", "fallback", 0, "invalid-or-locked-container-section")
            return
        end
        local okItems, items = pcall(function() return data.items(section.stacks or {}) end)
        if not okItems or type(items) ~= "table" then
            trace("delete-all", "fallback", 0, "container-items-unavailable")
            return
        end
        if #items == 0 then
            trace("delete-all", "skipped", 0, "empty-container")
            return
        end
        local helper = deleteApi()
        if not helper then
            trace("delete-all", "fallback", #items, "delete-api-unavailable")
            return
        end
        local ok, opened, result, selected = pcall(function()
            return helper.confirmSelectedInventoryItems(PLAYER, items,
                "viewpoint-native-inventory-delete-all")
        end)
        if not ok then
            trace("delete-all", "fallback", #items, "delete-api-error")
            return
        end
        if opened then self.selected = {} end
        trace("delete-all", opened and "confirmation-open" or "fallback",
            selected or #items, result or "-")
        return
    end

    local okStacks, stacks = pcall(function()
        return data.chosen(hit.grid, self.selected or {})
    end)
    if not okStacks or type(stacks) ~= "table" then
        trace("click", "fallback", 0, "selected-stacks-unavailable")
        return
    end
    local okItems, items = pcall(function() return data.items(stacks) end)
    if not okItems or type(items) ~= "table" then
        trace("click", "fallback", 0, "selected-items-unavailable")
        return
    end
    if #items == 0 then
        trace("click", "skipped", 0, "empty-selection")
        return
    end

    local helper = deleteApi()
    if not helper then
        trace("click", "fallback", #items, "delete-api-unavailable")
        return
    end
    local source = hit.grid.mine and DELETE_SOURCE or (DELETE_SOURCE .. "-nearby")
    local ok, opened, result, selected = pcall(function()
        return helper.confirmSelectedInventoryItems(PLAYER, items, source)
    end)
    if not ok then
        trace("click", "fallback", #items, "delete-api-error")
        return
    end
    if opened then self.selected = {} end
    trace("click", opened and "confirmation-open" or "fallback",
        selected or #items, result or "-")
end

trace("install", "ready", 0, "native-delete-footer-and-confirmation-hooked")
