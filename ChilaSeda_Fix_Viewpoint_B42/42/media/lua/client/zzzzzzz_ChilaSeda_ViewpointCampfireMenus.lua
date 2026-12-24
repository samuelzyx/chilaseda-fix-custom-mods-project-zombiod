local TAG = "[ChilaSeda_ViewpointCampfireMenus] "
local TRACE_ENABLED = true
local MAX_TRACE_LINES = 32
local traceLines = 0
local tracedFuelSources = {}
local TENT_TAG = "[ChilaSeda_ViewpointTentMenus] "
local TENT_TRACE_ENABLED = true
local MAX_TENT_TRACE_LINES = 16
local tentTraceLines = 0
local tracedFuelSections = {}
local tracedFuelTooltips = {}
local buildingGroundMenu = false

local function trace(message)
    if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
    traceLines = traceLines + 1
    if type(print) == "function" then pcall(print, TAG .. message) end
end

local function traceTent(message)
    if not TENT_TRACE_ENABLED or tentTraceLines >= MAX_TENT_TRACE_LINES then return end
    tentTraceLines = tentTraceLines + 1
    if type(print) == "function" then pcall(print, TENT_TAG .. message) end
end

local VANILLA_TENT_SPRITES = {
    TileIndieStoneTentFrontLeft = true,
    TileIndieStoneTentBackLeft = true,
    TileIndieStoneTentFrontRight = true,
    TileIndieStoneTentBackRight = true,
    camping_01_3 = true,
    camping_01_2 = true,
    camping_01_0 = true,
    camping_01_1 = true,
    -- Build 42's Blue Tent is a separate multi-tile moveable, not a tarp tent.
    camping_04_32 = true,
}

local function looksLikeTentObject(object)
    if not object then return false end
    local okSprite, sprite = pcall(function() return object:getSprite() end)
    if okSprite and sprite then
        local okName, name = pcall(function() return sprite:getName() end)
        if okName and name and VANILLA_TENT_SPRITES[name] then return true end
    end
    local okProperties, properties = pcall(function() return object:getProperties() end)
    if not okProperties or not properties then return false end
    local okHas, hasCustomName = pcall(function() return properties:has("CustomName") end)
    if not okHas or not hasCustomName then return false end
    local okName, name = pcall(function() return properties:get("CustomName") end)
    return okName and (name == "Tent" or name == "Shelter")
end

local function includeTentGridObjects(worldobjects)
    if type(worldobjects) ~= "table" then return "fallback", "worldobjects-not-table" end
    local campingApi = camping
    local originalCount = #worldobjects
    local target = nil
    local fallbackReason = nil
    for index = 1, originalCount do
        local object = worldobjects[index]
        local isTent = false
        if campingApi and type(campingApi.isTentObject) == "function" then
            local okTent, result = pcall(campingApi.isTentObject, object)
            if okTent then isTent = result == true
            else fallbackReason = fallbackReason or "tent-detection-failed" end
        else
            fallbackReason = fallbackReason or "vanilla-tent-detection-api-unavailable"
        end
        if not isTent then isTent = looksLikeTentObject(object) end
        if isTent then
            target = object
            break
        end
    end

    if not target then return "not-tent", nil end

    local tentObjects, seen = { target }, { [target] = true }
    if campingApi and type(campingApi.getTentObjects) == "function" then
        local okParts, parts = pcall(campingApi.getTentObjects, target)
        if okParts and type(parts) == "table" then
            for _, part in ipairs(parts) do
                if part and not seen[part] then
                    seen[part] = true
                    tentObjects[#tentObjects + 1] = part
                end
            end
        else
            fallbackReason = fallbackReason or "tent-grid-lookup-failed"
        end
    else
        fallbackReason = fallbackReason or "vanilla-tent-grid-api-unavailable"
    end

    -- The vanilla camping helpers only know the older two-piece tarp tents.
    -- Build 42's Blue Tent is an eight-object IsoSpriteGrid, so add its complete
    -- native grid even when camping.getTentObjects() returns an empty table.
    local arrayListClass = ArrayList
    if arrayListClass and type(arrayListClass.new) == "function" then
        local okList, gridBuffer = pcall(arrayListClass.new)
        if okList and gridBuffer then
            local okGrid, gridObjects = pcall(function()
                return target:getSpriteGridObjectsIncludingSelf(gridBuffer)
            end)
			if okGrid and gridObjects then
                local okSize, count = pcall(function() return gridObjects:size() end)
                if okSize and type(count) == "number" then
                    for index = 0, count - 1 do
                        local okPart, part = pcall(function() return gridObjects:get(index) end)
                        if okPart and part and not seen[part] then
                            seen[part] = true
                            tentObjects[#tentObjects + 1] = part
                        end
                    end
                else
                    fallbackReason = fallbackReason or "tent-sprite-grid-size-failed"
                end
            else
                fallbackReason = fallbackReason or "tent-sprite-grid-lookup-failed"
            end
        else
            fallbackReason = fallbackReason or "tent-sprite-grid-buffer-unavailable"
        end
    else
        fallbackReason = fallbackReason or "tent-sprite-grid-api-unavailable"
    end

    -- Keep the selected tent group only: the original square list can also
    -- contain water/ground objects whose actions belong behind the tent.
    for index = #worldobjects, 1, -1 do worldobjects[index] = nil end
    for _, part in ipairs(tentObjects) do worldobjects[#worldobjects + 1] = part end

    if fallbackReason then
        return "fallback-isolated", fallbackReason .. ";parts=" .. tostring(#tentObjects)
    end
    return "isolated", "parts=" .. tostring(#tentObjects) .. ";excluded=" .. tostring(math.max(0, originalCount - 1))
end

local function campfireAtObject(object)
    if not object or not CCampfireSystem or not CCampfireSystem.instance then return nil end
    local okSquare, square = pcall(function() return object:getSquare() end)
    if not okSquare or not square then return nil end
    local okFire, campfire = pcall(function()
        return CCampfireSystem.instance:getLuaObjectOnSquare(square)
    end)
    return okFire and campfire or nil
end

local function fireSourceAtObject(object)
    if not object then return nil end
    local campfire = campfireAtObject(object)
    if campfire then
        local okObject, fireObject = pcall(function() return campfire:getIsoObject() end)
        return {
            kind = "campfire",
            object = okObject and fireObject or object,
            campfire = campfire,
        }
    end

    local okInteraction, isFireInteraction = pcall(function()
        return object:isFireInteractionObject()
    end)
    if not okInteraction or isFireInteraction ~= true then return nil end

    local okFuel, fuel = pcall(function() return object:getFuelAmount() end)
    if not okFuel or fuel == nil then
        if not tracedFuelSources[object] then
            tracedFuelSources[object] = true
            trace("fuel-source result=fallback reason=getFuelAmount-unavailable")
        end
        return nil
    end
    local okLit, isLit = pcall(function() return object:isLit() end)
    local okSmouldering, isSmouldering = pcall(function() return object:isSmouldering() end)
    local okPropane, isPropane = pcall(function() return object:isPropaneBBQ() end)
    local okTank, hasTank = pcall(function() return object:hasPropaneTank() end)
    return {
        kind = "world-object",
        object = object,
        fuelAmt = tonumber(fuel) or 0,
        isLit = okLit and isLit == true or false,
        isSmouldering = okSmouldering and isSmouldering == true or false,
        isPropaneBBQ = okPropane and isPropane == true or false,
        hasPropaneTank = okTank and hasTank == true or false,
    }
end

local function firstFireSource(worldobjects)
    for _, object in ipairs(worldobjects or {}) do
        local source = fireSourceAtObject(object)
        if source then return source.object, source end
    end
    return nil, nil
end

local function fireSourceForSection(section)
    local container = section and section.container
    if not container then return nil, nil end
    local okObject, object = pcall(function() return container:getParent() end)
    if not okObject or not object then return nil, nil end
    local source = fireSourceAtObject(object)
    if not source then return nil, nil end
    return source.object, source
end

local function fuelDisplay(source)
    if not source then return nil, nil end
    local minutes = source.kind == "campfire"
        and (tonumber(source.campfire.fuelAmt) or 0)
        or (tonumber(source.fuelAmt) or 0)
    local duration = tostring(minutes)
    if ISCampingMenu and type(ISCampingMenu.timeString) == "function" then
        local ok, result = pcall(ISCampingMenu.timeString, minutes)
        if ok and result then duration = tostring(result) end
    end
    local isLit = source.kind == "campfire" and source.campfire.isLit == true or source.isLit == true
    local isSmouldering = source.kind ~= "campfire" and source.isSmouldering == true
    local stateKey = isLit and "IGUI_Fireplace_Burning"
        or isSmouldering and "IGUI_Fireplace_Smouldering"
        or "IGUI_Fireplace_Unlit"
    local state = type(getText) == "function" and getText(stateKey) or stateKey
    local fuel = type(getText) == "function"
        and getText("IGUI_BBQ_FuelAmount", duration)
        or ("Fuel: " .. duration)
    local title = duration
    local description = tostring(fuel) .. " (" .. tostring(state) .. ")"
    if source.kind == "world-object" and source.isPropaneBBQ and not source.hasPropaneTank then
        local needsTank = type(getText) == "function"
            and getText("IGUI_BBQ_NeedsPropaneTank")
            or "Needs propane tank"
        title = tostring(needsTank)
        description = description .. " / " .. tostring(needsTank)
    end
    return title, description, duration
end

local function menuHasFireRoot(menu, object)
    local okName, tileName = pcall(function() return object:getTileName() end)
    if not okName or not tileName or not menu or type(menu.options) ~= "table" then return false end
    local count = type(menu.numOptions) == "number" and menu.numOptions - 1 or #menu.options
    for i = 1, count do
        local option = menu.options[i]
        if option and option.subOption and option.name == tileName then return true end
    end
    return false
end

local function optionCount(menu)
    if type(menu and menu.numOptions) == "number" then return math.max(0, menu.numOptions - 1) end
    return type(menu and menu.options) == "table" and #menu.options or 0
end

local function makeTooltip(description)
    if not ISToolTip or type(ISToolTip.new) ~= "function" then return nil end
    local ok, tooltip = pcall(function()
        local value = ISToolTip:new()
        value:initialise()
        value:setVisible(false)
        value.description = description
        return value
    end)
    return ok and tooltip or nil
end

local function attachFuelTooltips(menu, source, depth)
    if not menu or depth > 5 or type(menu.options) ~= "table" then return 0 end
    local _, description = fuelDisplay(source)
    if not description then return 0 end
    local count = type(menu.numOptions) == "number" and menu.numOptions - 1 or #menu.options
    local attached = 0
    for i = 1, count do
        local option = menu.options[i]
        if option then
            local isFuelInfo = ISCampingMenu and option.onSelect == ISCampingMenu.onDisplayInfo
                or ISBBQMenu and option.onSelect == ISBBQMenu.onDisplayInfo
            if isFuelInfo then
                local tooltip = makeTooltip(description)
                if tooltip then
                    option.toolTip = tooltip
                    attached = attached + 1
                    trace("fuel-tooltip result=attached target=world-menu")
                else
                    trace("fuel-tooltip result=fallback reason=ISToolTip-unavailable")
                end
            end
            if option.subOption and type(menu.getSubMenu) == "function" then
                local okSub, submenu = pcall(menu.getSubMenu, menu, option.subOption)
                if okSub and submenu then attached = attached + attachFuelTooltips(submenu, source, depth + 1) end
            end
        end
    end
    if depth == 0 and attached == 0 then trace("fuel-tooltip result=fallback reason=native-info-option-not-found") end
    return attached
end

local function optionNameForItem(option)
    local item = option and option.itemForTexture
    if not item then return nil end
    local ok, name = pcall(function() return item:getName() end)
    if ok and name then return tostring(name) end
    return nil
end

local WOOD_FUEL_TYPES = {
    ["Base.Firewood"] = true,
    ["Base.Firewood_Nails"] = true,
    ["Base.FireWoodKit"] = true,
    ["Base.Log"] = true,
    ["Base.PercedWood"] = true,
    ["Base.Plank"] = true,
    ["Base.Splinters"] = true,
    ["Base.TreeBranch"] = true,
    ["Base.TreeBranch2"] = true,
    ["Base.Twigs"] = true,
    ["Base.UnusableWood"] = true,
    ["Base.WoodenStick"] = true,
    ["Base.WoodenStick2"] = true,
}

local function isWoodFuelItem(item)
    if not item then return false end
    local okFullType, fullType = pcall(function() return item:getFullType() end)
    if okFullType and type(fullType) == "string" and WOOD_FUEL_TYPES[fullType] then return true end
    local okType, itemType = pcall(function() return item:getType() end)
    if okType and type(itemType) == "string" then
        return WOOD_FUEL_TYPES["Base." .. itemType] == true
    end
    return false
end

local function takeItemLabel(name)
    local prefix = "Tomar"
    if type(getText) == "function" then
        local ok, translated = pcall(getText, "IGUI_invpage_Loot_all")
        if ok and type(translated) == "string" and translated ~= "" then
            local candidate = translated:gsub("%s+todo%s*$", "")
            if candidate ~= translated or candidate == "Tomar" then prefix = candidate end
        end
    end
    return prefix .. ": " .. tostring(name)
end

local function shortActionGroup(name)
    if type(name) ~= "string" then return name end
    return string.match(name, "^%s*(%S+)") or name
end

local function sortFuelOptions(menu)
    if not menu or type(menu.options) ~= "table" then return end
    local count = optionCount(menu)
    local positions, entries = {}, {}
    for i = 1, count do
        local option = menu.options[i]
        if option then
            if option.itemForTexture then
                local ok, weight = pcall(function() return option.itemForTexture:getActualWeight() end)
                if not ok then weight = 0 end
                positions[#positions + 1] = i
                entries[#entries + 1] = {
                    option = option,
                    weight = tonumber(weight) or 0,
                    wood = isWoodFuelItem(option.itemForTexture),
                    order = #entries + 1,
                }
            end
            if option.subOption and type(menu.getSubMenu) == "function" then
                local ok, submenu = pcall(menu.getSubMenu, menu, option.subOption)
                if ok then sortFuelOptions(submenu) end
            end
        end
    end
    table.sort(entries, function(a, b)
        if a.wood ~= b.wood then return a.wood end
        if a.weight ~= b.weight then return a.weight > b.weight end
        return a.order < b.order
    end)
    for index, position in ipairs(positions) do menu.options[position] = entries[index].option end
end

local function formatFireActions(menu, source, depth)
    if not menu or depth > 5 or type(menu.options) ~= "table" then return 0 end
    local formatted = 0
    local count = optionCount(menu)
    for i = 1, count do
        local option = menu.options[i]
        if option then
            local callback = option.onSelect
            local isLight = ISCampingMenu and (callback == ISCampingMenu.onLightFromPetrol
                or callback == ISCampingMenu.onLightFromLiterature
                or callback == ISCampingMenu.onLightFromKindle)
            local isFuel = ISCampingMenu and (callback == ISCampingMenu.onAddFuel
                or callback == ISCampingMenu.onAddMultipleFuel
                or callback == ISCampingMenu.onAddAllFuel)
            if isLight then
                local name = optionNameForItem(option)
                if name and option.name ~= name then option.name = name; formatted = formatted + 1 end
            elseif isFuel then
                local name = optionNameForItem(option)
                if name and option.name ~= name then option.name = name; formatted = formatted + 1 end
            elseif callback == nil and option.itemForTexture then
                local name = optionNameForItem(option)
                local label = name and takeItemLabel(name) or nil
                if label and option.name ~= label then option.name = label; formatted = formatted + 1 end
            end
            if option.subOption and type(menu.getSubMenu) == "function" then
                local ok, submenu = pcall(menu.getSubMenu, menu, option.subOption)
                if ok and submenu then
                    if callback == nil and type(option.name) == "string" then
                        local group = string.lower(option.name)
                        local isFuelRoot = string.find(group, "combustible", 1, true) ~= nil
                            or string.find(group, "fuel", 1, true) ~= nil
                        local isLightRoot = string.find(group, "encender", 1, true) ~= nil
                            or string.find(group, "light", 1, true) ~= nil
                        if isFuelRoot then
                            local shortName = shortActionGroup(option.name)
                            if option.name ~= shortName then option.name = shortName; formatted = formatted + 1 end
                            sortFuelOptions(submenu)
                        elseif isLightRoot then
                            local shortName = shortActionGroup(option.name)
                            if option.name ~= shortName then option.name = shortName; formatted = formatted + 1 end
                        end
                    end
                    formatted = formatted + formatFireActions(submenu, source, depth + 1)
                end
            end
        end
    end
    return formatted
end

local function reorderFireActions(menu, depth)
    if not menu or depth > 5 or type(menu.options) ~= "table" then return end
    local count = optionCount(menu)
    local info, moved, rest = {}, {}, {}
    for i = 1, count do
        local option = menu.options[i]
        if option then
            local callback = option.onSelect
            local isInfo = callback ~= nil and (ISCampingMenu and callback == ISCampingMenu.onDisplayInfo
                or ISBBQMenu and callback == ISBBQMenu.onDisplayInfo
            )
            local isPutOut = callback ~= nil and (ISCampingMenu and (callback == ISCampingMenu.onPutOutCampfire
                or (ISBBQMenu and (callback == ISBBQMenu.onExtinguish or callback == ISBBQMenu.onToggle)))
            )
            local isPickup = callback ~= nil and ISCampingMenu and callback == ISCampingMenu.onRemoveCampfire
            if isInfo then info[#info + 1] = option
            elseif isPutOut or isPickup then moved[#moved + 1] = option
            else rest[#rest + 1] = option end
        end
    end
    if #info > 0 and #moved > 0 then
        local reordered = {}
        for _, option in ipairs(info) do reordered[#reordered + 1] = option end
        for _, option in ipairs(moved) do reordered[#reordered + 1] = option end
        for _, option in ipairs(rest) do reordered[#reordered + 1] = option end
        for i = 1, #reordered do
            reordered[i].id = i
            menu.options[i] = reordered[i]
        end
        trace("menu-order result=updated moved=" .. tostring(#moved))
    elseif #moved > 0 then
        trace("menu-order result=fallback reason=fuel-info-option-unavailable")
    end
    for i = 1, count do
        local option = menu.options[i]
        if option and option.subOption and type(menu.getSubMenu) == "function" then
            local ok, submenu = pcall(menu.getSubMenu, menu, option.subOption)
            if ok and submenu then reorderFireActions(submenu, depth + 1) end
        end
    end
end

local function addFireOptions(playerNum, context, worldobjects)
    local object, source = firstFireSource(worldobjects)
    if not object or not source or not context then return false end

    if not menuHasFireRoot(context, object) then
        local builder, builderName
        if source.kind == "campfire" then
            builder = ISCampingMenu and ISCampingMenu.doCampingMenu
            builderName = "ISCampingMenu.doCampingMenu"
        else
            builder = ISBBQMenu and ISBBQMenu.OnFillWorldObjectContextMenu
            builderName = "ISBBQMenu.OnFillWorldObjectContextMenu"
        end
        if type(builder) ~= "function" then
            trace("menu result=fallback reason=native-builder-unavailable source=" .. tostring(source.kind))
            return false
        end
        local before = optionCount(context)
        local ok, err = pcall(builder, playerNum, context, worldobjects, false)
        if not ok then
            trace("menu result=fallback reason=native-builder-failed source=" .. builderName .. " error=" .. tostring(err))
            return false
        end
        if optionCount(context) <= before then
            trace("menu result=fallback reason=native-builder-produced-no-options source=" .. builderName)
            return false
        end
        trace("menu result=added source=" .. builderName)
    else
        trace("menu result=kept source=native-fire-submenu")
    end

    attachFuelTooltips(context, source, 0)
    local formattedRows = formatFireActions(context, source, 0)
    if formattedRows > 0 then
        trace("menu-labels result=formatted source=" .. tostring(source.kind) .. " rows=" .. tostring(formattedRows))
    else
        trace("menu-labels result=fallback reason=no-shortenable-rows source=" .. tostring(source.kind))
    end
    reorderFireActions(context, 0)
    return true
end

local function wrapWorldMenu()
    local interaction = ViewpointInteract
    if type(interaction) ~= "table" or type(interaction.build) ~= "function" then
        trace("world-hook result=fallback reason=ViewpointInteract.build-unavailable")
        return
    end
    if interaction.chilaSedaCampfireBuildWrapped then return end
    interaction.chilaSedaCampfireBuildWrapped = true
    local original = interaction.build
    interaction.build = function(playerNum, worldobjects, square)
        local tentResult, tentDetail = includeTentGridObjects(worldobjects)
        local ok, context = original(playerNum, worldobjects, square)
        if ok and context and not buildingGroundMenu then addFireOptions(playerNum, context, worldobjects) end
        if tentResult == "isolated" then
            traceTent("native-menu result=" .. tentResult .. " " .. tostring(tentDetail))
        elseif tentResult == "fallback-isolated" then
            traceTent("native-menu result=fallback reason=" .. tostring(tentDetail))
        end
        return ok, context
    end
    trace("world-hook result=installed")
end

local function wrapGroundMenu()
    local ground = ViewpointGround
    if type(ground) ~= "table" or type(ground.harvest) ~= "function" then
        trace("world-hook result=fallback reason=ViewpointGround.harvest-unavailable")
        return
    end
    if ground.chilaSedaCampfireGroundWrapped then return end
    local original = ground.harvest
    ground.harvest = function(player, square)
        buildingGroundMenu = true
        local ok, result = pcall(original, player, square)
        buildingGroundMenu = false
        if not ok then error(result) end
        return result
    end
    ground.chilaSedaCampfireGroundWrapped = true
    trace("world-hook result=installed target=ViewpointGround.harvest fire-options=excluded")
end

local function wrapFuelHeader()
    local grid = ViewpointInvGrid
    if type(grid) ~= "table" or type(grid.header) ~= "function" then
        trace("fuel-title result=fallback reason=ViewpointInvGrid.header-unavailable")
        return
    end
    if grid.chilaSedaCampfireHeaderWrapped then return end
    grid.chilaSedaCampfireHeaderWrapped = true
    local original = grid.header
    grid.header = function(self, ui, section, shown, x, y, w, view)
        local _, source = fireSourceForSection(section)
        if not source then return original(self, ui, section, shown, x, y, w, view) end
        local title, _, duration = fuelDisplay(source)
        local oldTitle = section.title
        section.title = tostring(oldTitle or "") .. " (" .. tostring(title) .. ")"
        local ok, err = pcall(original, self, ui, section, shown, x, y, w, view)
        section.title = oldTitle
        if not tracedFuelSections[section.container] then
            tracedFuelSections[section.container] = true
            trace("fuel-title result=shown duration=" .. tostring(duration)
                .. " source=" .. tostring(source.kind)
                .. " lit=" .. tostring(source.kind == "campfire" and source.campfire.isLit == true or source.isLit == true))
        end
        if not ok then
            trace("fuel-title result=fallback reason=header-draw-failed error=" .. tostring(err))
            return original(self, ui, section, shown, x, y, w, view)
        end
    end
    trace("fuel-title result=installed")
end

local function wrapFuelTooltip()
    local screen = ViewpointInvScreen
    if type(screen) ~= "table" or type(screen.track) ~= "function" then
        trace("fuel-tooltip result=fallback reason=ViewpointInvScreen.track-unavailable")
        return
    end
    if screen.chilaSedaCampfireTrackWrapped then return end
    screen.chilaSedaCampfireTrackWrapped = true
    local original = screen.track
    screen.track = function(self, ...)
        local result = original(self, ...)
        local hover = self.hover
        if hover and hover.kind == "header" then
            local _, source = fireSourceForSection(hover.section)
            local _, description = fuelDisplay(source)
            if description and type(self.noteTip) == "function" then
                local okTip, errTip = pcall(self.noteTip, self, description)
                local container = hover.section and hover.section.container
                if okTip then
                    if container and not tracedFuelTooltips[container] then
                        tracedFuelTooltips[container] = true
                        trace("fuel-tooltip result=shown target=inventory-row")
                    end
                else
                    trace("fuel-tooltip result=fallback target=inventory-row error=" .. tostring(errTip))
                end
            end
        end
        return result
    end
    trace("fuel-tooltip result=installed")
end

local function showSectionMenu(screen, x, y, object, source)
    if not ISContextMenu or type(ISContextMenu.get) ~= "function" then
        trace("row-menu result=fallback reason=native-context-api-unavailable")
        return false
    end
    local playerNum = 0
    local okMenu, menu = pcall(ISContextMenu.get, playerNum,
        screen:getAbsoluteX() + x, screen:getAbsoluteY() + y)
    if not okMenu or not menu then
        trace("row-menu result=fallback reason=context-menu-create-failed")
        return false
    end
    local objects = { source.object or object }
    if not addFireOptions(playerNum, menu, objects) then
        trace("row-menu result=fallback reason=no-vanilla-options")
        return false
    end
    trace("row-menu result=opened source=" .. tostring(source.kind))
    return true
end

local function wrapRowMenu()
    local screen = ViewpointInvScreen
    if type(screen) ~= "table" or type(screen.onRightMouseUp) ~= "function" then
        trace("row-menu result=fallback reason=ViewpointInvScreen.onRightMouseUp-unavailable")
        return
    end
    if screen.chilaSedaCampfireRightClickWrapped then return end
    screen.chilaSedaCampfireRightClickWrapped = true
    local original = screen.onRightMouseUp
    screen.onRightMouseUp = function(self, x, y)
        if self.up and not self.drag then
            local okHit, hit = pcall(self.hit, self, x, y)
            if okHit and hit and hit.kind == "header" then
                local object, source = fireSourceForSection(hit.section)
                if object and source and showSectionMenu(self, x, y, object, source) then return true end
            end
        end
        return original(self, x, y)
    end
    trace("row-menu result=installed")
end

wrapWorldMenu()
wrapGroundMenu()
wrapFuelHeader()
wrapFuelTooltip()
wrapRowMenu()
