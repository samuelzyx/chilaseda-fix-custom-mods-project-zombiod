ChilaSedaDismantleRecipeRequirementIcons = ChilaSedaDismantleRecipeRequirementIcons or {}

local TRACE_ENABLED = true
local TRACE_LIMIT = 24
local traceCount = 0
local TAG = "[ChilaSeda_RecipeRequirementIcons] "

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print(TAG .. message .. " trace=" .. tostring(traceCount) .. "/" .. tostring(TRACE_LIMIT))
end

local function highlightedColor(isMet)
    local method = isMet and "getGoodHighlitedColor" or "getBadHighlitedColor"
    local ok, color = pcall(function() return getCore()[method](getCore()) end)
    if not ok or not color then return { r = 1, g = 1, b = 1 } end
    local okR, r = pcall(function() return color:getR() end)
    local okG, g = pcall(function() return color:getG() end)
    local okB, b = pcall(function() return color:getB() end)
    if not okR or not okG or not okB then return { r = 1, g = 1, b = 1 } end
    return { r = r, g = g, b = b }
end

local function addIcon(icons, textureName, label, isMet)
    local ok, texture = pcall(getTexture, textureName)
    if not ok or not texture then
        trace("result=fallback reason=icon-unavailable icon=" .. textureName)
        return
    end
    local color = highlightedColor(isMet)
    icons[#icons + 1] = {
        texture = texture,
        label = label,
        color = color,
    }
end

function ChilaSedaDismantleRecipeRequirementIcons.decorateOption(option, recipe)
    if not option or not option.target or not recipe then return false end
    if option.chilaSedaRequirementIconsChecked then
        return option.chilaSedaRequirementIcons ~= nil
    end
    option.chilaSedaRequirementIconsChecked = true
    local player = option.target
    local icons = {}

    if type(recipe.canBeDoneInDark) == "function" then
        local ok, canBeDoneInDark = pcall(recipe.canBeDoneInDark, recipe)
        if ok and not canBeDoneInDark then
            local okDark, tooDark = pcall(function() return player:tooDarkToRead() end)
            addIcon(icons, "media/ui/craftingMenus/BuildProperty_Light_16.png",
                "IGUI_CraftingWindow_RequiresLight", okDark and not tooDark)
        end
    end

    if type(recipe.isAnySurfaceCraft) == "function" then
        local okSurface, requiresSurface = pcall(recipe.isAnySurfaceCraft, recipe)
        if okSurface and requiresSurface then
            local hasSurface = false
            local okLogic = pcall(function()
                local logic = HandcraftLogic.new(player, nil, nil)
                logic:setIsoObject(logic:findCraftSurface(player, 2))
                hasSurface = logic:getIsoObject() ~= nil
            end)
            addIcon(icons, "media/ui/craftingMenus/BuildProperty_Surface_16.png",
                "IGUI_CraftingWindow_RequiresSurface", okLogic and hasSurface)
        end
    end

    if type(recipe.needToBeLearn) == "function" then
        local okLearn, needsLearning = pcall(recipe.needToBeLearn, recipe)
        if okLearn and needsLearning then
            local okKnown, known = pcall(function() return player:isRecipeKnown(recipe, true) end)
            addIcon(icons, "media/ui/craftingMenus/BuildProperty_Book_16.png",
                "IGUI_CraftingWindow_RequiresLearning", okKnown and known)
        end
    end

    option.chilaSedaRequirementIcons = #icons > 0 and icons or nil
    if #icons > 0 then
        trace("result=decorated id=" .. tostring(recipe:getTranslationName()) .. " icons=" .. tostring(#icons))
        return true
    end
    trace("result=fallback reason=no-requirement-icons id=" .. tostring(recipe:getTranslationName()))
    return false
end

local function hasRequirementIcons(menu)
    for _, option in ipairs(menu and menu.options or {}) do
        if option and option.chilaSedaRequirementIcons then return true end
    end
    return false
end

local function requirementIconCount(menu)
    local count = 0
    for _, option in ipairs(menu and menu.options or {}) do
        count = math.max(count, #(option and option.chilaSedaRequirementIcons or {}))
    end
    return count
end

if ISContextMenu and ISContextMenu.calcWidth and not ISContextMenu.chilaSedaRequirementWidthHook then
    local originalCalcWidth = ISContextMenu.calcWidth
    ISContextMenu.calcWidth = function(self, ...)
        local width = originalCalcWidth(self, ...)
        if hasRequirementIcons(self) then return width + requirementIconCount(self) * 18 + 4 end
        return width
    end
    ISContextMenu.chilaSedaRequirementWidthHook = true
end

if ISContextMenu and ISContextMenu.render and not ISContextMenu.chilaSedaRequirementRenderHook then
    local originalRender = ISContextMenu.render
    ISContextMenu.render = function(self, ...)
        originalRender(self, ...)
        if not hasRequirementIcons(self) then return end

        local y = self.padTopBottom or 0
        if self.getScrollHeight and self.getScrollAreaHeight
                and self:getScrollHeight() > self:getScrollAreaHeight() then
            y = y + (self.scrollIndicatorHgt or 0)
        end
        local rowHeight = self.itemHgt or 0
        local iconSize = math.min(16, math.max(0, rowHeight - 12))
        local iconShiftY = math.max(0, (rowHeight - iconSize) / 2)
        local scrollY = self.getYScroll and self:getYScroll() or 0
        local viewportHeight = self.getScrollAreaHeight and self:getScrollAreaHeight() or self.height or 0
        for _, option in ipairs(self.options or {}) do
            local icons = option and option.chilaSedaRequirementIcons
            local rowY = y + scrollY
            local visible = rowY >= 0 and rowY + rowHeight <= viewportHeight
            if icons and iconSize > 0 and visible then
                local arrowSpace = option.subOption and 18 or 4
                local x = self.width - arrowSpace - iconSize
                for index = #icons, 1, -1 do
                    local icon = icons[index]
                    self:drawTextureScaledAspect(icon.texture, x, y + iconShiftY,
                        iconSize, iconSize, 1, icon.color.r, icon.color.g, icon.color.b)
                    x = x - iconSize - 2
                end
            end
            y = y + rowHeight
        end
    end
    ISContextMenu.chilaSedaRequirementRenderHook = true
end
