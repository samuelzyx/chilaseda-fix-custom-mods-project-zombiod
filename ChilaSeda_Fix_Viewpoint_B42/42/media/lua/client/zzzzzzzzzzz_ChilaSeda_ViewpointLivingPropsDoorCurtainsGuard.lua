local TAG = "[ChilaSeda_ViewpointLivingPropsDoorCurtains]"
local WORKSHOP_MOD_ID = "ViewpointLivingProps"
local SOURCE_FILE = "ViewpointLivingPropsDoorCurtains.lua"
local TRACE_INSTALL = true

if type(ViewpointLivingPropsIsActive) ~= "function" then return end

local function isWorkshopDoorCurtainsCallback(callback)
    if callback == nil or callback.prototype == nil then return false end
    local origin = callback.prototype.origin
    if origin == nil then return false end
    local modId = origin:modId()
    local filename = origin:filename()
    return modId == WORKSHOP_MOD_ID and filename ~= nil
        and filename:find(SOURCE_FILE, 1, true) ~= nil
end

local function replaceUnstableWorkshopCallback()
    local callbacks = LuaEventManager.OnTickCallbacks
    local removed = 0
    for i = callbacks:size() - 1, 0, -1 do
        local callback = callbacks:get(i)
        if isWorkshopDoorCurtainsCallback(callback) then
            callbacks:remove(callback)
            removed = removed + 1
        end
    end

    if TRACE_INSTALL then
    print(TAG .. " event=install result=" .. (removed > 0 and "replaced" or "original-not-found")
            .. " workshopCallbacksRemoved=" .. tostring(removed))
    end
end

Events.OnGameBoot.Add(replaceUnstableWorkshopCallback)
