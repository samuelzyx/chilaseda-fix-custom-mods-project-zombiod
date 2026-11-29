local TRACE_LIMIT = 24
local traceCount = 0
local DELETE_KIND = "chilaSedaDeleteSelected"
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
        or not screen or type(screen.click) ~= "function"
        or not style or type(style.button) ~= "function" or type(style.rect) ~= "function"
        or type(style.fit) ~= "function" or type(style.text) ~= "function"
        or type(style.weight) ~= "function" or type(data) ~= "table"
        or type(data.chosen) ~= "function" or type(data.items) ~= "function"
        or type(data.words) ~= "function" or type(getText) ~= "function"
        or type(getTextManager) ~= "function" then
    trace("install", "fallback", 0, "missing-viewpoint-ui-api")
    return
end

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
    table.insert(target.grid.hits, { x = x, y = y, w = w, h = h, target = target })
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
        { kind = "sendSelected", label = getText(self.mine and "ContextMenu_Drop" or "ContextMenu_Grab"), strong = true },
        { kind = DELETE_KIND, label = deleteLabel(), off = selectedCount == 0 or not apiReady },
        { kind = "clearSelected", label = getText("UI_chat_Clear") },
    }
    for _, button in ipairs(buttons) do
        local width = getTextManager():MeasureStringX(UIFont.Small, button.label) + m.pad * 2
        local xButton = right - width
        local over = view and view.hover and view.hover.kind == button.kind and view.hover.grid == self
        style.button(ui, m, xButton, y + 2, width, h - 4, button.label,
            over, button.off or false, button.strong or false)
        addHit({ grid = self, kind = button.kind }, xButton, y + 2, width, h - 4)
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
    if not hit or hit.kind ~= DELETE_KIND then return originalClick(self, hit) end
    if not hit.grid then
        trace("click", "fallback", 0, "missing-inventory-grid")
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
