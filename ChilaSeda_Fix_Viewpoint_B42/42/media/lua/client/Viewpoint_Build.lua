








ViewpointBuild = ViewpointBuild or {}



local GHOSTS = { RenderGhostTile = { 1, 1, 1, 0.6 }, RenderGhostTileRed = { 0.65, 0.2, 0.2, 0.6 },
                 RenderGhostTileColor = { 1, 1, 1, 0.6 } }

local QUIET = { "renderIsoCircle", "renderIsoLine" }


local FACE = { 1, 0, 3, 2 }

local EDGE_GAP = 0.05


local point = nil
local driving = false
local activeCursor = nil
local activeTargetZ = 0
local fallbackGhostTraceCount = 0
local FALLBACK_GHOST_TRACE_LIMIT = 4
local isoEntityGhostTraceCount = 0
local ISO_ENTITY_GHOST_TRACE_LIMIT = 8
local shown = {}
local wrapped = {}
local TRACE_BUILD_EVENT = true
local buildTraceCount = 0
local buildTraceLimit = 16
local lastBuildTrace = nil
local missingPlacementItemTraceCount = 0
local missingPlacementItemTraceLimit = 4
local constructionValidityTraceCount = 0
local constructionValidityTraceLimit = 8
local TRACE_CONSTRUCTION_VALIDITY = true

local function traceIsoEntityGhost(message)
    if not TRACE_BUILD_EVENT or isoEntityGhostTraceCount >= ISO_ENTITY_GHOST_TRACE_LIMIT then return end
    isoEntityGhostTraceCount = isoEntityGhostTraceCount + 1
    print("[ViewpointBuildB42.23] iso-entity-ghost " .. message)
end


local ghosts, items = {}, {}

local function viewOn()
    return Viewpoint and Viewpoint.Loot and Viewpoint.Loot.viewOn()
end


function ViewpointBuild.barricade(cursor)
    local script = cursor.objectInfo and cursor.objectInfo:getScript()
    local name = script and script:getName()
    return name ~= nil and luautils.stringStarts(name, "Barricade")
end



local function onEdge(cursor)
    if cursor.Type == "ISMoveableCursor" then return false end
    return cursor.isWallLike == true or cursor.needToBeAgainstWall == true or ViewpointBuild.barricade(cursor)
end



local function hasFace(cursor, n)
    if cursor.objectInfo then return cursor.objectInfo:getFace(FACE[n]) ~= nil end
    if n == 3 then return cursor.eastSprite ~= nil end
    if n == 4 then return cursor.southSprite ~= nil end
    return true
end


local function standsOn(cursor)
    if not onEdge(cursor) then return 0 end
    local n = cursor.nSprite or 0
    if n == 4 and not hasFace(cursor, 4) then return 2 end
    if n == 3 and not hasFace(cursor, 3) then return 1 end
    return n
end





function ViewpointBuild.place(cursor, x, y, z, px, py)
    driving = true
    activeCursor = cursor
    activeTargetZ = z
    ghosts, items = {}, {}
    point = point or {}
    point.x, point.y = px, py
    if cursor.joypadPositionX ~= nil then


        cursor.joypadPositionX = math.max(EDGE_GAP, math.min(1 - EDGE_GAP, px - x))
        cursor.joypadPositionY = math.max(EDGE_GAP, math.min(1 - EDGE_GAP, py - y))
    end
    shown.x, shown.y = x, y
    return shown
end


function ViewpointBuild.refreshConstructionValidity(cursor, square)
    if not cursor or type(cursor.isValid) ~= "function" or type(cursor.haveMaterial) ~= "function" then
        return nil
    end
    local previous = cursor.canBeBuild == true
    local targetSquare = square or cursor.square
    local ok, valid = false, false
    if targetSquare then
        ok, valid = pcall(cursor.isValid, cursor, targetSquare, cursor.north)
    end
    cursor.canBeBuild = ok and valid == true
    if TRACE_CONSTRUCTION_VALIDITY and previous and not cursor.canBeBuild
            and constructionValidityTraceCount < constructionValidityTraceLimit then
        constructionValidityTraceCount = constructionValidityTraceCount + 1
        local reason = not targetSquare and "missing-square" or not ok and "isValid-error" or "isValid-false"
        print("[ViewpointBuildB42.23] construction-validity previous=true current=false reason=" .. reason)
    end
    return cursor.canBeBuild
end




local function addMoveableGhostFallback(cursor)
    if #ghosts > 0 or not cursor or cursor.Type ~= "ISMoveableCursor"
            or not ISMoveableCursor or ISMoveableCursor.mode[cursor.player or 0] ~= "place" then
        return false
    end
    local props = cursor.currentMoveProps
    local sprite = (props and props.sprite) or cursor.objectSprite
    if not sprite then return false end

    local color = cursor.colorMod or (ISMoveableSpriteProps and ISMoveableSpriteProps.invalidColor)
        or { r = 1, g = 0, b = 0 }
    local yOffset = cursor.yOffset or 0
    local okScale, tileScale = pcall(function() return Core.getTileScale() end)
    if not okScale or type(tileScale) ~= "number" then tileScale = 1 end
    local offsetY = yOffset * tileScale

    local grid
    local okGrid, gridResult = pcall(function() return sprite:getSpriteGrid() end)
    if okGrid then grid = gridResult end
    local width, height = 1, 1
    local originX, originY = shown.x, shown.y
    if grid then
        local source = cursor.origMoveProps and cursor.origMoveProps.sprite or sprite
        local sourceGrid = grid
        if source and source ~= sprite then
            local okSourceGrid, result = pcall(function() return source:getSpriteGrid() end)
            if okSourceGrid and result then sourceGrid = result end
        end
        local okX, gridX = pcall(function() return sourceGrid:getSpriteGridPosX(source) end)
        local okY, gridY = pcall(function() return sourceGrid:getSpriteGridPosY(source) end)
        local okWidth, gridWidth = pcall(function() return grid:getWidth() end)
        local okHeight, gridHeight = pcall(function() return grid:getHeight() end)
        if okX and type(gridX) == "number" then originX = originX - gridX end
        if okY and type(gridY) == "number" then originY = originY - gridY end
        if okWidth and type(gridWidth) == "number" and gridWidth > 0 then width = gridWidth end
        if okHeight and type(gridHeight) == "number" and gridHeight > 0 then height = gridHeight end
    end

    local added = 0
    for x = 0, width - 1 do
        for y = 0, height - 1 do
            local part = sprite
            if grid then
                local okPart, gridPart = pcall(function() return grid:getSprite(x, y) end)
                part = okPart and gridPart or nil
            end
            if part then
                ghosts[#ghosts + 1] = { part, originX + x, originY + y, activeTargetZ,
                    0, offsetY, color.r or 1, color.g or 0, color.b or 0, 0.8 }
                added = added + 1
            end
        end
    end
    if added > 0 and fallbackGhostTraceCount < FALLBACK_GHOST_TRACE_LIMIT then
        fallbackGhostTraceCount = fallbackGhostTraceCount + 1
        print("[ViewpointBuildB42.23] fallback=moveable-sprite-ghost tiles=" .. tostring(added)
            .. " sprite=" .. tostring(sprite:getName()))
    end
    return added > 0
end

local function addIsoEntityGhostFallback(cursor)
    if not cursor or cursor.Type ~= "ISBuildIsoEntity" or type(cursor.getFace) ~= "function" then
        return 0, "not-iso-entity-cursor"
    end
    local okFace, face = pcall(cursor.getFace, cursor)
    if not okFace or not face then
        traceIsoEntityGhost("result=fallback reason=entity-face-unavailable")
        return 0, "entity-face-unavailable"
    end
    local okWidth, width = pcall(function() return face:getWidth() end)
    local okHeight, height = pcall(function() return face:getHeight() end)
    local okLayers, layers = pcall(function() return face:getzLayers() end)
    if not okWidth or not okHeight or not okLayers
            or type(width) ~= "number" or type(height) ~= "number" or type(layers) ~= "number" then
        traceIsoEntityGhost("result=fallback reason=entity-face-size-unavailable")
        return 0, "entity-face-size-unavailable"
    end

    local added = 0
    local registeredSprites, cachedSprites, missingSprites, blockingOnly = 0, 0, 0, 0
    local sprites = cursor.spriteCache or {}
    local floorSprite = cursor.tileSprite
    local red = cursor.canBeBuild == false
    local r, g, b = red and 0.65 or 1, red and 0.2 or 1, red and 0.2 or 1
    local function canViewpointDraw(sprite)
        if not sprite or type(sprite.getTextureForCurrentFrame) ~= "function" or not IsoDirections then
            return false
        end
        local okTexture, texture = pcall(sprite.getTextureForCurrentFrame, sprite, IsoDirections.N)
        if not okTexture or not texture or type(texture.getName) ~= "function" then return false end
        local okName, textureName = pcall(texture.getName, texture)
        return okName and textureName ~= nil
    end
    for zz = 0, layers - 1 do
        for xx = 0, width - 1 do
            for yy = 0, height - 1 do
                local okInfo, tileInfo = pcall(function() return face:getTileInfo(xx, yy, zz) end)
                if okInfo and tileInfo then
                    local okName, spriteName = pcall(function() return tileInfo:getSpriteName() end)
                    local okBlocking, blocking = pcall(function() return tileInfo:isBlocking() end)
                    if (okName and spriteName) or (okBlocking and blocking == true) then
                        local sprite = nil
                        if okName and spriteName and type(getSprite) == "function" then
                            local okSprite, value = pcall(getSprite, spriteName)
                            if okSprite and canViewpointDraw(value) then
                                sprite = value
                                registeredSprites = registeredSprites + 1
                            end
                        end
                        if not sprite and okName and spriteName then
                            local cached = sprites[spriteName]
                            if canViewpointDraw(cached) then
                                sprite = cached
                                cachedSprites = cachedSprites + 1
                            end
                        end
                        if not okName or not spriteName then
                            if okBlocking and blocking == true then blockingOnly = blockingOnly + 1 end
                            sprite = floorSprite
                        elseif not sprite then
                            missingSprites = missingSprites + 1
                        end
                        if sprite then
                            local gx, gy, gz = shown.x + xx, shown.y + yy, activeTargetZ + zz
                            local exists = false
                            for _, ghost in ipairs(ghosts) do
                                if ghost[1] == sprite and ghost[2] == gx and ghost[3] == gy and ghost[4] == gz then
                                    exists = true
                                    break
                                end
                            end
                            if not exists then
                                ghosts[#ghosts + 1] = { sprite, gx, gy, gz, 0, 0, r, g, b, 0.6 }
                                added = added + 1
                            end
                        end
                    end
                end
            end
        end
    end
    traceIsoEntityGhost("result=" .. (added > 0 and "added" or "already-captured-or-unresolved")
        .. " face=" .. tostring(width) .. "x" .. tostring(height) .. "x" .. tostring(layers)
        .. " valid=" .. tostring(cursor.canBeBuild == true) .. " registered=" .. tostring(registeredSprites)
        .. " cached=" .. tostring(cachedSprites) .. " missing=" .. tostring(missingSprites)
        .. " blocking-only=" .. tostring(blockingOnly) .. " added=" .. tostring(added)
        .. " drawable-check=Viewpoint-BuildGhosts")
    return added, added > 0 and "face-sprites-added" or "face-sprites-already-captured"
end



function ViewpointBuild.done(cursor)
    addMoveableGhostFallback(cursor)
    local entityGhosts, entityReason = addIsoEntityGhostFallback(cursor)
    if entityGhosts > 0 and TRACE_BUILD_EVENT and buildTraceCount < buildTraceLimit then
        buildTraceCount = buildTraceCount + 1
        print("[ViewpointBuildB42.23] fallback=iso-entity-model-ghost tiles=" .. tostring(entityGhosts)
            .. " result=added reason=" .. tostring(entityReason))
    end
    driving, point = false, nil
    activeCursor = nil
    local sq = cursor.square
    if sq then shown.x, shown.y = sq:getX(), sq:getY() end
    local valid = cursor.canBeBuild
    if cursor.Type == "ISPlace3DItemCursor" then
        valid = false
        if sq and type(cursor.isValid) == "function" then
            local item = type(cursor.items) == "table" and cursor.items[1] or nil
            if item ~= nil then
                local ok, result = pcall(cursor.isValid, cursor, sq)
                valid = ok and result == true
            elseif TRACE_BUILD_EVENT and missingPlacementItemTraceCount < missingPlacementItemTraceLimit then
                missingPlacementItemTraceCount = missingPlacementItemTraceCount + 1
                print("[ViewpointBuildB42.23] validation=skipped reason=placement-item-missing")
            end
        end
    end
    shown.valid = valid == true
    shown.edge = standsOn(cursor)
    shown.ghosts, shown.items = ghosts, items
    if TRACE_BUILD_EVENT and buildTraceCount < buildTraceLimit then
        local state = tostring(cursor.Type) .. " square=" .. tostring(shown.x) .. "," .. tostring(shown.y)
            .. " valid=" .. tostring(shown.valid) .. " ghosts=" .. tostring(#ghosts)
            .. " items=" .. tostring(#items)
        if state ~= lastBuildTrace then
            lastBuildTrace = state
            buildTraceCount = buildTraceCount + 1
            print("[ViewpointBuildB42.23] preview " .. state)
        end
    end
    return shown
end



function ViewpointBuild.none(cursor)
    driving, point = false, nil
    activeCursor = nil
    cursor.canBeBuild = false
    cursor.build = false
end



local function caught(sprite, tint, x, y, z, ...)
    local n = select("#", ...)
    local a1, a2, a3, a4, a5, a6 = ...
    if n >= 6 then
        ghosts[#ghosts + 1] = { sprite, x, y, z, a1, a2, a3, a4, a5, a6 }
    elseif n >= 4 then
        ghosts[#ghosts + 1] = { sprite, x, y, z, 0, 0, a1, a2, a3, a4 }
    else
        ghosts[#ghosts + 1] = { sprite, x, y, z, 0, 0, tint[1], tint[2], tint[3], tint[4] }
    end
end




local function holdGhosts()
    local mt = getmetatable(IsoSprite.new())
    local index = mt and mt.__index
    if type(index) ~= "table" then return false end
    for name, tint in pairs(GHOSTS) do
        local draw = index[name]
        if draw and draw ~= wrapped[name] then
            local held = function(self, ...)
                if not viewOn() then return draw(self, ...) end
                if driving then caught(self, tint, ...) end
            end
            wrapped[name] = held
            index[name] = held
        end
    end
    return true
end




local function itemPreview(f)
    return function(item, sq, x, y, z, degrees)
        if not viewOn() then return f(item, sq, x, y, z, degrees) end
        if driving then items[#items + 1] = { item, sq, x, y, z, degrees } end
    end
end


local function wrap(name, make)
    local f = _G[name]
    if not f or f == wrapped[name] then return end
    local w = make(f)
    wrapped[name] = w
    _G[name] = w
end


local function placementIndicatorActive()
    local cursor = activeCursor
    if not driving or not cursor then return false end
    if cursor.Type == "ISMoveableCursor" then
        return ISMoveableCursor and ISMoveableCursor.mode[cursor.player or 0] == "place"
    end
    return type(cursor.rotateKey) == "function" and type(cursor.nSprite) == "number"
end





local function infoWindowAside()
    local window = ISMoveableInfoWindow
    if not window or window.prerender == wrapped.infoWindow then return end
    local prerender = window.prerender
    wrapped.infoWindow = function(self)
        local at = window.displayPosition
        if not viewOn() or at ~= "cursor" and at ~= "norender" then return prerender(self) end
        window.displayPosition = "left"
        local ok, err = pcall(prerender, self)
        window.displayPosition = at
        if not ok then error(err) end
    end
    window.prerender = wrapped.infoWindow
end






local function placeWalks()
    local cursor = ISPlace3DItemCursor
    if not cursor or cursor.create == wrapped.placeCreate then return end
    local create = cursor.create
    wrapped.placeCreate = function(self, ...)
        if not viewOn() then return create(self, ...) end
        local test = luautils.walkAdjAltTest
        luautils.walkAdjAltTest = function(playerObj, square, altSquare, keepActions)
            return test(playerObj, square, nil, keepActions)
        end
        local ok, err = pcall(create, self, ...)
        luautils.walkAdjAltTest = test
        if not ok then error(err) end
    end
    cursor.create = wrapped.placeCreate
end




local function turnByKeyOnly(name)
    local class, key = _G[name], name .. ".rotateMouse"
    if not class or not class.rotateMouse or class.rotateMouse == wrapped[key] then return end
    local turn = class.rotateMouse
    wrapped[key] = function(self, ...)
        if viewOn() then return end
        return turn(self, ...)
    end
    class.rotateMouse = wrapped[key]
end





local function driveOnly(cursor, isRender, x, y, z, square)
    if getCell():getDrag(cursor.player or 0) ~= cursor then return end
    if TRACE_BUILD_EVENT and buildTraceCount < buildTraceLimit then
        buildTraceCount = buildTraceCount + 1
        print("[ViewpointBuildB42.23] callback cursor=" .. tostring(cursor.Type)
            .. " target=" .. tostring(x) .. "," .. tostring(y) .. "," .. tostring(z)
            .. " render=" .. tostring(isRender))
    end
    if not isRender then ViewpointBuild.refreshConstructionValidity(cursor, square) end
    DoTileBuilding(cursor, isRender, x, y, z, square)
end

local function driveOnlyJoypad(cursor, isRender, x, y, z)
    if getCell():getDrag(cursor.player or 0) ~= cursor then return end
    if not isRender then ViewpointBuild.refreshConstructionValidity(cursor, cursor.square) end
    DoTileBuildingJoyPad(cursor, isRender, x, y, z)
end

local function bindBuildEvent(event, original, replacement)
    if not event or not original then return false end
    event.Remove(original)
    event.Remove(replacement)
    event.Add(replacement)
    return true
end

local function start()
    local held = holdGhosts()
    for _, name in ipairs(QUIET) do
        wrap(name, function(f)
            return function(...)
                if viewOn() and not placementIndicatorActive() then return end
                return f(...)
            end
        end)
    end
    wrap("Render3DItem", itemPreview)
    infoWindowAside()
    placeWalks()
    turnByKeyOnly("ISBuildingObject")
    turnByKeyOnly("ISMoveableCursor")
    wrap("screenToIsoX", function(f) return function(...) if point then return point.x end return f(...) end end)
    wrap("screenToIsoY", function(f) return function(...) if point then return point.y end return f(...) end end)
    local keyboardEvent = Events.OnDoTileBuilding_Keyboard
    if keyboardEvent and bindBuildEvent(keyboardEvent, DoTileBuilding, driveOnly) then
        if TRACE_BUILD_EVENT then
            print("[ViewpointBuildB42.23] event-route=split-keyboard result=bound joypad=preserved")
        end
    else
        local legacyEvent = Events.OnDoTileBuilding2
        local legacyCreated = false
        if not legacyEvent and LuaEventManager and type(LuaEventManager.AddEvent) == "function" then
            local ok, result = pcall(LuaEventManager.AddEvent, "OnDoTileBuilding2")
            if ok then
                legacyEvent = Events.OnDoTileBuilding2 or result
                legacyCreated = legacyEvent ~= nil
            else
                print("[ViewpointBuildB42.23] legacy-event-create failed=" .. tostring(result))
            end
        end
        if legacyEvent then
            bindBuildEvent(legacyEvent, DoTileBuilding, driveOnly)
            if TRACE_BUILD_EVENT then
                print("[ViewpointBuildB42.23] event-route=legacy created=" .. tostring(legacyCreated))
            end
        elseif TRACE_BUILD_EVENT then
            print("[ViewpointBuildB42.23] event-route=unavailable legacy=false keyboard=false")
        end
    end
    print("[Viewpoint] building in the view: the game's cursors driven by the crosshair"
        .. (held and "" or "; their isometric previews could not be held off"))
end

Events.OnGameStart.Add(start)
