local viewpointLoaded = pcall(require, "Viewpoint_Loot")
if not viewpointLoaded or type(ViewpointLoot) ~= "table" then
	print("[ChilaSeda_ViewpointAnimalFoodHalo] Viewpoint unavailable; patch skipped.")
	return
end

local ANIMAL_TAG = "[ChilaSeda_ViewpointAnimalPickupHalo] "
local FOOD_TAG = "[ChilaSeda_ViewpointFoodFullHalo] "
local MAX_ANIMAL_TRACE_LINES = 16
local MAX_FOOD_TRACE_LINES = 16
local animalTraceLines = 0
local foodTraceLines = 0
local animalInstallFallbackLogged = false
local animalInstallLogged = false
local foodFallbackLogged = false
local foodActionInstallLogged = false
local foodActionFallbackLogged = false
local drinkActionInstallLogged = false
local drinkActionFallbackLogged = false
local blockedFoodActions = setmetatable({}, { __mode = "k" })
local foodStatePlayer
local foodWasAtLevelFour

if ChilaSedaViewpointAnimalPickupHaloTrace == nil then
	ChilaSedaViewpointAnimalPickupHaloTrace = true
end
if ChilaSedaViewpointFoodFullHaloTrace == nil then
	ChilaSedaViewpointFoodFullHaloTrace = true
end

local function safeDetail(value)
	return tostring(value or ""):gsub("[\r\n]+", " "):sub(1, 120)
end

local function animalTrace(event, detail)
	if ChilaSedaViewpointAnimalPickupHaloTrace ~= true
			or animalTraceLines >= MAX_ANIMAL_TRACE_LINES then return end
	animalTraceLines = animalTraceLines + 1
	print(ANIMAL_TAG .. "event=" .. tostring(event) .. " " .. safeDetail(detail))
end

local function foodTrace(event, detail)
	if ChilaSedaViewpointFoodFullHaloTrace ~= true
			or foodTraceLines >= MAX_FOOD_TRACE_LINES then return end
	foodTraceLines = foodTraceLines + 1
	print(FOOD_TAG .. "event=" .. tostring(event) .. " " .. safeDetail(detail))
end

local function isLocalPlayer(player)
	if not player or type(getSpecificPlayer) ~= "function" then return false end
	local ok, localPlayer = pcall(getSpecificPlayer, 0)
	if not ok or not localPlayer then return false end
	if player == localPlayer then return true end
	local okPlayerMethod, playerMethod = pcall(function() return player.getPlayerNum end)
	local okLocalMethod, localMethod = pcall(function() return localPlayer.getPlayerNum end)
	if not okPlayerMethod or not okLocalMethod
			or type(playerMethod) ~= "function" or type(localMethod) ~= "function" then return false end
	local okPlayerNum, playerNum = pcall(playerMethod, player)
	local okLocalNum, localNum = pcall(localMethod, localPlayer)
	return okPlayerNum and okLocalNum and playerNum == localNum
end

local function animalDisplayName(animal)
	if not animal then return nil end
	for _, methodName in ipairs({ "getCustomName", "getFullName" }) do
		local okMethod, method = pcall(function() return animal[methodName] end)
		if okMethod and type(method) == "function" then
			local okName, name = pcall(method, animal)
			if okName and type(name) == "string" then
				name = name:gsub("^%s+", ""):gsub("%s+$", "")
				if name ~= "" then return name end
			end
		end
	end
	return nil
end

local function showAnimalPickup(action, animalName)
	local notices = ChilaSeda_ViewpointHaloNotifications
	if type(notices) ~= "table" or type(notices.showProtected) ~= "function" then
		animalTrace("pickup", "result=fallback reason=halo-notes-unavailable")
		return
	end
	local ok, shown = pcall(notices.showProtected, "+1 " .. animalName,
		{ r = 0.35, g = 1, b = 0.48 },
		"media/ui/survival_guide_spiffo/category_ranching.png", nil, "Animal.Pickup")
	if ok and shown == true then
		animalTrace("pickup", "result=shown source=ISPickupAnimal.complete name=" .. safeDetail(animalName))
	else
		animalTrace("pickup", "result=fallback reason=halo-notes-rejected")
	end
end

local function installAnimalPickupHook()
	if type(ISPickupAnimal) ~= "table" or type(ISPickupAnimal.complete) ~= "function" then
		local ok = pcall(require, "TimedActions/Animals/ISPickupAnimal")
		if not ok or type(ISPickupAnimal) ~= "table"
				or type(ISPickupAnimal.complete) ~= "function" then
			if not animalInstallFallbackLogged then
				animalInstallFallbackLogged = true
				animalTrace("install", "result=retry reason=ISPickupAnimal.complete-unavailable")
			end
			return false
		end
	end
	local actionClass = ISPickupAnimal
	if actionClass.chilaSedaAnimalPickupHaloInstalled == true then return true end
	local original = actionClass.complete
	actionClass.complete = function(self, ...)
		local animal = self and self.animal
		local character = self and self.character
		local name = animalDisplayName(animal)
		local results = { n = 0 }
		local function pack(...)
			results.n = select("#", ...)
			for index = 1, results.n do results[index] = select(index, ...) end
		end
		pack(original(self, ...))
		if self and results[1] == true then
			if self.chilaSedaAnimalPickupHaloSent == true then
				animalTrace("pickup", "result=skip reason=duplicate-complete")
			elseif not isLocalPlayer(character) then
				self.chilaSedaAnimalPickupHaloSent = true
				animalTrace("pickup", "result=skip reason=not-local-player")
			elseif not name then
				self.chilaSedaAnimalPickupHaloSent = true
				animalTrace("pickup", "result=fallback reason=animal-name-unavailable")
			else
				self.chilaSedaAnimalPickupHaloSent = true
				showAnimalPickup(self, name)
			end
		elseif self then
			animalTrace("pickup", "result=skip reason=complete-failed")
		end
		return unpack(results, 1, results.n)
	end
	actionClass.chilaSedaAnimalPickupHaloInstalled = true
	if not animalInstallLogged then
		animalInstallLogged = true
		animalTrace("install", "result=installed method=ISPickupAnimal.complete")
	end
	return true
end

local function currentFoodEatenLevel(player)
	if not player then return nil end
	local okGetter, getter = pcall(function() return player.getMoodles end)
	if not okGetter or type(getter) ~= "function" then return nil end
	local okMoodles, moodles = pcall(getter, player)
	if not okMoodles or not moodles then return nil end
	local okLevelGetter, levelGetter = pcall(function() return moodles.getMoodleLevel end)
	local moodleTypes = MoodleType
	local foodType = moodleTypes and moodleTypes.FOOD_EATEN
	if not okLevelGetter or type(levelGetter) ~= "function" or foodType == nil then return nil end
	local okLevel, level = pcall(levelGetter, moodles, foodType)
	if not okLevel or type(level) ~= "number" then return nil end
	return level
end

local function showFoodFull()
	local notices = ChilaSeda_ViewpointHaloNotifications
	if type(notices) ~= "table" or type(notices.showProtected) ~= "function" then
		foodTrace("fullness", "result=fallback reason=halo-notes-unavailable")
		return
	end
	local label = "A reventar"
	if type(getText) == "function" then
		local ok, translated = pcall(getText, "Moodles_FoodEaten_lvl4")
		if ok and type(translated) == "string" and translated ~= ""
				and translated ~= "Moodles_FoodEaten_lvl4" then
			label = translated
		end
	end
	local ok, shown = pcall(notices.showProtected, label,
		{ r = 0.35, g = 1, b = 0.48 },
		"media/ui/survival_guide_spiffo/category_food_and_water.png", nil, "Nutrition.FoodEatenFull")
	if ok and shown == true then
		foodTrace("fullness", "result=shown level=4 label=" .. safeDetail(label))
	else
		foodTrace("fullness", "result=fallback reason=halo-notes-rejected level=4")
	end
end

local function showFoodBlocked(action, level)
	local notices = ChilaSeda_ViewpointHaloNotifications
	if type(notices) ~= "table" or type(notices.showProtected) ~= "function" then
		foodTrace("eat-blocked", "result=fallback reason=halo-notes-unavailable level=" .. tostring(level))
		return
	end
	local message = "Estas demasiado lleno para comer."
	if type(getText) == "function" then
		local ok, translated = pcall(getText, "Tooltip_CantEatMore")
		if ok and type(translated) == "string" and translated ~= ""
				and translated ~= "Tooltip_CantEatMore" then
			message = translated
		end
	end
	local ok, shown = pcall(notices.showProtected, message,
		{ r = 0.35, g = 1, b = 0.48 },
		"media/ui/survival_guide_spiffo/category_food_and_water.png", nil,
		"Nutrition.CannotEatMore")
	if ok and shown == true then
		foodTrace("eat-blocked", "result=shown level=" .. tostring(level) .. " source=ISEatFoodAction.isValidStart")
	else
		foodTrace("eat-blocked", "result=fallback reason=halo-notes-rejected level=" .. tostring(level))
	end
end

local function showDrinkBlocked(level)
	local notices = ChilaSeda_ViewpointHaloNotifications
	if type(notices) ~= "table" or type(notices.showProtected) ~= "function" then
		foodTrace("drink-blocked", "result=fallback reason=halo-notes-unavailable level=" .. tostring(level))
		return
	end
	local message = "Estas demasiado lleno para beber."
	if type(getText) == "function" then
		local ok, translated = pcall(getText, "UI_ChilaSeda_ViewpointHalo_TooFullToDrink")
		if ok and type(translated) == "string" and translated ~= ""
				and translated ~= "UI_ChilaSeda_ViewpointHalo_TooFullToDrink" then
			message = translated
		end
	end
	local ok, shown = pcall(notices.showProtected, message,
		{ r = 0.35, g = 1, b = 0.48 },
		"media/ui/survival_guide_spiffo/category_food_and_water.png", nil,
		"Nutrition.CannotDrinkWhenFull")
	if ok and shown == true then
		foodTrace("drink-blocked", "result=shown level=" .. tostring(level)
			.. " source=ISDrinkFluidAction.isValidStart")
	else
		foodTrace("drink-blocked", "result=fallback reason=halo-notes-rejected level=" .. tostring(level))
	end
end

local function drinkContainerHasFluid(action)
	if not action then return nil end
	local okContainer, container = pcall(function() return action.fluidContainer end)
	if not okContainer or not container then return nil end
	local okMethod, isEmpty = pcall(function() return container.isEmpty end)
	if not okMethod or type(isEmpty) ~= "function" then return nil end
	local okEmpty, empty = pcall(isEmpty, container)
	if not okEmpty or type(empty) ~= "boolean" then return nil end
	return not empty
end

local function installFoodBlockedHook()
	if type(ISEatFoodAction) ~= "table" or type(ISEatFoodAction.isValidStart) ~= "function" then
		local ok = pcall(require, "TimedActions/ISEatFoodAction")
		if not ok or type(ISEatFoodAction) ~= "table"
				or type(ISEatFoodAction.isValidStart) ~= "function" then
			if not foodActionFallbackLogged then
				foodActionFallbackLogged = true
				foodTrace("eat-blocked-install", "result=retry reason=ISEatFoodAction.isValidStart-unavailable")
			end
			return false
		end
	end
	local actionClass = ISEatFoodAction
	if actionClass.chilaSedaFoodBlockedHaloInstalled == true then return true end
	local original = actionClass.isValidStart
	actionClass.isValidStart = function(self, ...)
		local canStart = original(self, ...)
		if canStart == false and self and not blockedFoodActions[self] then
			local character = self.character
			if isLocalPlayer(character) then
				local level = currentFoodEatenLevel(character)
				if type(level) == "number" and level >= 3 then
					blockedFoodActions[self] = true
					showFoodBlocked(self, level)
				elseif level == nil and not foodFallbackLogged then
					foodFallbackLogged = true
					foodTrace("eat-blocked", "result=fallback reason=FOOD_EATEN-level-unavailable")
				end
			else
				blockedFoodActions[self] = true
				foodTrace("eat-blocked", "result=skip reason=not-local-player")
			end
		end
		return canStart
	end
	actionClass.chilaSedaFoodBlockedHaloInstalled = true
	if not foodActionInstallLogged then
		foodActionInstallLogged = true
		foodTrace("eat-blocked-install", "result=installed method=ISEatFoodAction.isValidStart")
	end
	return true
end

local function installDrinkBlockedHook()
	if type(ISDrinkFluidAction) ~= "table" or type(ISDrinkFluidAction.isValidStart) ~= "function" then
		local ok = pcall(require, "TimedActions/ISDrinkFluidAction")
		if not ok or type(ISDrinkFluidAction) ~= "table"
				or type(ISDrinkFluidAction.isValidStart) ~= "function" then
			if not drinkActionFallbackLogged then
				drinkActionFallbackLogged = true
				foodTrace("drink-blocked-install", "result=retry reason=ISDrinkFluidAction.isValidStart-unavailable")
			end
			return false
		end
	end
	local actionClass = ISDrinkFluidAction
	if actionClass.chilaSedaDrinkBlockedHaloInstalled == true then return true end
	local original = actionClass.isValidStart
	actionClass.isValidStart = function(self, ...)
		local canStart = original(self, ...)
		if canStart == false and self and not blockedFoodActions[self] then
			local character = self.character
			if isLocalPlayer(character) then
				local level = currentFoodEatenLevel(character)
				local hasFluid = drinkContainerHasFluid(self)
				if type(level) == "number" and level >= 3 and hasFluid == true then
					blockedFoodActions[self] = true
					showDrinkBlocked(level)
				elseif hasFluid == false then
					foodTrace("drink-blocked", "result=skip reason=empty-container")
				elseif hasFluid == nil and not drinkActionFallbackLogged then
					drinkActionFallbackLogged = true
					foodTrace("drink-blocked", "result=fallback reason=fluid-container-state-unavailable")
				elseif level == nil and not drinkActionFallbackLogged then
					drinkActionFallbackLogged = true
					foodTrace("drink-blocked", "result=fallback reason=FOOD_EATEN-level-unavailable")
				end
			else
				blockedFoodActions[self] = true
				foodTrace("drink-blocked", "result=skip reason=not-local-player")
			end
		end
		return canStart
	end
	actionClass.chilaSedaDrinkBlockedHaloInstalled = true
	if not drinkActionInstallLogged then
		drinkActionInstallLogged = true
		foodTrace("drink-blocked-install", "result=installed method=ISDrinkFluidAction.isValidStart")
	end
	return true
end

local function onPlayerUpdate(player)
	if not isLocalPlayer(player) then return end
	local level = currentFoodEatenLevel(player)
	if level == nil then
		if not foodFallbackLogged then
			foodFallbackLogged = true
			foodTrace("fullness", "result=fallback reason=FOOD_EATEN-level-unavailable")
		end
		return
	end
	local atLevelFour = level >= 4
	if foodStatePlayer ~= player then
		foodStatePlayer = player
		foodWasAtLevelFour = atLevelFour
		foodTrace("fullness", "result=baseline level=" .. tostring(level))
		return
	end
	if atLevelFour and foodWasAtLevelFour ~= true then
		foodWasAtLevelFour = true
		showFoodFull()
	elseif not atLevelFour and foodWasAtLevelFour == true then
		foodWasAtLevelFour = false
		foodTrace("fullness", "result=left-level-4 level=" .. tostring(level))
	else
		foodWasAtLevelFour = atLevelFour
	end
end

installAnimalPickupHook()
installFoodBlockedHook()
installDrinkBlockedHook()
if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
	Events.OnGameStart.Add(installAnimalPickupHook)
end
if Events and Events.OnTick and type(Events.OnTick.Add) == "function"
		and (type(ISPickupAnimal) ~= "table" or ISPickupAnimal.chilaSedaAnimalPickupHaloInstalled ~= true) then
	local function retryAnimalPickupHook()
		if installAnimalPickupHook() and type(Events.OnTick.Remove) == "function" then
			Events.OnTick.Remove(retryAnimalPickupHook)
		end
	end
	Events.OnTick.Add(retryAnimalPickupHook)
end
if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
	Events.OnGameStart.Add(installFoodBlockedHook)
	Events.OnGameStart.Add(installDrinkBlockedHook)
end
if Events and Events.OnTick and type(Events.OnTick.Add) == "function"
		and (type(ISEatFoodAction) ~= "table" or ISEatFoodAction.chilaSedaFoodBlockedHaloInstalled ~= true) then
	local function retryFoodBlockedHook()
		if installFoodBlockedHook() and type(Events.OnTick.Remove) == "function" then
			Events.OnTick.Remove(retryFoodBlockedHook)
		end
	end
	Events.OnTick.Add(retryFoodBlockedHook)
end
if Events and Events.OnTick and type(Events.OnTick.Add) == "function"
		and (type(ISDrinkFluidAction) ~= "table" or ISDrinkFluidAction.chilaSedaDrinkBlockedHaloInstalled ~= true) then
	local function retryDrinkBlockedHook()
		if installDrinkBlockedHook() and type(Events.OnTick.Remove) == "function" then
			Events.OnTick.Remove(retryDrinkBlockedHook)
		end
	end
	Events.OnTick.Add(retryDrinkBlockedHook)
end
if Events and Events.OnPlayerUpdate and type(Events.OnPlayerUpdate.Add) == "function" then
	Events.OnPlayerUpdate.Add(onPlayerUpdate)
else
	foodTrace("install", "result=fallback reason=OnPlayerUpdate-unavailable")
end
