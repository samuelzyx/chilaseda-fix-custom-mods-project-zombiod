local TAG = "[ChilaSeda_ViewpointGardenFencePriority] "
local TRACE_ENABLED = true
local MAX_TRACE_LINES, traceLines = 24, 0
local traced = {}

local function trace(message, key)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
	if key and traced[key] then return end
	if key then traced[key] = true end
	traceLines = traceLines + 1
	if type(print) == "function" then pcall(print, TAG .. message) end
end

local function fallback(reason)
	trace("result=fallback reason=" .. tostring(reason), "fallback:" .. tostring(reason))
end

local function cursorHoppableOn(square)
	if not luajava or type(luajava.bindClass) ~= "function" then
		return nil, "luajava-bindClass-unavailable"
	end
	local okClass, mouseTargets = pcall(luajava.bindClass, "viewpoint.interact.MouseTargets")
	if not okClass or not mouseTargets then return nil, "MouseTargets-bind-failed" end
	local function pick(kindName)
		local okKind, kind = pcall(function() return mouseTargets[kindName] end)
		if not okKind or type(kind) ~= "number" then return nil, kindName .. "-constant-unavailable" end
		local okPick, object = pcall(function() return mouseTargets.picked(kind) end)
		if not okPick then return nil, string.lower(kindName) .. "-pick-failed" end
		return object, nil
	end
	local object, reason = pick("HOPPABLE")
	local targetKind = "HOPPABLE"
	if not object then
		object, reason = pick("THUMPABLE")
		targetKind = "THUMPABLE"
	end
	if not object then return nil, reason or "no-hoppable-target" end
	local okHoppable, hoppable = pcall(function() return object:isHoppable() end)
	if not okHoppable or hoppable ~= true then return nil, "picked-object-not-hoppable" end
	-- Viewpoint picks the object under the screen reticle independently from the
	-- floor square used to build the gardening menu. A fence can occupy an
	-- adjacent square, so square equality would discard the actual reticle target.
	return object, nil, targetKind
end

local function collectVanillaFenceActions(player, object)
	if not (ViewpointInteract and type(ViewpointInteract.build) == "function"
		and type(ViewpointInteract.state) == "function" and type(ViewpointInteract.collect) == "function") then
		return nil, "ViewpointInteract-api-unavailable"
	end
	local okSquare, square = pcall(function() return object:getSquare() end)
	if not okSquare or not square then return nil, "fence-square-unavailable" end
	local worldobjects = { object }
	local okBuild, ok, context = pcall(ViewpointInteract.build, player:getPlayerNum(), worldobjects, square)
	if not okBuild then return nil, "fence-context-build-threw" end
	if not ok or type(context) ~= "table" then return nil, "fence-context-build-failed" end
	local okState, state = pcall(ViewpointInteract.state, object, worldobjects, player)
	if not okState or type(state) ~= "table" then return nil, "fence-context-state-failed" end
	local actions = {}
	local okCollect = pcall(ViewpointInteract.collect, context, 0, nil, actions, state)
	if not okCollect then return nil, "fence-context-collect-failed" end
	for _, action in ipairs(actions) do
		if ViewpointInteract.label then action.name = ViewpointInteract.label(action, state.title) end
		action.first = true
		action.chilaSedaFencePrimary = true
	end
	if #actions == 0 then return nil, "fence-has-no-native-actions" end
	return actions, nil, state.title, state.seen or #actions
end

local function nativeFenceClimbAction(player, fence)
	local callback = ISWorldObjectContextMenu and ISWorldObjectContextMenu.onClimbOverFence
	if type(callback) ~= "function" or type(getText) ~= "function" then
		return nil, "vanilla-fence-climb-callback-unavailable"
	end
	local okPlayerNum, playerNum = pcall(function() return player:getPlayerNum() end)
	if not okPlayerNum or type(playerNum) ~= "number" then return nil, "player-number-unavailable" end
	local okLabel, label = pcall(getText, "ContextMenu_Climb_over")
	if not okLabel or type(label) ~= "string" or label == "" then return nil, "vanilla-fence-climb-label-unavailable" end
	local worldobjects = { fence }
	return {
		name = label,
		fn = callback,
		args = { worldobjects, fence, nil, playerNum, n = 4 },
		n = 4,
		enabled = true,
		first = true,
		menu = true,
		chilaSedaFencePrimary = true,
	}, nil
end

local function harvestGroundWithNativeClimbFirst(originalHarvest, player, square)
	local originalFinish = ViewpointInteract.finish
	local promoted = nil
	ViewpointInteract.finish = function(list, title, seen, thing)
		local climb = ISWorldObjectContextMenu
			and ISWorldObjectContextMenu.onClimbOverFence or nil
		local climbIndex = nil
		for index, action in ipairs(list or {}) do
			if climb and action.fn == climb then
				action.first = true
				action.chilaSedaFencePrimary = true
				promoted = action
				climbIndex = index
				break
			end
		end
		if promoted then
			-- Viewpoint's stable sorter keeps the incoming order for actions with
			-- equal `first` priority. Move the climb action ahead of other native
			-- first actions (for example digging) before handing the list back.
			if climbIndex and climbIndex > 1 then
				table.remove(list, climbIndex)
				table.insert(list, 1, promoted)
			end
			local args = promoted.args
			local fence = type(args) == "table" and args[2] or nil
			ViewpointInteract.target = { square = square, object = fence }
			trace("menu result=prioritized target=native-fence-action climb=first fallback=ground-list",
				"ground-native-climb:" .. tostring(fence))
		end
		return originalFinish(list, title, seen, thing)
	end
	local ok, result = pcall(originalHarvest, player, square)
	ViewpointInteract.finish = originalFinish
	if not ok then error(result) end
	return result
end

local function promoteNativeClimb(list)
	local climb = ISWorldObjectContextMenu
		and ISWorldObjectContextMenu.onClimbOverFence or nil
	if type(climb) ~= "function" or type(list) ~= "table" then return false, nil end
	local climbLabel = nil
	if type(getText) == "function" then
		local okLabel, label = pcall(getText, "ContextMenu_Climb_over")
		if okLabel and type(label) == "string" and label ~= "" then climbLabel = label end
	end
	for index, action in ipairs(list) do
		if action and (action.fn == climb or climbLabel and action.name == climbLabel) then
			action.first = true
			action.chilaSedaFencePrimary = true
			if index > 1 then
				table.remove(list, index)
				table.insert(list, 1, action)
			end
		return true, index
		end
	end
	return false, nil
end

local function installViewpointFinishPriority()
	if not (ViewpointInteract and type(ViewpointInteract.finish) == "function") then
		return false, "ViewpointInteract-finish-unavailable"
	end
	if ViewpointInteract.chilaSedaFencePriorityWrapped then return true, "already-installed" end
	local originalFinish = ViewpointInteract.finish
	ViewpointInteract.finish = function(list, ...)
		local promoted, previousIndex = promoteNativeClimb(list)
		if promoted then
			trace("menu result=prioritized path=ViewpointInteract.finish action=Pasar-por-encima previous-index="
				.. tostring(previousIndex) .. " final-index=1", "global-finish-priority")
		end
		return originalFinish(list, ...)
	end
	ViewpointInteract.chilaSedaFencePriorityWrapped = true
	return true, "installed"
end

local function addVanillaFenceRightClick(playerNum, context, worldobjects, test)
	if test or type(context) ~= "table" or type(context.addOptionOnTop) ~= "function"
		or type(ISWorldObjectContextMenu) ~= "table"
		or type(ISWorldObjectContextMenu.onClimbOverFence) ~= "function"
		or type(getSpecificPlayer) ~= "function" or type(getText) ~= "function" then
		return
	end
	local okPlayer, player = pcall(getSpecificPlayer, playerNum)
	if not okPlayer or not player then return end
	for _, object in ipairs(worldobjects or {}) do
		local okHoppableMethod, hoppableMethod = pcall(function() return object.isHoppable end)
		local okCanClimbMethod, canClimbMethod = pcall(function() return object.canClimbOver end)
		if okHoppableMethod and type(hoppableMethod) == "function"
			and okCanClimbMethod and type(canClimbMethod) == "function" then
			local okHoppable, hoppable = pcall(hoppableMethod, object)
			local okCanClimb, canClimb = pcall(canClimbMethod, object, player)
			if okHoppable and hoppable == true and okCanClimb and canClimb == true then
				for _, option in ipairs(context.options or {}) do
					if option.onSelect == ISWorldObjectContextMenu.onClimbOverFence
						and option.param1 == object then
						return
					end
				end
				local okLabel, label = pcall(getText, "ContextMenu_Climb_over")
				if not okLabel or type(label) ~= "string" or label == "" then return end
				local okAdd = pcall(context.addOptionOnTop, context, label, worldobjects,
					ISWorldObjectContextMenu.onClimbOverFence, object, nil, playerNum)
				if okAdd then
					trace("menu result=added target=hoppable-fence right-click=vanilla-climb callback=vanilla",
						"right-click:" .. tostring(object))
				end
				return
			end
		end
	end
end

local function installVanillaFenceRightClick()
	local event = Events and Events.OnPreFillWorldObjectContextMenu
	if not event or type(event.Add) ~= "function" or type(ISWorldObjectContextMenu) ~= "table" then
		fallback("vanilla-fence-context-event-unavailable")
		if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
			Events.OnGameStart.Add(installVanillaFenceRightClick)
		end
		return false
	end
	if ISWorldObjectContextMenu._ChilaSedaFenceRightClickInstalled then return true end
	event.Add(addVanillaFenceRightClick)
	ISWorldObjectContextMenu._ChilaSedaFenceRightClickInstalled = true
	trace("hook result=installed target=OnPreFillWorldObjectContextMenu fence=vanilla-climb",
		"right-click-hook")
	return true
end

local function install()
	installVanillaFenceRightClick()
	local finishInstalled, finishReason = installViewpointFinishPriority()
	if not finishInstalled then fallback("ViewpointInteract-finish:" .. tostring(finishReason)) end
	if not (ViewpointGround and type(ViewpointGround.harvest) == "function"
		and ViewpointInteract and type(ViewpointInteract.finish) == "function") then
		fallback("Viewpoint-ground-api-unavailable")
		if Events and Events.OnGameStart and type(Events.OnGameStart.Add) == "function" then
			Events.OnGameStart.Add(install)
		end
		return false
	end
	if ViewpointGround.chilaSedaFencePriorityWrapped then return true end

	local originalHarvest = ViewpointGround.harvest
	ViewpointGround.harvest = function(player, square)
		local fence, reason, targetKind = cursorHoppableOn(square)
		if not fence then
			fallback(reason)
			return harvestGroundWithNativeClimbFirst(originalHarvest, player, square)
		end

		local climbAction, climbReason = nativeFenceClimbAction(player, fence)
		if not climbAction then
			fallback("hoppable-fence-menu-suppressed:" .. tostring(climbReason))
			return nil
		end
		local fenceActions, collectReason, fenceTitle, fenceSeen = collectVanillaFenceActions(player, fence)
		if not fenceActions then
			fallback("fence-actions-unavailable:" .. tostring(collectReason))
			fenceActions = {}
		end

		local originalFinish = ViewpointInteract.finish
		local merged = false
		ViewpointInteract.finish = function(list, title, seen, thing)
			if not merged then
				merged = true
				local previous = {}
				for _, action in ipairs(list) do previous[#previous + 1] = action end
				for index = #list, 1, -1 do list[index] = nil end
				list[#list + 1] = climbAction
				local climbCallback = climbAction.fn
				for _, action in ipairs(fenceActions) do
					local isDuplicateClimb = action.fn == climbCallback
					if not isDuplicateClimb then list[#list + 1] = action end
				end
				for _, action in ipairs(previous) do list[#list + 1] = action end
				seen = (fenceSeen or 0) + #previous
				title = fenceTitle or title
				if ViewpointInteractIcons and type(ViewpointInteractIcons.thing) == "function" then
					local okIcon, icon = pcall(ViewpointInteractIcons.thing, fence)
					if okIcon and icon then thing = icon end
				end
				ViewpointInteract.target = { square = square, object = fence }
				trace("menu result=prioritized target=hoppable-fence picked=" .. tostring(targetKind)
					.. " climb=first fence-options=" .. tostring(#fenceActions)
					.. " remaining-options=" .. tostring(#previous), "isolated:" .. tostring(fence))
			end
			return originalFinish(list, title, seen, thing)
		end

		local okHarvest, result = pcall(originalHarvest, player, square)
		ViewpointInteract.finish = originalFinish
		if not okHarvest then error(result) end
		if not merged then fallback("ground-menu-finish-not-reached") end
		return result
	end

	ViewpointGround.chilaSedaFencePriorityWrapped = true
	trace("hook result=installed target=ViewpointGround.harvest")
	return true
end

installVanillaFenceRightClick()
install()
