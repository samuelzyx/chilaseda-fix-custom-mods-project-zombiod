-- Corrects Dismantle All At Once labels to show craftable outputs, not input count.
ChilaSedaDismantleAllBatchCount = ChilaSedaDismantleAllBatchCount or {}
require "ChilaSeda_DismantleRecipeRequirementIcons"

local TRACE_ENABLED = true
local TRACE_LIMIT = 24
local traceCount = 0

function ChilaSedaDismantleAllBatchCount.getCraftCount(player, recipeItems, recipe)
    if not player or type(recipeItems) ~= "table" or #recipeItems == 0 or not recipe then return 0 end
    local logic = HandcraftLogic.new(player, nil, nil)
    logic:setIsoObject(logic:findCraftSurface(player, 2))
    logic:setContainers(ISInventoryPaneContextMenu.getContainers(player, recipeItems[1]))
    logic:setRecipeFromContextClick(recipe, recipeItems[1])
    if not logic:canPerformCurrentRecipe() then return 0 end
    local possible = math.max(0, math.floor(tonumber(logic:getPossibleCraftCount(true)) or 0))
    return math.min(possible, #recipeItems)
end

function ChilaSedaDismantleAllBatchCount.correctOption(option)
    if not option or not option.target or not option.param1 or not option.param2
            or type(option.param2.getTranslationName) ~= "function" then return false end
    local recipeItems, recipe = option.param1, option.param2
    if type(recipeItems) ~= "table" or #recipeItems == 0 then return false end
    local recipeName = getText(recipe:getTranslationName())
    local suffix = ""
    if type(recipe.isAnySurfaceCraft) == "function" and recipe:isAnySurfaceCraft() then
        suffix = getText("ContextMenu_DismantleAllAtOnce_RequiresSurface")
    end
    local originalLabel = recipeName .. " (" .. #recipeItems .. ")" .. suffix
    if option.name ~= originalLabel and not option.chilaSedaDismantleQuantity then return false end

    ChilaSedaDismantleRecipeRequirementIcons.decorateOption(option, recipe)
    local quantity = ChilaSedaDismantleAllBatchCount.getCraftCount(option.target, recipeItems, recipe)
    local label = recipeName .. " (" .. (quantity > 0 and quantity or #recipeItems) .. ")"
    if quantity <= 0 then
        local changed = option.name ~= label
        option.name = label
        option.chilaSedaDismantleQuantity = nil
        if TRACE_ENABLED and traceCount < TRACE_LIMIT then
            traceCount = traceCount + 1
            print("[ChilaSeda_DismantleBatchCount] result=fallback reason=craft-count-unavailable recipe="
                .. tostring(recipe:getTranslationName()))
        end
        return changed
    end
    if option.name == label then
        option.chilaSedaDismantleQuantity = quantity
        return false
    end

    local oldName = option.name
    option.name = label
    option.chilaSedaDismantleQuantity = quantity
    if TRACE_ENABLED and traceCount < TRACE_LIMIT then
        traceCount = traceCount + 1
        print("[ChilaSeda_DismantleBatchCount] result=corrected inputs=" .. tostring(#recipeItems)
            .. " crafts=" .. tostring(quantity) .. " recipe=" .. tostring(recipe:getTranslationName())
            .. " old=" .. tostring(oldName) .. " new=" .. tostring(label)
            .. " trace=" .. tostring(traceCount) .. "/" .. tostring(TRACE_LIMIT))
    end
    return true
end
