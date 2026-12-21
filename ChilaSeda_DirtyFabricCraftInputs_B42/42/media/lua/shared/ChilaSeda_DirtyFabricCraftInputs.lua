local TRACE_ENABLED = true
local TRACE_LIMIT = 48
local traceCount = 0

local function trace(message)
    if not TRACE_ENABLED or traceCount >= TRACE_LIMIT then
        return
    end
    traceCount = traceCount + 1
    print("[ChilaSeda_DirtyFabricCraftInputs] " .. message)
end

local recipeNames = {
    "KnoxPacks_CraftClothPouches",
    "TM_SewSheet",
    "TM_PickThreadBench",
    "TM_WeaveRag",
    "TM_PracticeStitch",
    "TM_RipClothingBenchCotton",
    "TM_SewGhillieTop",
    "TM_SewGhillieTrousers",
    "TM_SummerLining",
    "TM_WinterLiningSmall",
    "TM_RemoveSummerLining",
    "TM_RemoveWinterLining",
    "TM_BraidRope",
    "TM_RefurbishCotton",
}

local function addDirtySheetAlternative(line)
    if not line or not string.find(line, "Base.RippedSheets", 1, true) then
        return line, false
    end
    if string.find(line, "Base.RippedSheetsDirty", 1, true) then
        return line, false
    end
    local updated = string.gsub(line, "Base.RippedSheets", "Base.RippedSheets;Base.RippedSheetsDirty", 1)
    return updated, updated ~= line
end

local function rewriteRecipe(scriptManager, name)
    local recipe = scriptManager:getCraftRecipe(name)
    if not recipe then
        trace("recipe=" .. name .. " result=missing")
        return false
    end

    local inputs = recipe:getInputs()
    if not inputs then
        trace("recipe=" .. name .. " result=no-inputs")
        return false
    end

    local original = {}
    local changed = {}
    local replacements = 0
    for index = 0, inputs:size() - 1 do
        local input = inputs:get(index)
        local line = input and input:getOriginalLine() or nil
        if line then
            original[#original + 1] = line
            local updated, didChange = addDirtySheetAlternative(line)
            changed[#changed + 1] = updated
            if didChange then
                replacements = replacements + 1
            end
        end
    end

    if replacements == 0 then
        trace("recipe=" .. name .. " result=unchanged inputs=" .. tostring(#original))
        return false
    end

    local function loadLines(lines)
        inputs:clear()
        local body = "{ inputs {\n" .. table.concat(lines, ",\n") .. "\n} }"
        recipe:Load(recipe:getName(), body)
    end

    local ok, err = pcall(loadLines, changed)
    if not ok then
        local restored, restoreError = pcall(loadLines, original)
        trace("recipe=" .. name .. " result=restore-after-error error=" .. tostring(err)
            .. " restored=" .. tostring(restored) .. " restoreError=" .. tostring(restoreError))
        return false
    end

    trace("recipe=" .. name .. " result=dirty-alternative-added inputs=" .. tostring(#original)
        .. " changed=" .. tostring(replacements))
    return true
end

local function applyDirtyFabricInputs()
    local scriptManager = getScriptManager()
    if not scriptManager or not scriptManager.getCraftRecipe then
        trace("result=skipped reason=craft-recipe-api-unavailable")
        return
    end

    for _, recipeName in ipairs(recipeNames) do
        rewriteRecipe(scriptManager, recipeName)
    end
end

if Events and Events.OnGameBoot then
    Events.OnGameBoot.Add(applyDirtyFabricInputs)
else
    trace("result=skipped reason=OnGameBoot-unavailable")
end
