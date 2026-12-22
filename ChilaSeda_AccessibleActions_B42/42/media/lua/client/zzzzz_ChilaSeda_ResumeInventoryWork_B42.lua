require "ActionManager"
require "Entity/TimedActions/ISHandcraftAction"
require "TimedActions/ISDryMyself"
require "ISUI/ISInventoryPaneContextMenu"
require "TimedActions/ISInventoryTransferAction"
require "Entity/ISEntityUI"

local TAG = "[ChilaSeda_InventoryWorkResume] "
local jobsByPlayer = {}
local originalHandcraftNew = ISHandcraftAction.new
local originalDryMyselfNew = ISDryMyself.new
local originalDryMyselfPerform = ISDryMyself.perform
local originalDryMyselfStop = ISDryMyself.stop
local originalDryMyselfMenu = ISInventoryPaneContextMenu.dryMyself
local originalQueueAdd = ISTimedActionQueue.add
local originalQueueReset = ISTimedActionQueue.resetQueue
local dryingOriginsByItem = setmetatable({}, { __mode = "k" })
local DRYING_TRACE_ENABLED = true
local MAX_DRYING_TRACE_LINES = 24
local dryingTraceLines = 0
local SHARPEN_TRACE_ENABLED = true
local MAX_SHARPEN_TRACE_LINES = 16
local sharpenTraceLines = 0
local RIP_TRACE_ENABLED = true
local MAX_RIP_TRACE_LINES = 24
local ripTraceLines = 0
local WALKABLE_SHARPEN_RECIPES = {
    SharpenBlade = true,
    SharpenBladePoorlyWithFile = true,
}
local unpackValues = table.unpack or unpack

local function packValues(...)
    return { n = select("#", ...), ... }
end

local function dryingTrace(message)
    if not DRYING_TRACE_ENABLED or dryingTraceLines >= MAX_DRYING_TRACE_LINES then return end
    dryingTraceLines = dryingTraceLines + 1
    print(TAG .. "drying " .. message)
end

local function sharpenTrace(message)
    if not SHARPEN_TRACE_ENABLED or sharpenTraceLines >= MAX_SHARPEN_TRACE_LINES then return end
    sharpenTraceLines = sharpenTraceLines + 1
    print(TAG .. "sharpen-walk " .. message)
end

local function ripTrace(message)
    if not RIP_TRACE_ENABLED or ripTraceLines >= MAX_RIP_TRACE_LINES then return end
    ripTraceLines = ripTraceLines + 1
    print(TAG .. "rip-clothing " .. message)
end

local function allowSharpenWhileWalking(action)
    local recipe = action and action.craftRecipe
    if not recipe or type(recipe.getName) ~= "function" then return end
    local ok, name = pcall(recipe.getName, recipe)
    if not ok or not WALKABLE_SHARPEN_RECIPES[name] then return end
    local character = action.character
    if not character or type(character.hasAwkwardHands) ~= "function" then
        sharpenTrace("recipe=" .. tostring(name) .. " result=vanilla-fallback reason=awkward-hands-api-unavailable")
        return
    end
    do
        local handsOk, awkward = pcall(character.hasAwkwardHands, character)
        if not handsOk or awkward ~= false then
            sharpenTrace("recipe=" .. tostring(name) .. " result=vanilla-fallback reason=awkward-hands-or-check-failed")
            return
        end
    end
    action.stopOnWalk = false
    sharpenTrace("recipe=" .. tostring(name) .. " result=walking-allowed stopOnRun=" .. tostring(action.stopOnRun))
end

if type(originalDryMyselfMenu) == "function"
        and not ISInventoryPaneContextMenu.chilaSedaDryingOriginInstalled then
    ISInventoryPaneContextMenu.dryMyself = function(item, player, ...)
        local playerObj = getSpecificPlayer(player)
        local sourceContainer = item and item:getContainer()
        local inventory = playerObj and playerObj:getInventory()
        if item and sourceContainer and inventory and sourceContainer ~= inventory then
            dryingOriginsByItem[item] = sourceContainer
            dryingTrace("event=menu source=captured item=" .. tostring(item:getFullType()))
        else
            dryingTrace("event=menu source=none reason=main-inventory-or-unavailable")
        end
        return originalDryMyselfMenu(item, player, ...)
    end
    ISInventoryPaneContextMenu.chilaSedaDryingOriginInstalled = true
else
    dryingTrace("event=menu result=fallback reason=vanilla-callback-unavailable")
end

ISDryMyself.new = function(self, character, item, ...)
    local action = originalDryMyselfNew(self, character, item, ...)
    if action then
        action.chilaSedaResumeDrying = true
        action.chilaSedaResumeBaseMaxTime = action.maxTime
        action.chilaSedaDryingOrigin = dryingOriginsByItem[item]
        dryingOriginsByItem[item] = nil
        if action.chilaSedaDryingOrigin then
            dryingTrace("event=action-created origin=stored item=" .. tostring(item:getFullType()))
        end
    end
    return action
end

local function returnDryingItemToOrigin(action)
    local item = action and action.item
    local character = action and action.character
    local sourceContainer = action and action.chilaSedaDryingOrigin
    if not sourceContainer then
        dryingTrace("event=return result=skipped reason=no-original-container")
        return
    end
    if not item or not character or type(item.getContainer) ~= "function" then
        dryingTrace("event=return result=fallback reason=item-or-character-unavailable")
        return
    end

    if type(item.getCurrentUsesFloat) == "function" then
        local okUses, uses = pcall(item.getCurrentUsesFloat, item)
        if not okUses or type(uses) ~= "number" or uses <= 0 then
            dryingTrace("event=return result=skipped reason=item-depleted-or-uses-unavailable")
            return
        end
    end

    local inventory = character:getInventory()
    local ok, currentContainer = pcall(item.getContainer, item)
    if not ok or currentContainer ~= inventory then
        dryingTrace("event=return result=fallback reason=item-not-in-player-inventory")
        return
    end

    local transferClass = ISInventoryTransferAction
    if type(transferClass) ~= "table" or type(transferClass.new) ~= "function" then
        dryingTrace("event=return result=fallback reason=transfer-api-unavailable")
        return
    end
    local okTransfer, transfer = pcall(transferClass.new, transferClass,
        character, item, inventory, sourceContainer, nil)
    if not okTransfer or not transfer or type(transfer.isValid) ~= "function"
            or type(transfer.transferItem) ~= "function" then
        dryingTrace("event=return result=fallback reason=transfer-action-unavailable")
        return
    end

    local okValid, valid = pcall(transfer.isValid, transfer)
    if not okValid or valid ~= true then
        dryingTrace("event=return result=fallback reason=transfer-invalid")
        return
    end
    local okReturn = pcall(transfer.transferItem, transfer, item)
    local okCheck, finalContainer = pcall(item.getContainer, item)
    if okReturn and okCheck and finalContainer == sourceContainer then
        dryingTrace("event=return result=returned item=" .. tostring(item:getFullType()))
        action.chilaSedaDryingOrigin = nil
        return
    end
    dryingTrace("event=return result=fallback reason=source-container-not-restored")
end

ISDryMyself.perform = function(action, ...)
    local results = packValues(originalDryMyselfPerform(action, ...))
    returnDryingItemToOrigin(action)
    return unpackValues(results, 1, results.n)
end

local function isDryingComplete(action)
    local character = action and action.character
    if not character or type(character.getStats) ~= "function"
            or not CharacterStat or CharacterStat.WETNESS == nil then
        dryingTrace("event=stop result=skipped reason=wetness-api-unavailable")
        return false
    end

    local okStats, stats = pcall(character.getStats, character)
    if not okStats or not stats or type(stats.get) ~= "function" then
        dryingTrace("event=stop result=skipped reason=wetness-stats-unavailable")
        return false
    end

    local okWetness, wetness = pcall(stats.get, stats, CharacterStat.WETNESS)
    if not okWetness or type(wetness) ~= "number" then
        dryingTrace("event=stop result=skipped reason=wetness-read-failed")
        return false
    end
    if wetness > 0 then
        dryingTrace("event=stop result=skipped reason=still-wet")
        return false
    end
    return true
end

ISDryMyself.stop = function(action, ...)
    local results = packValues(originalDryMyselfStop(action, ...))
    if isDryingComplete(action) then
        dryingTrace("event=stop result=return-attempt reason=fully-dry")
        returnDryingItemToOrigin(action)
    end
    return unpackValues(results, 1, results.n)
end

local function recipeLooksLikeInventoryWork(recipe)
    if not recipe then return false end
    local labels = {}
    if type(recipe.getName) == "function" then
        local ok, value = pcall(recipe.getName, recipe)
        if ok and value then labels[#labels + 1] = tostring(value) end
    end
    if type(recipe.getTranslationName) == "function" then
        local ok, value = pcall(recipe.getTranslationName, recipe)
        if ok and value then labels[#labels + 1] = tostring(value) end
    end
    for _, label in ipairs(labels) do
        label = string.lower(label):gsub("[%s_%-]", "")
        if string.find(label, "ripclothing", 1, true)
                or string.find(label, "ripdenimclothing", 1, true)
                or string.find(label, "tearclothing", 1, true)
                or string.find(label, "dismantle", 1, true) then
            return true
        end
    end
    return false
end

local function isRipClothingRecipe(recipe)
    if not recipe or type(recipe.getName) ~= "function" then return false end
    local ok, name = pcall(recipe.getName, recipe)
    if not ok or not name then return false end
    name = string.lower(tostring(name)):gsub("^base%.", "")
    return name == "ripclothing" or name == "ripdenimclothing"
end

-- Vanilla OnNewCraft transfers every non-floor input from an open container
-- into the main inventory before starting HandcraftAction. Keep clothing input
-- in its current container and let the recipe consume it there. The shared
-- crafting-output handler routes its output after vanilla creates it.
local originalOnNewCraft = ISInventoryPaneContextMenu.OnNewCraft
if type(originalOnNewCraft) == "function" then
    ISInventoryPaneContextMenu.OnNewCraft = function(selectedItem, recipe, player,
            all, eatPercentage, ...)
        if not isRipClothingRecipe(recipe) then
            return originalOnNewCraft(selectedItem, recipe, player, all,
                eatPercentage, ...)
        end

        local playerObj = getSpecificPlayer(player)
        local source = selectedItem and selectedItem.getContainer
                and selectedItem:getContainer()
        local required = playerObj and type(ISInventoryPaneContextMenu.getContainers) == "function"
                and HandcraftLogic and HandcraftLogic.new and type(ISEntityUI) == "table"
                and type(ISEntityUI.HandcraftStart) == "function"
        if not playerObj or not source or not required then
            ripTrace("event=menu result=skipped reason=handcraft-api-or-source-unavailable")
            return
        end

        local containers = ISInventoryPaneContextMenu.getContainers(playerObj)
        if not containers then
            ripTrace("event=menu result=skipped reason=containers-unavailable")
            return
        end
        local logic = HandcraftLogic.new(playerObj, nil, nil)
        logic:setIsoObject(logic:findCraftSurface(playerObj, 2))
        logic:setContainers(containers)
        logic:setRecipeFromContextClick(recipe, selectedItem)
        if not logic:canPerformCurrentRecipe() then
            ripTrace("event=menu result=skipped reason=recipe-not-performable item="
                .. tostring(selectedItem:getFullType()))
            return
        end

        local action = ISEntityUI.HandcraftStart(playerObj, logic, false, true,
            eatPercentage)
        if not action then
            ripTrace("event=menu result=skipped reason=handcraft-action-not-created")
            return
        end
        action.chilaSedaRipClothing = true
        action.chilaSedaRipInput = selectedItem
        action.chilaSedaRipInputOrigin = source
        if not all then
            action:setOnComplete(ISInventoryPaneContextMenu.OnNewCraftComplete, logic)
        end
        logic:startCraftAction(action)
        ripTrace("event=queued item=" .. tostring(selectedItem:getFullType())
            .. " source=" .. tostring(source) .. " input-left-at-origin=true")
    end
end

ISHandcraftAction.new = function(self, character, recipe, containers, isoObject,
        craftBench, ...)
    local action = originalHandcraftNew(self, character, recipe, containers,
        isoObject, craftBench, ...)
    -- Inventory dismantling and clothing recipes only. World-object furniture
    -- dismantling has an isoObject/craftBench and remains vanilla.
    if action and not isoObject and not craftBench
            and recipeLooksLikeInventoryWork(recipe) then
        action.chilaSedaInventoryWork = true
    end
    return action
end

local function makeJob(player)
    local job = { player = player, pendingActions = nil, pendingResume = false }
    jobsByPlayer[player] = job
    return job
end

local function jobForQueuedWork(player, action, context)
    if not player then return nil end
    local job
    if context then
        job = context.chilaSedaResumeJob or makeJob(player)
        context.chilaSedaResumeJob = job
        job.batchContext = context
    elseif action and (action.chilaSedaInventoryWork
            or action.chilaSedaResumeDrying) then
        job = jobsByPlayer[player] or makeJob(player)
    end
    if not job then return nil end
    if context then action.chilaSedaInventoryWork = true end
    action.chilaSedaInventoryWorkJob = job
    if action.chilaSedaResumeDrying then
        action.chilaSedaResumeDryingJob = job
    end
    action.stopOnWalk = false
    action.stopOnRun = false
    action.stopOnAim = false
    return job
end

local function isPlayerMoving(player)
    for _, methodName in ipairs({ "isWalking", "isRunning" }) do
        local method = player and player[methodName]
        if type(method) == "function" then
            local ok, moving = pcall(method, player)
            if ok and moving == true then return true end
        end
    end
    return false
end

local function dryingActionIsValid(action)
    if not action or type(action.isValid) ~= "function" then return false end
    local item = action.item
    if item and type(item.getCurrentUsesFloat) == "function" then
        local usesOk, uses = pcall(item.getCurrentUsesFloat, item)
        if not usesOk or type(uses) ~= "number" or uses <= 0 then return false end
    end
    local ok, valid = pcall(action.isValid, action)
    return ok and valid == true
end

ISTimedActionQueue.add = function(action, ...)
    if action and action.character then
        allowSharpenWhileWalking(action)
        local shared = ChilaSedaAccessibleActions
        local context = shared and shared.dismantleQueueContext
        jobForQueuedWork(action.character, action, context)
    end
    return originalQueueAdd(action, ...)
end

ISTimedActionQueue.resetQueue = function(queue, ...)
    local player = queue and queue.character
    local job = player and jobsByPlayer[player]
    local snapshot = {}
    if job and queue.queue then
        for _, action in ipairs(queue.queue) do
            if action.chilaSedaInventoryWorkJob == job
                    or action.chilaSedaResumeDryingJob == job then
                if action.chilaSedaResumeDryingJob == job then
                    if not dryingActionIsValid(action) then
                        print(TAG .. "drying action is no longer valid; not resuming it")
                    else
                        -- Queued actions have no engine action until begin() runs.
                        if action.action and type(action.getJobDelta) == "function" then
                            local ok, delta = pcall(action.getJobDelta, action)
                            if ok and type(delta) == "number" then
                                action.chilaSedaResumeDelta = math.max(0, math.min(1, delta))
                            end
                        end
                        snapshot[#snapshot + 1] = action
                    end
                else
                    snapshot[#snapshot + 1] = action
                end
            end
        end
    end

    local results = { pcall(originalQueueReset, queue, ...) }
    if not results[1] then error(results[2]) end
    if job and #snapshot > 0 then
        job.pendingActions = snapshot
        job.pendingResume = true
        print(TAG .. "queued inventory work or drying paused; pending actions will resume after the interruption")
    end
    return unpack(results, 2)
end

local function resumeAfterInterruption()
    for player, job in pairs(jobsByPlayer) do
        if job.pendingResume then
            if not player or player:isDead() then
                jobsByPlayer[player] = nil
            elseif not (player.isAttacking and player:isAttacking()) then
                local queue = ISTimedActionQueue.getTimedActionQueue(player)
                if queue and queue.queue and #queue.queue == 0 then
                    local actions = job.pendingActions or {}
                    local dryingIsMoving = false
                    if isPlayerMoving(player) then
                        for _, action in ipairs(actions) do
                            if action.chilaSedaResumeDryingJob == job then
                                dryingIsMoving = true
                                break
                            end
                        end
                    end
                    if not dryingIsMoving then
                        job.pendingActions = nil
                        job.pendingResume = false
                        local resumedCount = 0
                        for _, action in ipairs(actions) do
                            if action.chilaSedaResumeDryingJob ~= job
                                    or dryingActionIsValid(action) then
                                if action.chilaSedaResumeDryingJob == job
                                        and type(action.chilaSedaResumeBaseMaxTime) == "number" then
                                    action.maxTime = action.chilaSedaResumeBaseMaxTime
                                end
                                originalQueueAdd(action)
                                local delta = action.chilaSedaResumeDelta
                                if action.chilaSedaResumeDryingJob == job
                                        and type(delta) == "number"
                                        and type(action.setJobDelta) == "function" then
                                    pcall(action.setJobDelta, action, delta)
                                    action.chilaSedaResumeDelta = nil
                                end
                                resumedCount = resumedCount + 1
                            else
                                print(TAG .. "drying action became invalid before resume; not re-queued")
                            end
                        end
                        print(TAG .. "resumed " .. tostring(resumedCount) .. " pending actions")
                    end
                end
            end
        else
            local queue = player and ISTimedActionQueue.getTimedActionQueue(player)
            if not queue or not queue.queue or #queue.queue == 0 then
                jobsByPlayer[player] = nil
            end
        end
    end
end

local function cancelOnEscape(key)
    if key ~= Keyboard.KEY_ESCAPE then return end
    local player = getSpecificPlayer(0)
    if player then
        local job = jobsByPlayer[player]
        if job then job.cancelled = true end
        jobsByPlayer[player] = nil
    end
end

Events.OnTick.Add(resumeAfterInterruption)
Events.OnKeyStartPressed.Add(cancelOnEscape)
print(TAG .. "installed for inventory dismantling, rip clothing, and drying")
