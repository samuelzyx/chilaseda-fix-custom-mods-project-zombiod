require "ISUI/ISUIElement"

local TRACE_ENABLED = true
local TRACE_LIMIT = 4
local traceCount = 0
local lastTraceKey = nil

local PlacementRotatePrompt = ISUIElement:derive("ChilaSedaViewpointPlacementRotatePrompt")

function PlacementRotatePrompt:new()
    local element = ISUIElement.new(self, 0, 0, 1, 1)
    element.anchorLeft, element.anchorTop = true, true
    element.text = nil
    return element
end

function PlacementRotatePrompt:prerender()
    local core = type(getCore) == "function" and getCore() or nil
    if not core or not core.getScreenWidth or not core.getScreenHeight then return end
    local font = UIFont and (UIFont.Small or UIFont.Medium) or nil
    local text = self.text
    if not text then return end
    local width = #text * 8 + 20
    local lineHeight = 22
    if type(getTextManager) == "function" and font then
        local okWidth, measured = pcall(function() return getTextManager():MeasureStringX(font, text) end)
        local okHeight, measuredHeight = pcall(function() return getTextManager():getFontHeight(font) end)
        if okWidth and type(measured) == "number" then width = measured + 20 end
        if okHeight and type(measuredHeight) == "number" then lineHeight = measuredHeight + 8 end
    end
    self.promptWidth = width
    self.promptHeight = lineHeight
    self.promptX = math.max(4, (core:getScreenWidth() - width) / 2)
    self.promptY = math.max(4, core:getScreenHeight() - lineHeight - 58)
end

function PlacementRotatePrompt:render()
    if not self.text or not self.promptWidth then return end
    local font = UIFont and (UIFont.Small or UIFont.Medium) or nil
    self:drawRect(self.promptX, self.promptY, self.promptWidth, self.promptHeight, 0.82, 0.02, 0.02, 0.02)
    self:drawTextCentre(self.text, self.promptX + self.promptWidth / 2, self.promptY + 3,
        1, 1, 0.76, 0.32, font)
end

local prompt = PlacementRotatePrompt:new()
prompt:initialise()
prompt:addToUIManager()
pcall(function() prompt:backMost() end)

local function viewOn()
    local api = Viewpoint and Viewpoint.Loot
    if not api or type(api.viewOn) ~= "function" then return false end
    local ok, result = pcall(api.viewOn)
    return ok and result == true
end

local function keyName(key)
    if type(getKeyName) == "function" then
        local ok, value = pcall(getKeyName, key)
        if ok and type(value) == "string" and value ~= "" then return value end
    end
    if Keyboard and type(Keyboard.getKeyName) == "function" then
        local ok, value = pcall(Keyboard.getKeyName, key)
        if ok and type(value) == "string" and value ~= "" then return value end
    end
    return tostring(key)
end

local function currentHint()
    if not viewOn() or not getCell then return nil end
    local okDrag, cell = pcall(getCell)
    if not okDrag or not cell then return nil end
    local okCursor, cursor = pcall(function() return cell:getDrag(0) end)
    if not okCursor or not cursor then return nil end

    local textKey
    local is3DItemCursor = false
    if cursor.Type == "ISMoveableCursor" then
        if not ISMoveableCursor or not ISMoveableCursor.mode or ISMoveableCursor.mode[0] ~= "place" then return nil end
        local props = cursor.currentMoveProps
        if not props or type(props.canRotateDirection) ~= "function" then return nil end
        local okRotate, canRotate = pcall(props.canRotateDirection, props)
        if not okRotate or canRotate ~= true then return nil end
        textKey = "IGUI_ChilaSeda_ViewpointRotatePlacement"
    elseif type(cursor.rotateKey) == "function" and type(cursor.nSprite) == "number" then
        textKey = "IGUI_ChilaSeda_ViewpointRotateBuildingPlacement"
    elseif cursor.Type == "ISPlace3DItemCursor" then
        textKey = "IGUI_Place3DItem_Rotate"
        is3DItemCursor = true
    else
        return nil
    end

    local key = getCore():getKey(KeybindId.ROTATE_BUILDING)
    local name = keyName(key)
    local text
    if is3DItemCursor then
        local shiftCode = Keyboard and Keyboard.KEY_LSHIFT
        local shiftName = shiftCode ~= nil and keyName(shiftCode) or "Shift"
        text = getText(textKey, name, shiftName)
    else
        text = getText(textKey, name)
    end
    if text == textKey then
        text = textKey == "IGUI_ChilaSeda_ViewpointRotatePlacement"
            and ("Rotate: " .. name .. " | Reverse: Shift + " .. name)
            or ("Rotate: " .. name)
    end
    if TRACE_ENABLED and traceCount < TRACE_LIMIT and lastTraceKey ~= name then
        lastTraceKey = name
        traceCount = traceCount + 1
        print("[ChilaSeda_ViewpointPlacementRotateHint] shown key=" .. name .. " cursor=" .. cursor.Type)
    end
    if is3DItemCursor and type(cursor.surfacesPossible) == "table"
        and #cursor.surfacesPossible > 1 and KeybindId.TOGGLE_MODE then
        local surfaceKey = keyName(getCore():getKey(KeybindId.TOGGLE_MODE))
        local surfaceText = getText("IGUI_Place3DItem_Surface", surfaceKey)
        if surfaceText and surfaceText ~= "IGUI_Place3DItem_Surface" then
            text = text .. "  |  " .. surfaceText
        end
    end
    return text
end

Events.OnPostRender.Add(function()
    prompt.text = currentHint()
end)
