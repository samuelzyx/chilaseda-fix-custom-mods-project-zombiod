ChilaSedaViewpointRuneExpRouting = ChilaSedaViewpointRuneExpRouting or {}

function ChilaSedaViewpointRuneExpRouting.shouldSuppressOriginalDrop(customNoticeShown, customHaloEnabled)
    return customHaloEnabled == true and customNoticeShown == true
end

function ChilaSedaViewpointRuneExpRouting.syncProgressBar(expBar, perk)
    if not expBar or expBar.button_mode == true
            or type(expBar.getTrackSkill) ~= "function"
            or type(expBar.setSkill) ~= "function"
            or not perk or type(perk.getType) ~= "function" then
        return false
    end

    local okType, perkType = pcall(perk.getType, perk)
    if not okType or perkType == nil then return false end
    perkType = tostring(perkType)

    local okTracked, tracked = pcall(expBar.getTrackSkill, expBar, perkType)
    if not okTracked or tracked ~= true then return false end

    local okSet = pcall(expBar.setSkill, expBar, perkType)
    return okSet
end
