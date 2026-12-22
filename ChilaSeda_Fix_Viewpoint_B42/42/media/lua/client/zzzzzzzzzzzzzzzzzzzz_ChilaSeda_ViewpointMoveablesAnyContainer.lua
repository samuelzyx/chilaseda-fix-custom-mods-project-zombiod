require "ISUI/ISMoveableContextMenu"
require "ISUI/ISInventoryPaneContextMenu"
require "Moveables/ISMoveableSpriteProps"
require "TimedActions/ISMoveablesAction"

local TAG = "[ChilaSeda_ViewpointMoveablesAnyContainer] "
local TRACE_ENABLED = true
local TRACE_LIMIT = 16
local traceCount = 0
local wrappers = {}
local candidateCache = setmetatable({}, { __mode = "k" })
local creatingSelection = nil
local completingItem = nil
local activePlace = nil
local lastPlaceResult = nil

local function packValues(...)
    return { n = select("#", ...), ... }
end

local function unpackValues(values, first, last)
    return unpack(values, first or 1, last or values.n)
end

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then return end
    traceCount = traceCount + 1
    print(TAG .. message)
end

local function sizeOf(list)
    if not list then return 0 end
    if type(list.size) == "function" then return list:size() end
    return type(list) == "table" and #list or 0
end

local function itemAt(list, index)
    if type(list.get) == "function" then return list:get(index) end
    return list[index + 1]
end

local function appendUnique(out, seen, container)
    if not container or seen[container] then return end
    seen[container] = true
    out[#out + 1] = container
end

local function isNearbySource(player, container, root)
    if container == root then return true end
    if container and type(container.getOutermostContainer) == "function" then
        local ok, outer = pcall(container.getOutermostContainer, container)
        if ok and outer == root then return true end
    end
    local parent = container and type(container.getParent) == "function" and container:getParent() or nil
    local sourceSquare = parent and type(parent.getSquare) == "function" and parent:getSquare() or nil
    local playerSquare = player and type(player.getSquare) == "function" and player:getSquare() or nil
    if not sourceSquare or not playerSquare then return false end
    if sourceSquare:getZ() ~= playerSquare:getZ() then return false end
    return math.abs(sourceSquare:getX() - playerSquare:getX()) <= 2
        and math.abs(sourceSquare:getY() - playerSquare:getY()) <= 2
end

local function addNearbyWorldContainers(player, root, addTree)
    local square = player and player.getSquare and player:getSquare() or nil
    if not square or not getCell then return end
    local cell = getCell()
    local x, y, z = square:getX(), square:getY(), square:getZ()
    for dx = -2, 2 do
        for dy = -2, 2 do
            local target = cell:getGridSquare(x + dx, y + dy, z)
            local objects = target and target:getObjects() or nil
            for index = 0, sizeOf(objects) - 1 do
                local object = itemAt(objects, index)
                local locked = false
                if object and type(object.isLockedToCharacter) == "function" then
                    local ok, result = pcall(object.isLockedToCharacter, object, player)
                    locked = not ok or result == true
                end
                if object and not locked and type(object.getContainer) == "function" then
                    local ok, container = pcall(object.getContainer, object)
                    if ok and container and isNearbySource(player, container, root) then addTree(container) end
                end
            end
        end
    end
end

local function accessibleContainers(player)
    local out, seenContainers, seenItems = {}, {}, {}
    local function addTree(container)
        if not container or seenContainers[container] then return end
        appendUnique(out, seenContainers, container)
        local items = container.getItems and container:getItems() or nil
        for index = 0, sizeOf(items) - 1 do
            local item = itemAt(items, index)
            if item and not seenItems[item] then
                seenItems[item] = true
                if instanceof(item, "InventoryContainer") and item.getInventory then
                    addTree(item:getInventory())
                end
            end
        end
    end

    local root = player and player.getInventory and player:getInventory() or nil
    addTree(root)
    local playerNum = player and player.getPlayerNum and player:getPlayerNum() or 0
    if type(ISInventoryPaneContextMenu) == "table"
            and type(ISInventoryPaneContextMenu.getContainers) == "function" then
        local ok, containers = pcall(ISInventoryPaneContextMenu.getContainers, player)
        if ok and containers then
            for index = 0, sizeOf(containers) - 1 do
                local container = itemAt(containers, index)
                if isNearbySource(player, container, root) then addTree(container) end
            end
        end
    end
    if type(getPlayerLoot) == "function" then
        local ok, loot = pcall(getPlayerLoot, playerNum)
        local container = ok and loot and loot.inventoryPane and loot.inventoryPane.inventory or nil
        if isNearbySource(player, container, root) then addTree(container) end
    end
    addNearbyWorldContainers(player, root, addTree)
    return out
end

local function moveableProps(item)
    if not item or not instanceof(item, "Moveable") or type(item.getWorldSprite) ~= "function" then return nil end
    local spriteName = item:getWorldSprite()
    if not spriteName then return nil end
    local ok, props = pcall(ISMoveableSpriteProps.new, spriteName)
    return ok and props and props.isMoveable and props or nil
end

local function floorMoveables(player)
    local out, seen = {}, {}
    local square = player and player.getSquare and player:getSquare() or nil
    if not square or not getCell then return out end
    local centerX, centerY, z = square:getX(), square:getY(), square:getZ()
    local cell = getCell()
    for dx = -2, 2 do
        for dy = -2, 2 do
            local target = cell:getGridSquare(centerX + dx, centerY + dy, z)
            local worldItems = target and target:getWorldObjects() or nil
            for index = 0, sizeOf(worldItems) - 1 do
                local worldItem = itemAt(worldItems, index)
                local item = worldItem and worldItem.getItem and worldItem:getItem() or nil
                if item and not seen[item] and moveableProps(item) then
                    seen[item] = true
                    out[#out + 1] = item
                end
            end
        end
    end
    return out
end

local function allMoveables(player)
    local out, seen = {}, {}
    for _, container in ipairs(accessibleContainers(player)) do
        local items = container.getItems and container:getItems() or nil
        for index = 0, sizeOf(items) - 1 do
            local item = itemAt(items, index)
            if item and not seen[item] and moveableProps(item) then
                seen[item] = true
                out[#out + 1] = item
            end
        end
    end
    for _, item in ipairs(floorMoveables(player)) do
        if not seen[item] then
            seen[item] = true
            out[#out + 1] = item
        end
    end
    return out
end

local function candidatesFor(player)
    return candidateCache[player] or allMoveables(player)
end

local function isWorldItem(item)
    return item and type(item.getWorldItem) == "function" and item:getWorldItem() ~= nil
end

local function sourceContainer(item)
    if isWorldItem(item) then return "floor" end
    return item and item.getContainer and item:getContainer() or nil
end

local function itemMatchesSprite(item, spriteName)
    if not item or not spriteName or type(item.getWorldSprite) ~= "function" then return false end
    local worldSprite = item:getWorldSprite()
    if worldSprite == spriteName then return true end
    local sprite = worldSprite and getSprite and getSprite(worldSprite) or nil
    local grid = sprite and sprite:getSpriteGrid() or nil
    local anchor = grid and grid:getAnchorSprite() or nil
    return anchor and anchor:getName() == spriteName or false
end

local function sourceLabel(item, source)
    if source == "floor" then return getText("UI_ChilaSeda_Viewpoint_Floor") end
    local containingItem = source and source.getContainingItem and source:getContainingItem() or nil
    if containingItem and containingItem.getDisplayName then return containingItem:getDisplayName() end
    local parent = source and source.getParent and source:getParent() or nil
    if parent and parent.getName then return parent:getName() end
    if source and source.getType then return tostring(source:getType()) end
    if isWorldItem(item) then return getText("UI_ChilaSeda_Viewpoint_Floor") end
    return "unknown"
end

local function removeFloorItem(item)
    local worldItem = item and item.getWorldItem and item:getWorldItem() or nil
    local square = worldItem and worldItem:getSquare() or nil
    if not worldItem or not square then return false end
    square:transmitRemoveItemFromSquare(worldItem)
    square:removeWorldObject(worldItem)
    item:setWorldItem(nil)
    return true
end

local function removeFromOriginalSource(item, source)
    if source == "floor" then return removeFloorItem(item) end
    if not source or not source.contains or not source:contains(item) then return false end
    source:Remove(item)
    if type(sendRemoveItemFromContainer) == "function" then
        sendRemoveItemFromContainer(source, item)
    end
    return true
end

local function installMoveableList()
    local cursor = ISMoveableCursor
    if type(cursor) ~= "table" or type(cursor.getInventoryObjectList) ~= "function"
            or wrappers.inventoryList == cursor.getInventoryObjectList then return false end
    local original = cursor.getInventoryObjectList
    wrappers.inventoryList = function(self, ...)
        local initialItem = self.tryInitialInvItem
        local result = original(self, ...)
        if ISMoveableCursor.mode[self.player] ~= "place" then return result end
        local candidates = allMoveables(self.character)
        candidateCache[self.character] = candidates
        local seen = {}
        for _, entry in ipairs(result or {}) do if entry.object then seen[entry.object] = true end end
        local addedBag, addedFloor = 0, 0
        for _, item in ipairs(candidates) do
            if not seen[item] and self.character:getPrimaryHandItem() ~= item
                    and self.character:getSecondaryHandItem() ~= item then
                local props = moveableProps(item)
                if props then
                    result[#result + 1] = { object = item, moveProps = props }
                    seen[item] = true
                    if isWorldItem(item) then addedFloor = addedFloor + 1 else addedBag = addedBag + 1 end
                end
            end
        end
        if initialItem then
            for index, entry in ipairs(result) do
                if entry.object == initialItem then
                    self.objectIndex = index
                    break
                end
            end
        end
        if addedBag + addedFloor > 0 then
            trace("cursor-list added-bags=" .. tostring(addedBag) .. " added-floor=" .. tostring(addedFloor))
        end
        return result
    end
    cursor.getInventoryObjectList = wrappers.inventoryList
    return true
end

local function installFindMethods()
    local props = ISMoveableSpriteProps
    if type(props) ~= "table" then return false end
    if type(props.findInInventory) == "function" and wrappers.findSingle ~= props.findInInventory then
        local original = props.findInInventory
        wrappers.findSingle = function(self, player, spriteName, ...)
            local selected = (creatingSelection and creatingSelection.player == player and creatingSelection.item)
                or (completingItem and completingItem.player == player and completingItem.item)
            if selected and itemMatchesSprite(selected, spriteName) then
                if activePlace then activePlace.sources[selected] = sourceContainer(selected) or "floor" end
                return selected
            end
            local item = original(self, player, spriteName, ...)
            if item then
                if activePlace then activePlace.sources[item] = sourceContainer(item) end
                return item
            end
            for _, candidate in ipairs(candidatesFor(player)) do
                if itemMatchesSprite(candidate, spriteName) then
                    if activePlace then activePlace.sources[candidate] = sourceContainer(candidate) end
                    return candidate
                end
            end
            return nil
        end
        props.findInInventory = wrappers.findSingle
    end
    if type(props.findInInventoryMultiSprite) == "function" and wrappers.findMulti ~= props.findInInventoryMultiSprite then
        local original = props.findInInventoryMultiSprite
        wrappers.findMulti = function(self, player, spriteName, ...)
            local selected = (creatingSelection and creatingSelection.player == player and creatingSelection.item)
                or (completingItem and completingItem.player == player and completingItem.item)
            if selected then
                local nameMatch = (self.customItem and selected:getFullType() == self.customItem
                        and selected:getName() == self.name)
                    or (selected.getCustomNameFull and selected:getCustomNameFull() == spriteName)
                if nameMatch then
                    local source = sourceContainer(selected)
                    if activePlace then activePlace.sources[selected] = source or sourceContainer(selected) end
                    return selected, source or (isWorldItem(selected) and "floor" or nil)
                end
            end
            local item, source = original(self, player, spriteName, ...)
            if item then
                if activePlace then activePlace.sources[item] = source or sourceContainer(item) end
                return item, source
            end
            for _, candidate in ipairs(candidatesFor(player)) do
                local nameMatch = (self.customItem and candidate:getFullType() == self.customItem
                        and candidate:getName() == self.name)
                    or (candidate.getCustomNameFull and candidate:getCustomNameFull() == spriteName)
                if nameMatch then
                    local container = sourceContainer(candidate)
                    local result = container or sourceContainer(candidate)
                    if activePlace then activePlace.sources[candidate] = result end
                    return candidate, result
                end
            end
            return nil
        end
        props.findInInventoryMultiSprite = wrappers.findMulti
    end
    return true
end

local function installActionLifecycle()
    local cursor = ISMoveableCursor
    if cursor and type(cursor.create) == "function" and wrappers.create ~= cursor.create then
        local original = cursor.create
        wrappers.create = function(self, ...)
            local entry = self.objectListCache and self.objectListCache[self.objectIndex]
            local selected = entry and entry.object or self.tryInitialInvItem
            local previous = creatingSelection
            creatingSelection = { player = self.character, item = selected }
            local ok, result = pcall(original, self, ...)
            creatingSelection = previous
            if not ok then error(result) end
            return result
        end
        cursor.create = wrappers.create
    end

    local props = ISMoveableSpriteProps
    if props and type(props.placeMoveableInternal) == "function"
            and wrappers.placeInternal ~= props.placeMoveableInternal then
        local original = props.placeMoveableInternal
        wrappers.placeInternal = function(self, character, square, item, ...)
            local result = original(self, character, square, item, ...)
            if activePlace and activePlace.player == character and item then activePlace.placed[item] = true end
            return result
        end
        props.placeMoveableInternal = wrappers.placeInternal
    end
    if props and type(props.placeMoveable) == "function" and wrappers.place ~= props.placeMoveable then
        local original = props.placeMoveable
        wrappers.place = function(self, character, ...)
            local previous = activePlace
            local context = { player = character, sources = {}, placed = {} }
            activePlace = context
            local args = packValues(...)
            local results = { n = 0 }
            local ok, err = pcall(function()
                results = packValues(original(self, character, unpackValues(args, 1, args.n)))
            end)
            activePlace = previous
            if not ok then error(err) end
            for item, source in pairs(context.sources) do
                if context.placed[item] and source and source ~= "floor" and source.contains
                        and source:contains(item) then
                    local removedOk, removed = pcall(removeFromOriginalSource, item, source)
                    if not removedOk or not removed then
                        trace("source-cleanup=fallback item=" .. tostring(item:getFullType())
                            .. " source=" .. sourceLabel(item, source))
                    end
                elseif context.placed[item] and source == "floor" and isWorldItem(item) then
                    local removedOk, removed = pcall(removeFromOriginalSource, item, source)
                    if not removedOk or not removed then
                        trace("floor-cleanup=fallback item=" .. tostring(item:getFullType()))
                    end
                end
            end
            local placedCount = 0
            for item in pairs(context.placed) do
                placedCount = placedCount + 1
                trace("place-result=placed source=" .. sourceLabel(item, context.sources[item])
                    .. " item=" .. tostring(item:getFullType()))
            end
            if placedCount == 0 then trace("place-result=not-placed") end
            lastPlaceResult = { count = placedCount }
            return unpack(results, 1, results.n)
        end
        props.placeMoveable = wrappers.place
    end

    local action = ISMoveablesAction
    if action and type(action.complete) == "function" and wrappers.complete ~= action.complete then
        local original = action.complete
        wrappers.complete = function(self, ...)
            local previous = completingItem
            completingItem = self.mode == "place" and { player = self.character, item = self.item } or nil
            lastPlaceResult = nil
            local ok, result = pcall(original, self, ...)
            completingItem = previous
            if self.mode == "place" then
                trace("action-result=" .. (ok and lastPlaceResult and lastPlaceResult.count > 0 and "placed"
                    or ok and "no-placement" or "error") .. " item="
                    .. tostring(self.item and self.item.getFullType and self.item:getFullType() or "unknown"))
            end
            if not ok then error(result) end
            return result
        end
        action.complete = wrappers.complete
    end
    if action and type(action.stop) == "function" and wrappers.stop ~= action.stop then
        local original = action.stop
        wrappers.stop = function(self, ...)
            if self.mode == "place" then
                trace("action-result=cancelled item="
                    .. tostring(self.item and self.item.getFullType and self.item:getFullType() or "unknown"))
            end
            return original(self, ...)
        end
        action.stop = wrappers.stop
    end
    return true
end

local function installViewpointMenu()
    if type(ViewpointFurniture) ~= "table" or type(ViewpointInteract) ~= "table"
            or type(ViewpointInteract.finish) ~= "function" then return false end
    if wrappers.viewpointWrapper and ViewpointFurniture.place == wrappers.viewpointWrapper then return true end
    local placeMenu = function(player)
        local options = {}
        local candidates = allMoveables(player)
        candidateCache[player] = candidates
        for _, item in ipairs(candidates) do
            if player:getPrimaryHandItem() ~= item and player:getSecondaryHandItem() ~= item then
                local source = sourceContainer(item)
                local label = item:getDisplayName()
                if source == "floor" then
                    label = label .. " (" .. getText("UI_ChilaSeda_Viewpoint_Floor") .. ")"
                elseif source and source ~= player:getInventory() and source.getType then
                    label = label .. " (" .. tostring(sourceLabel(item, source)) .. ")"
                end
                options[#options + 1] = { name = label, fn = ISMoveableContextMenu.openMovableCursor,
                    args = { item, player }, n = 2, enabled = true }
            end
        end
        ViewpointInteract.target = nil
        trace("menu-count=" .. tostring(#options) .. " sources=player-bags,nearby-container,floor")
        return ViewpointInteract.finish(options, getText("IGUI_Place"))
    end
    wrappers.viewpointWrapper = placeMenu
    ViewpointFurniture.place = placeMenu
    return true
end

local function installNestedContextMenu()
    local menu = ISMoveableContextMenu
    if type(menu) ~= "table" or type(menu.createMenu) ~= "function"
            or wrappers.contextMenu == menu.createMenu then return false end
    local original = menu.createMenu
    wrappers.contextMenu = function(context, item, player, ...)
        if not player or sourceContainer(item) == player:getInventory() then
            return original(context, item, player, ...)
        end
        if item and moveableProps(item) and player:getPrimaryHandItem() ~= item
                and player:getSecondaryHandItem() ~= item then
            local option = context:addOption(getText("IGUI_PlaceObject"), item,
                ISMoveableContextMenu.openMovableCursor, player)
            option.itemForTexture = item
            return option
        end
        return original(context, item, player, ...)
    end
    menu.createMenu = wrappers.contextMenu
    return true
end

local function install()
    require "BuildingObjects/ISMoveableCursor"
    require "Moveables/ISMoveableSpriteProps"
    require "TimedActions/ISMoveablesAction"
    installMoveableList()
    installFindMethods()
    installActionLifecycle()
    installViewpointMenu()
    installNestedContextMenu()
    if ISMoveableCursor and type(ISMoveableCursor.clearCacheForAllPlayers) == "function"
            and wrappers.clearCaches ~= ISMoveableCursor.clearCacheForAllPlayers then
        local original = ISMoveableCursor.clearCacheForAllPlayers
        wrappers.clearCaches = function(...)
            candidateCache = setmetatable({}, { __mode = "k" })
            return original(...)
        end
        ISMoveableCursor.clearCacheForAllPlayers = wrappers.clearCaches
    end
    trace("installed result=direct-container-placement root-transfer=none weight-gate=unchanged")
end

Events.OnGameStart.Add(install)
Events.OnCreatePlayer.Add(install)
