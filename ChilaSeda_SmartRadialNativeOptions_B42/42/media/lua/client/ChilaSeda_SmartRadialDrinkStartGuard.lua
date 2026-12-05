require "ISUI/ISInventoryPaneContextMenu"
require "TimedActions/ISDrinkFluidAction"

local TAG = "[ChilaSeda_SmartRadialDrinkStartGuard] "
local TRACE_ENABLED = true
local MAX_TRACE_LINES = 24
local traceLines = 0

local function trace(message)
    if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
    traceLines = traceLines + 1
    if type(print) == "function" then pcall(print, TAG .. message) end
end

local function drinkItemName(item)
    if not item or type(item.getFullType) ~= "function" then return "unknown" end
    local ok, value = pcall(item.getFullType, item)
    return ok and tostring(value) or "unknown"
end

local function preflightCanDrink(playerObj, item, percentage)
    local actionClass = ISDrinkFluidAction
    if type(actionClass) ~= "table" or type(actionClass.new) ~= "function" then
        return nil, "action-class-unavailable"
    end
    local ok, canStart = pcall(function()
        local action = actionClass:new(playerObj, item, percentage)
        if not action or type(action.isValidStart) ~= "function" then
            error("ISDrinkFluidAction.isValidStart unavailable")
        end
        return action:isValidStart()
    end)
    if not ok then return nil, "preflight-error" end
    if type(canStart) ~= "boolean" then return nil, "preflight-result-unavailable" end
    return canStart, canStart and "vanilla-valid" or "vanilla-invalid"
end

local function install()
    local menu = ISInventoryPaneContextMenu
    if type(menu) ~= "table" then
        trace("install result=fallback reason=inventory-context-menu-unavailable")
        return false
    end
    local marker = menu.__ChilaSedaDrinkStartGuard
    if type(marker) == "table" and type(marker.wrapper) == "function" then
        trace("install result=kept reason=already-installed")
        return true
    end

    local original = menu.onDrinkFluid
    if type(original) ~= "function" then
        trace("install result=fallback reason=vanilla-drink-callback-unavailable")
        return false
    end

    local wrapper = function(item, percentage, playerObj, openingRecipe, realItem, ...)
        local canStart, reason = preflightCanDrink(playerObj, item, percentage)
        if canStart == false then
            trace("callback result=blocked reason=" .. reason
                .. " item=" .. drinkItemName(item)
                .. " percent=" .. tostring(percentage))
            return
        end
        if canStart == nil then
            trace("callback result=fallback reason=" .. reason
                .. " item=" .. drinkItemName(item))
        else
            trace("callback result=vanilla item=" .. drinkItemName(item)
                .. " percent=" .. tostring(percentage))
        end
        return original(item, percentage, playerObj, openingRecipe, realItem, ...)
    end
    menu.onDrinkFluid = wrapper
    menu.__ChilaSedaDrinkStartGuard = { wrapper = wrapper }
    trace("install result=installed target=ISInventoryPaneContextMenu.onDrinkFluid")
    return true
end

ChilaSedaSmartRadialDrinkStartGuard = { install = install }
