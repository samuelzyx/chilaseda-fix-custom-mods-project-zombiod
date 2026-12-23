require "ISUI/ISUIElement"

local viewpointLoaded = pcall(require, "Viewpoint_Loot")
if not viewpointLoaded or type(ViewpointLoot) ~= "table" then
    print("[ChilaSeda_ViewpointHaloNotifications] Viewpoint unavailable; patch skipped.")
    return
end

local TAG = "[ChilaSeda_ViewpointHaloNotifications] "
require "ChilaSeda_ViewpointRuneExpRouting"
local MAX_TRANSIENT_NOTIFICATIONS = 3
local DISPLAY_MS = 6000
local PROTECTED_DISPLAY_MS = 15000
local REPEAT_GROUP_WINDOW_MS = 750
local MAX_NOTICE_TRACE_LINES = 32
-- Vanilla HaloTextHelper.COLOR_GREEN (137,232,148) and COLOR_RED (255,105,97).
local LEVEL_UP_GREEN = { r = 137 / 255, g = 232 / 255, b = 148 / 255 }
local TRAIT_HARMFUL_RED = { r = 255 / 255, g = 105 / 255, b = 97 / 255 }
local XP_ICON_DEFAULT = "media/ui/SkillPanel/SkillUnit_fill.png"
local STRENGTH_ICON
local PERK_ICONS = {
	carpentry = "media/ui/Sidebar/48/Carpentry_On_48.png",
	woodwork = "media/ui/Sidebar/48/Carpentry_On_48.png",
	foraging = "media/ui/Sidebar/48/Search_On_48.png",
	plantscavenging = "media/ui/Sidebar/48/Search_On_48.png",
	fishing = "media/ui/survival_guide_spiffo/category_fishing.png",
	farming = "media/ui/survival_guide_spiffo/category_farming.png",
	cooking = "media/ui/survival_guide_spiffo/category_food_and_water.png",
	mechanics = "media/ui/survival_guide_spiffo/category_vehicles.png",
	firstaid = "media/ui/survival_guide_spiffo/mood_first_aid.png",
	tailoring = "media/ui/Traits/trait_tailor.png",
	trapping = "media/ui/survival_guide_spiffo/category_ranching.png",
	aiming = "media/ui/Reticle/aimCircle08.png",
	reloading = "media/ui/survival_guide_spiffo/category_combat.png",
	axe = "media/ui/survival_guide_spiffo/category_combat.png",
	longblade = "media/ui/survival_guide_spiffo/category_combat.png",
	longblunt = "media/ui/survival_guide_spiffo/category_combat.png",
	smallblade = "media/ui/survival_guide_spiffo/category_combat.png",
	smallblunt = "media/ui/survival_guide_spiffo/category_combat.png",
	spear = "media/ui/survival_guide_spiffo/category_combat.png",
	fitness = "media/ui/survival_guide_spiffo/category_movement.png",
	strength = "Base.DumbBell",
	lightfoot = "media/ui/survival_guide_spiffo/category_movement.png",
	nimble = "media/ui/survival_guide_spiffo/category_movement.png",
	sneak = "media/ui/survival_guide_spiffo/category_movement.png",
	sprinting = "media/ui/survival_guide_spiffo/category_movement.png",
	electricity = "media/ui/survival_guide_spiffo/category_crafting.png",
	maintenance = "media/ui/survival_guide_spiffo/category_crafting.png",
	metalwelding = "media/ui/survival_guide_spiffo/category_crafting.png",
}
local notifications = {}
local traitSemanticDiagnostics = {}
local genericTraitArrowDiagnostics = {}
local genericTraitArrowTraceCount = 0
local MAX_GENERIC_TRAIT_ARROW_TRACE_LINES = 12
local TRACE_TRAIT_SEMANTICS = false -- Temporary Jill validation trace; disable after Chila confirms trait colors.
local traitSemanticTraceCount = 0
local MAX_TRAIT_SEMANTIC_TRACE_LINES = 12
local overlay
local activeCompanionDogHaloAnchor
local companionDogHookInstalled = false
local dogProjectionTraceCount = 0
local MAX_DOG_PROJECTION_TRACE_LINES = 8
local dogProjectionDiagnostics = {}
local hudVisibilityTraceCount = 0
local lastHudVisibilityState = nil
local hudVisibilityFallbackLogged = false
local notificationSequence = 0
local noticeTraceCount = 0
local groupedNoticeTraceCount = 0
local wrapText

local function nowMs()
	if type(getTimestampMs) == "function" then return getTimestampMs() end
	return math.floor(os.clock() * 1000)
end

if ChilaSedaViewpointHaloXPEnabled == nil then ChilaSedaViewpointHaloXPEnabled = true end

local function notificationLifetime(priority, requestedDurationMs)
    local duration = tonumber(requestedDurationMs) or DISPLAY_MS
    if priority == "protected" and duration < PROTECTED_DISPLAY_MS then
        duration = PROTECTED_DISPLAY_MS
    end
    return math.max(0, duration)
end

local function translateViewpointHaloMessage(message)
	if type(message) ~= "string" then return message end
	local normalized = message:lower():gsub("%s+", " "):gsub("^%s+", ""):gsub("%s+$", "")
	if normalized ~= "too much weight to climb" and normalized ~= "peso demais para escalar" then
		return message
	end
	local key = "IGUI_ChilaSeda_ViewpointTooHeavyToClimb"
	if type(getText) == "function" then
		local ok, translated = pcall(getText, key)
		if ok and type(translated) == "string" and translated ~= "" and translated ~= key then
			return translated
		end
	end
	return "No puedes escalar porque cargas demasiado peso."
end

local function sortNotifications()
    table.sort(notifications, function(left, right)
        local leftProtected = left.priority == "protected"
        local rightProtected = right.priority == "protected"
        if leftProtected ~= rightProtected then return leftProtected end
        if left.createdAt ~= right.createdAt then return left.createdAt < right.createdAt end
        return left.sequence < right.sequence
    end)
end

local function transientNotificationCount()
    local count = 0
    for _, entry in ipairs(notifications) do
        if entry.priority ~= "protected" then count = count + 1 end
    end
    return count
end

local function notificationGroupKey(entry)
    local color = entry.color or {}
    local arrowColor = entry.arrowColor or {}
    local iconColor = entry.iconColor or {}
    local parts = {
        tostring(entry.priority or "transient"),
        tostring(entry.baseText or entry.text or ""),
        tostring(color.r or ""),
        tostring(color.g or ""),
        tostring(color.b or ""),
        tostring(entry.arrow),
        tostring(arrowColor.r or ""),
        tostring(arrowColor.g or ""),
        tostring(arrowColor.b or ""),
        tostring(iconColor.r or ""),
        tostring(iconColor.g or ""),
        tostring(iconColor.b or ""),
        tostring(entry.worldAnchorId or ""),
    }
    for _, icon in ipairs(entry.icons or {}) do
        parts[#parts + 1] = tostring(icon)
    end
    return table.concat(parts, "\31")
end

local function groupRepeatedNotification(entry)
    if type(entry) ~= "table" or type(entry.createdAt) ~= "number" then return nil end
    local groupKey = notificationGroupKey(entry)
    for index = #notifications, 1, -1 do
        local current = notifications[index]
        local lastRepeatedAt = current and (current.lastRepeatedAt or current.createdAt)
        if current and current.groupKey == groupKey
                and type(lastRepeatedAt) == "number"
                and entry.createdAt >= lastRepeatedAt
                and entry.createdAt - lastRepeatedAt <= REPEAT_GROUP_WINDOW_MS then
            current.baseText = current.baseText or current.text or ""
            current.repeatCount = (tonumber(current.repeatCount) or 1) + 1
            current.lastRepeatedAt = entry.createdAt
            current.text = current.baseText .. " (x" .. tostring(current.repeatCount) .. ")"
            current.lines = type(wrapText) == "function" and wrapText(current.text, 68) or { current.text }
            current.createdAt = entry.createdAt
            current.sequence = entry.sequence or current.sequence
            current.durationMs = entry.durationMs or current.durationMs
            current.expiresAt = entry.expiresAt or current.expiresAt
            sortNotifications()
            return current
        end
    end
    return nil
end

local function enqueueNotification(entry)
    if type(entry) ~= "table" then return false, nil end
    entry.baseText = entry.baseText or entry.text or ""
    entry.repeatCount = tonumber(entry.repeatCount) or 1
    entry.lastRepeatedAt = entry.lastRepeatedAt or entry.createdAt
    entry.groupKey = entry.groupKey or notificationGroupKey(entry)
    local grouped = groupRepeatedNotification(entry)
    if grouped then return true, nil, grouped end
    notifications[#notifications + 1] = entry
    local evicted
    while transientNotificationCount() > MAX_TRANSIENT_NOTIFICATIONS do
        local oldestIndex
        local oldestSequence
        for index, candidate in ipairs(notifications) do
            if candidate.priority ~= "protected"
                    and (oldestSequence == nil or candidate.sequence < oldestSequence) then
                oldestIndex = index
                oldestSequence = candidate.sequence
            end
        end
        if not oldestIndex then break end
        evicted = table.remove(notifications, oldestIndex)
    end
    sortNotifications()
    return true, evicted, nil
end

local function expireNotifications(current)
    for index = #notifications, 1, -1 do
        local entry = notifications[index]
        if type(entry.expiresAt) == "number" and entry.expiresAt <= current then
            table.remove(notifications, index)
        end
    end
    sortNotifications()
end

local function traceNotice(event, entry)
    if event == "grouped" then
        if groupedNoticeTraceCount >= 12 then return end
        groupedNoticeTraceCount = groupedNoticeTraceCount + 1
    else
        if noticeTraceCount >= MAX_NOTICE_TRACE_LINES then return end
        noticeTraceCount = noticeTraceCount + 1
    end
    local source = tostring(entry.source or "unspecified"):gsub("[\r\n]", " ")
    local color = entry.color or {}
    local function component(value)
        if type(value) ~= "number" then return "na" end
        return string.format("%.3f", value)
    end
    local text = tostring(entry.text or ""):gsub("%s+", " "):sub(1, 96)
    print(TAG .. "notice event=" .. event .. " priority=" .. tostring(entry.priority)
        .. " source=" .. source .. " durationMs=" .. tostring(entry.durationMs)
        .. " worldAnchor=" .. tostring(entry.worldAnchorId or "none")
        .. " rgb=" .. component(color.r) .. "," .. component(color.g) .. "," .. component(color.b)
        .. " text=" .. text .. " active=" .. tostring(#notifications))
end

wrapText = function(text, maxChars)
	local lines = {}
	local line = ""
	for word in tostring(text):gmatch("%S+") do
		if line ~= "" and #line + #word + 1 > maxChars then
			lines[#lines + 1] = line
			line = word
		else
			line = line == "" and word or (line .. " " .. word)
		end
	end
	if line ~= "" then lines[#lines + 1] = line end
	if #lines > 2 then
		lines[2] = lines[2]:sub(1, maxChars - 3) .. "..."
		while #lines > 2 do table.remove(lines) end
	end
	return lines
end

local function drawDirectionTriangle(self, x, y, size, pointsUp, color, alpha)
	local centerX = x + math.floor(size / 2)
	local r, g, b = color.r, color.g, color.b
	for row = 0, size - 1 do
		local progress = pointsUp and (row + 1) / size or (size - row) / size
		local rowWidth = math.max(1, math.floor(size * progress))
		self:drawRect(centerX - math.floor(rowWidth / 2), y + row,
			rowWidth, 1, alpha, r, g, b)
	end
end

local function drawInlineLine(self, line, y, font, color, icons, arrow, arrowColor, iconColor, centerX)
	local manager = getTextManager()
	local parts = {}
	if arrow ~= nil then
		parts[#parts + 1] = { direction = arrow, color = arrowColor or color }
	end
	local cursor = 1
	while true do
		local startAt, endAt, iconIndex = line:find("%[ICON:(%d+)%]", cursor)
		if not startAt then
			if cursor <= #line then
				parts[#parts + 1] = { text = line:sub(cursor) }
			end
			break
		end
		if startAt > cursor then
			parts[#parts + 1] = { text = line:sub(cursor, startAt - 1) }
		end
		parts[#parts + 1] = { icon = icons[tonumber(iconIndex)] }
		cursor = endAt + 1
	end

	local iconSize = manager:getFontHeight(font)
	local totalWidth = 0
	for _, part in ipairs(parts) do
		if part.icon or part.direction ~= nil then
			part.width = iconSize
		else
			part.width = manager:MeasureStringX(font, part.text)
		end
		totalWidth = totalWidth + part.width
	end

	local x = (self.width - totalWidth) / 2
	if type(centerX) == "number" then
		x = math.max(0, math.min(self.width - totalWidth, centerX - totalWidth / 2))
	end
	for _, part in ipairs(parts) do
		if part.icon then
			local texture = part.icon
			if type(texture) == "string" then
				local texturePath = texture:gsub("\\", "/")
				if not texturePath:match("%.[%w]+$") then texturePath = texturePath .. ".png" end
				texture = getTexture(texturePath)
			end
			if texture then
				local textureWidth = texture:getWidth()
				local textureHeight = texture:getHeight()
				local scale = iconSize / math.max(textureWidth, textureHeight)
				local drawWidth = textureWidth * scale
				local drawHeight = textureHeight * scale
				self:drawTextureScaled(texture, x, y + (iconSize - drawHeight) / 2,
					drawWidth, drawHeight, 1,
					iconColor and iconColor.r or 1,
					iconColor and iconColor.g or 1,
					iconColor and iconColor.b or 1)
			end
			x = x + part.width
		elseif part.direction ~= nil then
			drawDirectionTriangle(self, x + 1, y + 1, iconSize, part.direction,
				{ r = 0, g = 0, b = 0 }, 0.9)
			drawDirectionTriangle(self, x, y, iconSize, part.direction, part.color or color, 1)
			x = x + part.width
		else
			local partColor = part.color or color
			self:drawText(part.text, x + 1, y + 1, 0, 0, 0, 0.9, font)
			self:drawText(part.text, x, y,
				partColor.r, partColor.g, partColor.b, 1, font)
			x = x + part.width
		end
	end
end

local function isLocalPlayer(player)
	if not player then return false end
	if type(getSpecificPlayer) ~= "function" then return false end
	local localPlayer = getSpecificPlayer(0)
	if player == localPlayer then return true end
	return type(player.getPlayerNum) == "function"
		and localPlayer and type(localPlayer.getPlayerNum) == "function"
		and player:getPlayerNum() == localPlayer:getPlayerNum()
end

local function safeMethodValue(object, method)
	if not object then return nil end
	local ok, value = pcall(function() return object[method](object) end)
	return ok and value or nil
end

local function traceDogProjection(reason)
	if dogProjectionDiagnostics[reason] or dogProjectionTraceCount >= MAX_DOG_PROJECTION_TRACE_LINES then return end
	dogProjectionDiagnostics[reason] = true
	dogProjectionTraceCount = dogProjectionTraceCount + 1
	print(TAG .. "companion-dog-projection fallback=" .. tostring(reason))
end

local function projectDogHaloAnchor(animal)
	if not animal then return nil, nil, "anchor-unavailable" end
	local bridge = ChilaSedaViewpointFogJ
	if not bridge or type(bridge.active) ~= "function"
			or type(bridge.prepareNativeForagePins) ~= "function"
			or type(bridge.projectNativeForagePin) ~= "function" then
		return nil, nil, "projection-bridge-unavailable"
	end
	local okActive, active = pcall(bridge.active)
	if not okActive or active ~= true then return nil, nil, "viewpoint-inactive" end
	local player = type(getSpecificPlayer) == "function" and getSpecificPlayer(0) or nil
	local playerNum = safeMethodValue(player, "getPlayerNum") or 0
	local okPrepare, prepared = pcall(bridge.prepareNativeForagePins, playerNum)
	if not okPrepare or prepared ~= true then return nil, nil, "camera-prepare-failed" end
	local x = safeMethodValue(animal, "getX")
	local y = safeMethodValue(animal, "getY")
	local z = safeMethodValue(animal, "getZ")
	if type(x) ~= "number" or type(y) ~= "number" or type(z) ~= "number" then
		return nil, nil, "world-position-unavailable"
	end
	local okProject, inFront = pcall(bridge.projectNativeForagePin, x, y, z, 1.05)
	if not okProject or inFront ~= true then return nil, nil, "anchor-not-in-front" end
	local okScreen, screenX, screenY = pcall(function()
		return bridge.nativeForagePinScreenX(), bridge.nativeForagePinScreenY()
	end)
	if not okScreen or type(screenX) ~= "number" or type(screenY) ~= "number" then
		return nil, nil, "screen-position-unavailable"
	end
	return screenX, screenY
end

local function perkIconFor(perk)
	if perk and type(perk.getId) == "function" then
		local ok, perkId = pcall(perk.getId, perk)
		if ok and type(perkId) == "string" and perkId ~= "" then
			local key = perkId:lower():gsub("[%s_%-]", "")
			local icon = PERK_ICONS[key]
			if icon == "Base.DumbBell" then
				if not STRENGTH_ICON and ScriptManager and ScriptManager.instance then
					local okItem, item = pcall(function()
						return ScriptManager.instance:getItem(icon)
					end)
					if okItem and item then
						local okTexture, texture = pcall(function()
							local icon = item:getNormalTexture()
							local variants = item:getIconsForTexture()
							if variants and not variants:isEmpty() then icon = variants:get(0) end
							return icon
						end)
						if okTexture then STRENGTH_ICON = texture or false end
					end
				end
				if STRENGTH_ICON then
					return STRENGTH_ICON ~= false and STRENGTH_ICON or XP_ICON_DEFAULT
				end
			elseif icon then
				return icon
			end
		end
	end
	return XP_ICON_DEFAULT
end

local function translatedText(key)
	if type(getText) ~= "function" then return nil end
	local ok, value = pcall(getText, key)
	if ok and type(value) == "string" and value ~= "" and value ~= key then return value end
	return nil
end

local function containsTranslatedName(normalized, key)
	local translated = translatedText(key)
	return translated and normalized:find(translated:lower(), 1, true) ~= nil
end

local function sleepTraitKind(text)
	local normalized = tostring(text or ""):lower()
	if normalized:find("insomne", 1, true)
			or normalized:find("wakeful", 1, true)
			or normalized:find("less sleep", 1, true)
			or normalized:find("menor necesidad de sueño", 1, true)
			or containsTranslatedName(normalized, "UI_trait_LessSleep") then
		return "lessSleep"
	end
	if normalized:find("dormil", 1, true)
			or normalized:find("sleepyhead", 1, true)
			or normalized:find("more sleep", 1, true)
			or normalized:find("mayor necesidad de sueño", 1, true)
			or containsTranslatedName(normalized, "UI_trait_MoreSleep") then
		return "moreSleep"
	end
	return nil
end

local function sleepTraitDisplay(kind, pointsUp)
	local needsLessSleep = kind == "lessSleep"
	if type(pointsUp) == "boolean" then
		if kind == "lessSleep" then
			needsLessSleep = pointsUp
		elseif kind == "moreSleep" then
			needsLessSleep = not pointsUp
		end
	end
	local key = needsLessSleep
		and "UI_ChilaSeda_ViewpointHalo_LessSleep"
		or "UI_ChilaSeda_ViewpointHalo_MoreSleep"
	local fallback = needsLessSleep and "Needs less sleep" or "Needs more sleep"
	local translated = translatedText(key)
	return translated or fallback, translated and "translation" or "fallback",
		needsLessSleep and "less" or "more"
end

local function sleepTraitDelta(kind, pointsUp)
	if type(pointsUp) ~= "boolean" then return nil, nil, nil end
	local beneficial
	if kind == "lessSleep" then
		beneficial = pointsUp
	elseif kind == "moreSleep" then
		beneficial = not pointsUp
	else
		return nil, nil, nil
	end
	return beneficial,
		beneficial and LEVEL_UP_GREEN or TRAIT_HARMFUL_RED,
		beneficial and "beneficial" or "harmful"
end

local function traitSemanticColor(text)
	local normalized = tostring(text or ""):lower()
	local beneficial = {
		"poca sed", "menos sed", "low thirst", "less thirsty", "less thirst",
		"comedor ligero", "light eater", "comes con menos frecuencia", "eat less frequently",
	}
	local harmful = {
		"sanador lento", "propenso a enfermar", "slow healer", "prone to illness",
		"sueño inquieto", "sueno inquieto", "insomniac", "hearty appetite", "comilón", "comilon",
		"necesitas comer mas", "necesita comer mas", "needs to eat more",
	}
	local semanticColor, semanticName
	for _, phrase in ipairs(beneficial) do
		if normalized:find(phrase, 1, true) then
			semanticColor, semanticName = LEVEL_UP_GREEN, "beneficial"
			break
		end
	end
	if not semanticColor then
		for _, phrase in ipairs(harmful) do
			if normalized:find(phrase, 1, true) then
				semanticColor, semanticName = TRAIT_HARMFUL_RED, "harmful"
				break
			end
		end
	end
	local translatedTraits = {
		{ key = "UI_trait_lighteater", effect = "beneficial" },
		{ key = "UI_trait_Insomniac", effect = "harmful" },
		{ key = "UI_trait_heartyappetite", effect = "harmful" },
	}
	if not semanticColor then
		for _, trait in ipairs(translatedTraits) do
			if containsTranslatedName(normalized, trait.key) then
				semanticName = trait.effect
				semanticColor = semanticName == "beneficial" and LEVEL_UP_GREEN or TRAIT_HARMFUL_RED
				break
			end
		end
	end
	if semanticColor and TRACE_TRAIT_SEMANTICS
			and traitSemanticTraceCount < MAX_TRAIT_SEMANTIC_TRACE_LINES then
		traitSemanticTraceCount = traitSemanticTraceCount + 1
		print(TAG .. "trait-semantic name=" .. normalized:gsub("[%s]+", " ")
			.. " effect=" .. semanticName .. " color=" .. semanticName
			.. " outcome=classified-localized-trait")
	end
	return semanticColor, semanticName
end

local function appetiteTraitDisplay(text)
	local normalized = tostring(text or ""):lower()
	if normalized:find("hearty appetite", 1, true) or normalized:find("comilón", 1, true)
			or normalized:find("comilon", 1, true)
			or containsTranslatedName(normalized, "UI_trait_heartyappetite") then
		return translatedText("UI_ChilaSeda_ViewpointHalo_HeartyAppetite") or "Needs to eat more",
			"hearty-appetite-translation"
	end
	if normalized:find("light eater", 1, true) or normalized:find("comedor ligero", 1, true)
			or containsTranslatedName(normalized, "UI_trait_lighteater") then
		return translatedText("UI_ChilaSeda_ViewpointHalo_LightEater") or "Needs to eat less",
			"light-eater-translation"
	end
	return nil, nil
end

local function traitArrowColor(pointsUp, semanticColor, inputColor)
	if semanticColor then return semanticColor, "semantic" end
	if pointsUp == false then return TRAIT_HARMFUL_RED, "direction-default" end
	return inputColor, "input"
end

local function traitIconForMessage(text)
	local normalized = tostring(text):lower()
	if normalized:find("sed", 1, true) or normalized:find("thirst", 1, true) then
		return "media/ui/Moodles/32/Status_Thirst.png"
	end
	if normalized:find("sanador lento", 1, true) or normalized:find("slow healer", 1, true) then
		return "media/ui/Moodles/32/Status_InjuredMinor.png"
	end
	if normalized:find("propenso a enfermar", 1, true)
			or normalized:find("prone to illness", 1, true) then
		return "media/ui/Moodles/32/Mood_Ill.png"
	end
	if sleepTraitKind(text) or normalized:find("insomn", 1, true)
			or normalized:find("sleep", 1, true) or normalized:find("sueño", 1, true)
			or normalized:find("sueno", 1, true) or normalized:find("dormir", 1, true)
			or normalized:find("fatig", 1, true) or normalized:find("cansad", 1, true) then
		return "media/ui/Moodles/32/Mood_Sleepy.png"
	end
	return nil
end

local function addNotification(text, color, arrow, arrowColor, icon, traitStyle, iconColor,
        priority, source, durationMs, anchor)
	if type(text) ~= "string" or text == "" then return false end
	if traitStyle and not icon then icon = traitIconForMessage(text) end
	local icons = {}
	if type(icon) == "string" and icon:match("%S") and not text:find("[img=", 1, true) then
		text = "[img=" .. icon .. "] " .. text
	elseif icon and not text:find("[img=", 1, true) and not text:find("[ICON:", 1, true) then
		icons[1] = icon
		text = "[ICON:1] " .. text
	end
	text = text:gsub("%[img=([^%]]+)%]", function(texturePath)
		icons[#icons + 1] = texturePath
		return " [ICON:" .. #icons .. "] "
	end)
	text = text:gsub("^%s*(.-)%s*$", "%1")
	if text == "" then return false end
	local createdAt = nowMs()
	notificationSequence = notificationSequence + 1
	local noticePriority = priority == "protected" and "protected" or "transient"
	local displayMs = notificationLifetime(noticePriority, durationMs)
	local anchorId
	if anchor then
		local onlineId, animalId
		local okOnline, onlineValue = pcall(function() return anchor:getOnlineID() end)
		local okAnimal, animalValue = pcall(function() return anchor:getAnimalID() end)
		if okOnline then onlineId = onlineValue end
		if okAnimal then animalId = animalValue end
		anchorId = tostring(onlineId or animalId or anchor)
	end
	local entry = {
		text = text,
		lines = wrapText(text, 68),
		icons = icons,
		color = color or { r = 1, g = 1, b = 1 },
		arrow = arrow,
		arrowColor = arrowColor,
		iconColor = iconColor,
		priority = noticePriority,
		source = source or "unspecified",
		worldAnchor = anchor,
		worldAnchorId = anchorId,
		createdAt = createdAt,
		sequence = notificationSequence,
		durationMs = displayMs,
		expiresAt = createdAt + displayMs,
	}
	local queued, evicted, grouped = enqueueNotification(entry)
	if not queued then return false end
	traceNotice(grouped and "grouped" or "queued", grouped or entry)
	if evicted then traceNotice("evicted", evicted) end
	return true
end

local function hudVisibilityState()
	local handler = ISUIHandler
	if type(handler) == "table" and type(handler.allUIVisible) == "boolean" then
		return handler.allUIVisible, "ISUIHandler.allUIVisible"
	end
	return true, "fallback-visible"
end

local function syncOverlayVisibility()
	if not overlay then return false end
	local hudVisible, source = hudVisibilityState()
	if source ~= "ISUIHandler.allUIVisible" and not hudVisibilityFallbackLogged then
		hudVisibilityFallbackLogged = true
		print(TAG .. "hud-visibility state unavailable; fallback=visible")
	end
	if lastHudVisibilityState ~= hudVisible then
		lastHudVisibilityState = hudVisible
		if hudVisibilityTraceCount < 12 then
			hudVisibilityTraceCount = hudVisibilityTraceCount + 1
			print(TAG .. "hud-visibility=" .. (hudVisible and "visible" or "hidden")
				.. " source=" .. source .. " notices=" .. tostring(#notifications))
		end
	end
	local shouldBeVisible = hudVisible and #notifications > 0
	if overlay.visible ~= shouldBeVisible then
		local ok, err = pcall(function() overlay:setVisible(shouldBeVisible) end)
		if not ok then
			if hudVisibilityTraceCount < 12 then
				hudVisibilityTraceCount = hudVisibilityTraceCount + 1
				local detail = tostring(err):gsub("[\\r\\n]", " ")
				print(TAG .. "hud-visibility apply-failed=" .. detail)
			end
			return false
		end
		if hudVisibilityTraceCount < 12 then
			hudVisibilityTraceCount = hudVisibilityTraceCount + 1
			print(TAG .. "hud-visibility overlay=" .. (shouldBeVisible and "shown" or "hidden"))
		end
	end
	return shouldBeVisible
end

local function removeEmptyOverlay()
	if #notifications > 0 or not overlay then return false end
	local current = overlay
	pcall(function() current:setVisible(false) end)
	pcall(function() current:removeFromUIManager() end)
	if overlay == current then overlay = nil end
	return true
end

ChilaSeda_ViewpointHaloNotifications = ISUIElement:derive("ChilaSeda_ViewpointHaloNotifications")

function ChilaSeda_ViewpointHaloNotifications:render()
	expireNotifications(nowMs())
	if #notifications == 0 then
		removeEmptyOverlay()
		return
	end
	if not syncOverlayVisibility() then return end

	-- Keep every fixed Halo notice at the same compact size as the action-bar label.
	local font = UIFont.Small
	local textHeight = getTextManager():getFontHeight(font)
	local screenWidth = getCore():getScreenWidth()
	local screenHeight = getCore():getScreenHeight()
	local width = math.min(screenWidth * 0.76, 1120)
	local lineStep = textHeight + 3
	local totalHeight = 0
	for index, entry in ipairs(notifications) do
		totalHeight = totalHeight + #entry.lines * lineStep
		if index < #notifications then totalHeight = totalHeight + 8 end
	end
	local top = screenHeight * 0.235
	self:setX(0)
	self:setY(0)
	self:setWidth(screenWidth)
	self:setHeight(screenHeight)
	local y = top
	for _, entry in ipairs(notifications) do
		local entryHeight = #entry.lines * lineStep
		local anchorX, anchorY
		if entry.worldAnchor then
			local projectionReason
			anchorX, anchorY, projectionReason = projectDogHaloAnchor(entry.worldAnchor)
			if type(anchorX) ~= "number" or type(anchorY) ~= "number"
					or anchorX < 0 or anchorX > screenWidth or anchorY < 0 or anchorY > screenHeight then
				traceDogProjection(projectionReason or "projection-unavailable")
				anchorX, anchorY = nil, nil
			end
		end
		local entryY = anchorY and math.max(0, anchorY - entryHeight - 10) or y
		for lineIndex, line in ipairs(entry.lines) do
			local lineY = entryY + (lineIndex - 1) * lineStep
			local arrow
			if lineIndex == 1 then arrow = entry.arrow end
			drawInlineLine(self, line, lineY, font, entry.color, entry.icons,
				arrow, entry.arrowColor, entry.iconColor, anchorX)
		end
		if not anchorX then y = y + entryHeight + 8 end
	end
end

local function keepOverlayBehindUI()
	if not overlay then return end
	expireNotifications(nowMs())
	if #notifications == 0 then
		removeEmptyOverlay()
		return
	end
	if not syncOverlayVisibility() or not overlay.javaObject then return end
	local ok, ui = pcall(function() return UIManager.getUI() end)
	if not ok or not ui then return end
	local gotIndex, index = pcall(function() return ui:indexOf(overlay.javaObject) end)
	if not gotIndex or type(index) ~= "number" then return end
	if index > 0 then
		pcall(function()
			ui:remove(overlay.javaObject)
			ui:add(0, overlay.javaObject)
		end)
	elseif index < 0 then
		pcall(function() ui:add(0, overlay.javaObject) end)
	end
end

local function createOverlay()
	if overlay then
		syncOverlayVisibility()
		keepOverlayBehindUI()
		return
	end
	overlay = ChilaSeda_ViewpointHaloNotifications:new(0, 0, 1, 1)
	overlay.wantMouseEvents = false
	overlay:initialise()
	overlay:addToUIManager()
	overlay:setCapture(false)
	overlay.javaObject:setConsumeMouseEvents(false)
	syncOverlayVisibility()
	keepOverlayBehindUI()
end

if Events and Events.OnTick then Events.OnTick.Add(keepOverlayBehindUI) end
if Events and Events.OnTickEvenPaused then Events.OnTickEvenPaused.Add(keepOverlayBehindUI) end
function ChilaSeda_ViewpointHaloNotifications.showFixed(text, color, icon, durationMs, source)
	if source == "RuneExp" and ChilaSedaViewpointHaloXPEnabled == false then return false end
	if not addNotification(text, color, nil, nil, icon, nil, nil,
			"transient", source or "fixed", durationMs) then return false end
	createOverlay()
	return true
end

function ChilaSeda_ViewpointHaloNotifications.showProtected(text, color, icon, durationMs, source)
	if not addNotification(text, color, nil, nil, icon, nil, nil,
			"protected", source or "external", durationMs) then return false end
	createOverlay()
	return true
end

local function onSkillLevelUp(player, perk, level, gainedLevel)
	if gainedLevel ~= true or not isLocalPlayer(player) or not perk
			or type(perk.getName) ~= "function" then return end
	local ok, perkName = pcall(perk.getName, perk)
	if not ok or type(perkName) ~= "string" or perkName == "" then return end
	-- Keep the native level-up indicator and the +1 text; no extra skill icon.
	if addNotification(getText("UI_ChilaSeda_ViewpointHalo_LevelUp", perkName),
			LEVEL_UP_GREEN, nil, nil, "media/ui/ArrowUp.png", nil, LEVEL_UP_GREEN,
			"protected", "LevelPerk") then
		createOverlay()
	end
end

if Events and Events.LevelPerk then Events.LevelPerk.Add(onSkillLevelUp) end

-- Rune Exp owns the actual XP-drop callback (including fractional gains).
-- Route those same gains into the fixed Halo overlay without altering its bar.
local runeExpHookInstalled = false
local runeExpRouteTraceCount = 0
local MAX_RUNE_EXP_ROUTE_TRACE_LINES = 12
local function traceRuneExpRoute(message)
	if runeExpRouteTraceCount >= MAX_RUNE_EXP_ROUTE_TRACE_LINES then return end
	if ChilaSedaViewpointRuneExpTraceEnabled == false then return end
	runeExpRouteTraceCount = runeExpRouteTraceCount + 1
	print(TAG .. "Rune Exp route " .. message)
end

local function installRuneExpHaloHook()
	local expBar = ISExpBar
	if runeExpHookInstalled or not expBar or type(expBar.expDrop) ~= "function" then return false end
	local original = expBar.expDrop
	expBar.expDrop = function(self, perk, amount, ...)
		if tonumber(amount) and tonumber(amount) ~= 0 and perk
				and type(perk.getName) == "function" then
			local ok, name = pcall(perk.getName, perk)
			if ok and type(name) == "string" and name ~= "" then
				local xp = tonumber(amount)
				local sign = xp > 0 and "+" or ""
				local shown = ChilaSeda_ViewpointHaloNotifications.showFixed(
					 getText("UI_ChilaSeda_ViewpointHalo_XP", sign .. string.format("%.2f", xp), name),
					{ r = 1, g = 0.78, b = 0.32 }, perkIconFor(perk), nil, "RuneExp")
				local routing = ChilaSedaViewpointRuneExpRouting
				if routing and type(routing.shouldSuppressOriginalDrop) == "function" then
					local okSuppress, suppress = pcall(routing.shouldSuppressOriginalDrop,
						shown == true, ChilaSedaViewpointHaloXPEnabled ~= false)
					if okSuppress and suppress then
						local okSync, synced = pcall(routing.syncProgressBar, self, perk)
						if okSync and synced then
							local okType, skillType = pcall(perk.getType, perk)
							traceRuneExpRoute("result=progress-synced skill=" .. tostring(okType and skillType or "unknown"))
							return
						end
						traceRuneExpRoute("result=original-fallback reason=progress-sync-failed")
					end
				end
			end
		end
		return original(self, perk, amount, ...)
	end
	runeExpHookInstalled = true
	print(TAG .. "Rune Exp gains routed to fixed Halo notes")
	return true
end

installRuneExpHaloHook()
if Events and Events.OnGameStart then Events.OnGameStart.Add(installRuneExpHaloHook) end
if Events and Events.OnTick and not runeExpHookInstalled then
	local function retryRuneExpHaloHook()
		if installRuneExpHaloHook() then Events.OnTick.Remove(retryRuneExpHaloHook) end
	end
	Events.OnTick.Add(retryRuneExpHaloHook)
end

function ChilaSeda_ViewpointHaloNotifications:new(x, y, width, height)
	local object = ISUIElement.new(self, x, y, width, height)
	setmetatable(object, self)
	self.__index = self
	return object
end

local javaHelper
local proxy
local function installHaloTextHelperHook()
	local helper = HaloTextHelper
	if helper == nil or helper == proxy then return false end
	javaHelper = helper
	proxy = setmetatable({}, { __index = function(_, key) return javaHelper[key] end })

	local function wrapMethod(name, colorSelector, arrowSelector, arrowColorSelector, iconSelector)
		local original = javaHelper[name]
		if original == nil then return end
		local function isZombieCharacter(character)
			if character == nil then return false end
			if type(instanceof) == "function" then
				local ok, result = pcall(instanceof, character, "IsoZombie")
				if ok and result == true then return true end
			end
			local ok, method = pcall(function() return character.isZombie end)
			if ok and type(method) == "function" then
				local success, result = pcall(method, character)
				if success and result == true then return true end
			end
			return false
		end
		proxy[name] = function(...)
			local args = { ... }
			local player, message = args[1], args[2]
			local zombieCharacter = isZombieCharacter(player)
			if (isLocalPlayer(player) or zombieCharacter) and type(message) == "string" then
				message = translateViewpointHaloMessage(message)
				local normalizedMessage = message:lower():gsub("%s+", " ")
				if normalizedMessage:find("zombies nearby", 1, true)
						and normalizedMessage:find("slowing down", 1, true) then
					local key = "UI_ChilaSeda_ZombiesNearbySlowingDown"
					local translated
					if type(getText) == "function" then
						local ok, value = pcall(getText, key)
						if ok and type(value) == "string" and value ~= "" and value ~= key
								and not value:lower():find("zombies nearby", 1, true) then
							translated = value
						end
					end
					message = translated or message
				end
				local color = colorSelector(args)
				local arrow, arrowColor
				if arrowSelector then arrow = arrowSelector(args) end
				if arrowColorSelector then arrowColor = arrowColorSelector(args, color) end
				local sleepKind = sleepTraitKind(message)
				local labelSource, sleepNeed
				if sleepKind then message, labelSource, sleepNeed = sleepTraitDisplay(sleepKind, arrow) end
				if not sleepKind then
					local appetiteLabel, appetiteSource = appetiteTraitDisplay(message)
					if appetiteLabel then message, labelSource = appetiteLabel, appetiteSource end
				end
				local semanticColor
				if sleepKind and arrow ~= nil then
					local inputArrow = arrow
					local effect
					arrow, semanticColor, effect = sleepTraitDelta(sleepKind, inputArrow)
					local diagnosticKey = sleepKind .. ":" .. tostring(inputArrow)
					if not traitSemanticDiagnostics[diagnosticKey] then
						traitSemanticDiagnostics[diagnosticKey] = true
						local inputDirection = inputArrow and "up" or "down"
						local displayDirection = arrow and "up" or "down"
						local colorName = effect == "beneficial" and "green" or "red"
						print(TAG .. "sleep-trait kind=" .. sleepKind
							.. " input=" .. inputDirection .. " display=" .. displayDirection
							.. " effect=" .. tostring(effect) .. " color=" .. colorName
							.. " outcome=sleep-need-" .. tostring(sleepNeed)
							.. " label-source=" .. tostring(labelSource))
					end
				else
					local semanticEffect
					semanticColor, semanticEffect = traitSemanticColor(message)
					if semanticEffect and arrow ~= nil then
						arrow = semanticEffect == "beneficial"
					end
				end
				if semanticColor then
					color = semanticColor
				end
				local icon = iconSelector and iconSelector(args) or nil
				local traitStyle = name == "addTextWithArrow"
					or (name == "addText" and traitIconForMessage(message) ~= nil)
				if traitStyle and arrow ~= nil then
					local arrowColorSource
					arrowColor, arrowColorSource = traitArrowColor(arrow, semanticColor, arrowColor)
					if arrowColorSource == "direction-default" then
						local diagnosticKey = tostring(message):lower()
						if genericTraitArrowTraceCount < MAX_GENERIC_TRAIT_ARROW_TRACE_LINES
								and not genericTraitArrowDiagnostics[diagnosticKey] then
							genericTraitArrowDiagnostics[diagnosticKey] = true
							genericTraitArrowTraceCount = genericTraitArrowTraceCount + 1
							print(TAG .. "generic-trait-arrow name=" .. tostring(message):gsub("[%s]+", " ")
								.. " direction=down color=red source=direction-default")
						end
					end
				end
				local priority = zombieCharacter and "transient" or "protected"
				local source = zombieCharacter and "HaloTextHelper.zombie." .. tostring(name)
					or "HaloTextHelper." .. tostring(name)
				addNotification(message, color, arrow, arrowColor, icon, traitStyle,
					nil, priority, source, nil, activeCompanionDogHaloAnchor)
				createOverlay()
				return
			end
			return original(...)
		end
	end

	local white = { r = 1, g = 1, b = 1 }
	local green = { r = 0.35, g = 1, b = 0.48 }
	local red = { r = 1, g = 0.38, b = 0.34 }
	local function fixed(color) return function() return color end end
	local function colorComponent(color, field, getter)
		local ok, value = pcall(function() return color[field] end)
		if ok and type(value) == "number" then return value end
		local okGetter, method = pcall(function() return color[getter] end)
		if okGetter and type(method) == "function" then
			local okValue, result = pcall(method, color)
			if okValue and type(result) == "number" then return result end
		end
		return nil
	end
	local function normalizedColor(r, g, b)
		if type(r) ~= "number" or type(g) ~= "number" or type(b) ~= "number" then return white end
		if r > 1 or g > 1 or b > 1 then
			r, g, b = r / 255, g / 255, b / 255
		end
		return { r = r, g = g, b = b }
	end
	local function rgb(args, first)
		if type(args[first]) == "number" then
			return normalizedColor(args[first], args[first + 1], args[first + 2])
		end
		local color = args[first]
		if color then
			local r = colorComponent(color, "r", "getR")
			local g = colorComponent(color, "g", "getG")
			local b = colorComponent(color, "b", "getB")
			if r and g and b then return normalizedColor(r, g, b) end
		end
		return white
	end
	local function arrowColor(args, arrowIndex, textColor)
		local textColorIndex = arrowIndex + 1
		local separateColorIndex = textColorIndex + (type(args[textColorIndex]) == "number" and 3 or 1)
		if args[separateColorIndex] ~= nil then return rgb(args, separateColorIndex) end
		return textColor
	end

	wrapMethod("addText", function(args)
		local message = args[2]
		if type(message) == "string" and message:find("[img=", 1, true) then return green end
		return args[3] and rgb(args, 4) or white
	end, nil, nil, function(args) return args[3] end)
	wrapMethod("addGoodText", fixed(green))
	wrapMethod("addBadText", fixed(red))
	wrapMethod("addTextWithArrow", function(args)
		local arrowIndex = type(args[3]) == "boolean" and 3 or 4
		return rgb(args, arrowIndex + 1)
	end, function(args)
		local arrowIndex = type(args[3]) == "boolean" and 3 or 4
		if type(args[arrowIndex]) == "boolean" then return args[arrowIndex] end
		return nil
	end, function(args)
		local arrowIndex = type(args[3]) == "boolean" and 3 or 4
		return arrowColor(args, arrowIndex, rgb(args, arrowIndex + 1))
	end)
	proxy.forceNextAddText = function() end
	HaloTextHelper = proxy
	print(TAG .. "all local HaloTextHelper notices routed to fixed screen UI")
	return true
end

local calloutTraceCount = 0
local MAX_CALLOUT_TRACE_LINES = 12
local function calloutSayLine(player)
	if not isLocalPlayer(player) then return nil end
	local okGetter, getter = pcall(function() return player.getSayLine end)
	if not okGetter or type(getter) ~= "function" then return nil end
	local okLine, line = pcall(getter, player)
	if not okLine or type(line) ~= "string" then return nil end
	line = line:gsub("^%s+", ""):gsub("%s+$", "")
	return line ~= "" and line or nil
end

local function captureCallout(player, previousLine, route)
	local line = calloutSayLine(player)
	if not line or line == previousLine then return end
	local shown = ChilaSeda_ViewpointHaloNotifications.showProtected(line,
		{ r = 1, g = 1, b = 1 }, nil, DISPLAY_MS, "Player.Callout")
	if calloutTraceCount < MAX_CALLOUT_TRACE_LINES then
		calloutTraceCount = calloutTraceCount + 1
		print(TAG .. "callout route=" .. tostring(route) .. " result="
			.. (shown and "shown" or "fallback") .. " source=IsoGameCharacter.Callout text=" .. line:sub(1, 72))
	end
end

local function installCalloutHaloHooks()
	local installed = false
	if type(ISEmoteRadialMenu) == "table" then
		if type(ISEmoteRadialMenu.onKeyReleased) == "function"
				and not ISEmoteRadialMenu.chilaSedaCalloutKeyHooked then
			local original = ISEmoteRadialMenu.onKeyReleased
			ISEmoteRadialMenu.onKeyReleased = function(key, ...)
				local player = type(getSpecificPlayer) == "function" and getSpecificPlayer(0) or nil
				local previousLine = calloutSayLine(player)
				local results = { original(key, ...) }
				captureCallout(player, previousLine, "Shout-key")
				return unpack(results)
			end
			ISEmoteRadialMenu.chilaSedaCalloutKeyHooked = true
			installed = true
		end
		if type(ISEmoteRadialMenu.emote) == "function" and not ISEmoteRadialMenu.chilaSedaCalloutEmoteHooked then
			local original = ISEmoteRadialMenu.emote
			ISEmoteRadialMenu.emote = function(self, emote, ...)
				local player = emote == "shout" and self and self.character or nil
				local previousLine = calloutSayLine(player)
				local results = { original(self, emote, ...) }
				if player then captureCallout(player, previousLine, "Shout-emote") end
				return unpack(results)
			end
			ISEmoteRadialMenu.chilaSedaCalloutEmoteHooked = true
			installed = true
		end
	end
	if type(ISDPadWheels) == "table" and type(ISDPadWheels.onShout) == "function"
			and not ISDPadWheels.chilaSedaCalloutHooked then
		local original = ISDPadWheels.onShout
		ISDPadWheels.onShout = function(player, ...)
			local previousLine = calloutSayLine(player)
			local results = { original(player, ...) }
			captureCallout(player, previousLine, "DPad-Shout")
			return unpack(results)
		end
		ISDPadWheels.chilaSedaCalloutHooked = true
		installed = true
	end
	return installed
end

installHaloTextHelperHook()
if Events and Events.OnGameStart then Events.OnGameStart.Add(installHaloTextHelperHook) end
local function installCompanionDogHaloAnchor()
	local companionDogs = CompanionDogs
	if type(companionDogs) ~= "table" or type(companionDogs.clientNotify) ~= "function" then
		return false
	end
	if companionDogs.ChilaSedaHaloAnchorHooked == true then return true end
	local original = companionDogs.clientNotify
	local unpackValues = table.unpack or unpack
	local function packValues(...)
		return { n = select("#", ...), ... }
	end
	companionDogs.clientNotify = function(command, args, owner, ...)
		local previousAnchor = activeCompanionDogHaloAnchor
		local animal = args and (args.__animal or args.animal) or nil
		if not animal and args and args.id ~= nil and type(getAnimal) == "function" then
			local okAnimal, result = pcall(getAnimal, tonumber(args.id))
			if okAnimal then animal = result end
		end
		local isDog = false
		if animal and type(companionDogs.isDog) == "function" then
			local okDog, result = pcall(companionDogs.isDog, animal)
			isDog = okDog and result == true
		end
		activeCompanionDogHaloAnchor = isDog and animal or nil
		local incoming = packValues(command, args, owner, ...)
		local okCall, results = pcall(function()
			return packValues(original(unpackValues(incoming, 1, incoming.n)))
		end)
		activeCompanionDogHaloAnchor = previousAnchor
		if not okCall then error(results, 0) end
		return unpackValues(results, 1, results.n)
	end
	companionDogs.ChilaSedaHaloAnchorHooked = true
	print(TAG .. "companion-dog-notify-hook=installed")
	return true
end
installCompanionDogHaloAnchor()
if Events and Events.OnGameStart then Events.OnGameStart.Add(installCompanionDogHaloAnchor) end
if Events and Events.OnTick and type(Events.OnTick.Add) == "function" then
	local function retryCompanionDogHaloAnchor()
		if installCompanionDogHaloAnchor() and Events.OnTick.Remove then
			Events.OnTick.Remove(retryCompanionDogHaloAnchor)
		end
	end
	Events.OnTick.Add(retryCompanionDogHaloAnchor)
end
installCalloutHaloHooks()
if Events and Events.OnGameStart then Events.OnGameStart.Add(installCalloutHaloHooks) end
if Events and Events.OnTick then
	local function retryCalloutHaloHooks()
		if installCalloutHaloHooks() then Events.OnTick.Remove(retryCalloutHaloHooks) end
	end
	Events.OnTick.Add(retryCalloutHaloHooks)
end

