require "TimedActions/ISEquipWeaponAction"
require "TimedActions/ISEquipHeavyItem"

local MOD_ID = "ChilaSeda_Fix_SecondaryBackpackDrop_B42"
local TAG = "[ChilaSeda_SecondaryBackpackDropFix] "
local MAX_TRACE_LINES = 24
local traceLines = 0
if ChilaSedaSecondaryBackpackDropTraceEnabled == nil then
    ChilaSedaSecondaryBackpackDropTraceEnabled = true
end

local function trace(message)
    if not ChilaSedaSecondaryBackpackDropTraceEnabled or traceLines >= MAX_TRACE_LINES then return end
    traceLines = traceLines + 1
    if type(print) == "function" then pcall(print, TAG .. message .. " trace=" .. traceLines .. "/" .. MAX_TRACE_LINES) end
end

local function isViewpointNativeActive()
    return type(ViewpointInvActions) == "table"
end

local function isFlashlight(item)
    if not item then return false end
    local ok, tags = pcall(function() return item:getTags() end)
    if not ok or not tags then return false end
    for _, tag in ipairs({ "base:flashlight", "bf:flashlight" }) do
        local containsOk, contains = pcall(function() return tags:contains(tag) end)
        if containsOk and contains then return true end
    end
    return false
end

local function heldContainerIsInInventory(character, item)
    if not character or not item or not instanceof(item, "InventoryContainer") then return false end
    local ok, inventory = pcall(function() return character:getInventory() end)
    if not ok or not inventory then return false end
    local containerOk, container = pcall(function() return item:getContainer() end)
    if not containerOk or container ~= inventory then return false end
    local containsOk, contains = pcall(function() return inventory:contains(item) end)
    return containsOk and contains == true
end

local function itemName(item)
    local ok, fullType = pcall(function() return item:getFullType() end)
    return ok and tostring(fullType) or "unknown"
end

-- Viewpoint uses these same vanilla equip actions, but vanilla only drops the
-- HEAVY_ITEM tag family. A hand-held container can otherwise leave the hands
-- while remaining in the main inventory and still adding its weight.
local function dropSecondaryBackpack(character, reason)
    if not isViewpointNativeActive() then return false end
    if not character then return false end
    local item = character:getSecondaryHandItem()
    if not heldContainerIsInInventory(character, item) then return false end

    local inventory = character:getInventory()
    local square = character:getCurrentSquare()
    if not square or type(square.AddWorldInventoryItem) ~= "function"
        or not ISTransferAction or type(ISTransferAction.GetDropItemOffset) ~= "function"
        or type(sendRemoveItemFromContainer) ~= "function" then
        trace("event=drop-fallback reason=drop-api-unavailable action=" .. reason .. " item=" .. itemName(item))
        return false
    end

    inventory:Remove(item)
    sendRemoveItemFromContainer(inventory, item)
    local dropX, dropY, dropZ = ISTransferAction.GetDropItemOffset(character, square, item)
    square:AddWorldInventoryItem(item, dropX, dropY, dropZ)
    character:setSecondaryHandItem(nil)
    if not isServer() and ISInventoryPage then
        ISInventoryPage.renderDirty = true
    end
    trace("event=secondary-backpack-dropped action=" .. reason .. " item=" .. itemName(item)
        .. " result=world-item")
    return true
end

if type(ISEquipWeaponAction) == "table"
    and type(ISEquipWeaponAction.complete) == "function"
    and not ISEquipWeaponAction.chilaSedaSecondaryBackpackDropInstalled then
    local originalComplete = ISEquipWeaponAction.complete
    ISEquipWeaponAction.chilaSedaSecondaryBackpackDropInstalled = true
    ISEquipWeaponAction.complete = function(self)
        if self and self.twoHands == true and self.item and self.character
            and self.item ~= self.character:getSecondaryHandItem()
            and type(self.isAlreadyEquipped) == "function"
            and not self:isAlreadyEquipped() then
            dropSecondaryBackpack(self.character, "two-hand-equip")
        end

        if not self or self.primary ~= false or self.twoHands
            or not isFlashlight(self.item) or type(forceDropHeavyItems) ~= "function" then
            return originalComplete(self)
        end

        local character = self.character
        local secondary = character and character:getSecondaryHandItem()
        if not heldContainerIsInInventory(character, secondary) then
            return originalComplete(self)
        end

        -- Keep the held bag in inventory for this one-handed flashlight case.
        local originalForceDrop = forceDropHeavyItems
        forceDropHeavyItems = function(target)
            if target == character and target:getSecondaryHandItem() == secondary then
                target:setSecondaryHandItem(nil)
            end
            return originalForceDrop(target)
        end

        local ok, result = pcall(originalComplete, self)
        forceDropHeavyItems = originalForceDrop
        if not ok then error(result) end
        return result
    end
    trace("event=weapon-action-patched result=ready")
else
    trace("event=weapon-action-patched result=fallback reason=unavailable-or-already-installed")
end

if type(ISEquipHeavyItem) == "table"
    and type(ISEquipHeavyItem.complete) == "function"
    and not ISEquipHeavyItem.chilaSedaSecondaryBackpackDropInstalled then
    local originalHeavyComplete = ISEquipHeavyItem.complete
    ISEquipHeavyItem.chilaSedaSecondaryBackpackDropInstalled = true
    ISEquipHeavyItem.complete = function(self)
        if self and self.item and self.character
            and self.item ~= self.character:getSecondaryHandItem() then
            dropSecondaryBackpack(self.character, "heavy-item-equip")
        end
        return originalHeavyComplete(self)
    end
    trace("event=heavy-action-patched result=ready")
else
    trace("event=heavy-action-patched result=fallback reason=unavailable-or-already-installed")
end

print("[" .. MOD_ID .. "] loaded v0.2.0")
