local TAG = "[ChilaSeda_CutTurkeyRotten] "
local TRACE_ENABLED = true
local traceLogged = false

local function traceRecipeAvailability()
    if not TRACE_ENABLED or traceLogged then return end
    traceLogged = true

    local ok, recipe = pcall(function()
        return ScriptManager.instance:getCraftRecipe("CutTurkey")
    end)
    if ok and recipe then
        print(TAG .. "recipe-check result=loaded id=CutTurkey")
    else
        print(TAG .. "recipe-check result=fallback reason=recipe-unavailable")
    end
end

if Events and Events.OnGameBoot and Events.OnGameBoot.Add then
    Events.OnGameBoot.Add(traceRecipeAvailability)
end
