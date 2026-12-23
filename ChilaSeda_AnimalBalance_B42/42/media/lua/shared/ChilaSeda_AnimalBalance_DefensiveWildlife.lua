local WOLF_TYPES = { "wolfpup", "wolfmale", "wolffemale" }
local NO_WOLF_REANIMATION = {}

if ChilaSedaAnimalBalanceWolfCombatTraceEnabled == nil then
    ChilaSedaAnimalBalanceWolfCombatTraceEnabled = true
end

local function applyDefensiveWildlife()
    local definitions = AnimalDefinitions and AnimalDefinitions.animals
    if not definitions then
        print("[ChilaSeda_AnimalBalance] defensive wildlife skipped: animal definitions unavailable")
        return
    end

    local enabled = 0
    for _, definition in pairs(definitions) do
        local attackDistance = tonumber(definition.attackDist) or 0
        local baseDamage = tonumber(definition.baseDmg) or 0
        if attackDistance <= 0 or baseDamage <= 0 then
            local maxWeight = tonumber(definition.maxWeight) or 10
            if maxWeight < 1 then
                attackDistance, baseDamage = 0.5, 0.02
            elseif maxWeight < 10 then
                attackDistance, baseDamage = 0.75, 0.04
            elseif maxWeight < 50 then
                attackDistance, baseDamage = 1, 0.08
            elseif maxWeight < 150 then
                attackDistance, baseDamage = 1.25, 0.12
            elseif maxWeight < 400 then
                attackDistance, baseDamage = 1.5, 0.18
            else
                attackDistance, baseDamage = 2, 0.24
            end
            definition.attackDist = attackDistance
            definition.baseDmg = baseDamage
        end
        definition.attackBack = true
        definition.attackIfStressed = false
        enabled = enabled + 1
    end

    for _, animalType in ipairs(WOLF_TYPES) do
        local wolf = definitions[animalType]
        if wolf then
            -- Companion Dogs defines pups and adults as dog-behaviour animals. Keep the whole
            -- wolf family from fleeing zombies and let stress trigger defensive attacks.
            wolf.fleeZombies = false
            wolf.attackIfStressed = true
        end
    end

    local undeadLoaded = pcall(require, "UndeadWildlife_Core")
    local registered = 0
    if undeadLoaded and type(UndeadWildlife) == "table"
        and type(UndeadWildlife.HostileTypes) == "table"
        and type(UndeadWildlife.LivingToUndead) == "table" then
        for animalType in pairs(UndeadWildlife.HostileTypes) do
            if definitions[animalType] and UndeadWildlife.LivingToUndead[animalType] == nil then
                -- This map gates targeting, infection and reanimation in Undead Wildlife.
                -- Mapping a hostile species to itself enables the existing lifecycle safely.
                UndeadWildlife.LivingToUndead[animalType] = animalType
                registered = registered + 1
            end
        end

        local originalPickUndeadType = UndeadWildlife.pickUndeadType
        local supportedWolves = 0
        if type(originalPickUndeadType) == "function" then
            for _, animalType in ipairs(WOLF_TYPES) do
                local definition = definitions[animalType]
                if definition then
                    -- Undead Wildlife uses this lookup as its living-prey allowlist.
                    -- A truthy sentinel enables wolf targeting, while the wrapped picker
                    -- below prevents inventing an undead species that has no model/assets.
                    UndeadWildlife.LivingToUndead[animalType] = "ChilaSeda_NoUndeadWolf"
                    NO_WOLF_REANIMATION[animalType] = true
                    supportedWolves = supportedWolves + 1
                end
            end

            if supportedWolves > 0 and not UndeadWildlife.chilaSedaWolfReanimationWrapped then
                UndeadWildlife.pickUndeadType = function(animalType)
                    if NO_WOLF_REANIMATION[animalType] then return nil end
                    return originalPickUndeadType(animalType)
                end
                UndeadWildlife.chilaSedaWolfReanimationWrapped = true
            end
        end

        if supportedWolves > 0 and ChilaSedaAnimalBalanceWolfCombatTraceEnabled == true then
            print("[ChilaSeda_AnimalBalance][WolfCombat] prey-enabled=" .. tostring(supportedWolves)
                .. " types=wolfpup,wolfmale,wolffemale reanimation=disabled attackBack="
                .. tostring(definitions.wolfpup and definitions.wolfpup.attackBack == true)
                .. ","
                .. tostring(definitions.wolfmale and definitions.wolfmale.attackBack == true)
                .. "," .. tostring(definitions.wolffemale and definitions.wolffemale.attackBack == true)
                .. " attackIfStressed="
                .. tostring(definitions.wolfpup and definitions.wolfpup.attackIfStressed == true)
                .. ","
                .. tostring(definitions.wolfmale and definitions.wolfmale.attackIfStressed == true)
                .. "," .. tostring(definitions.wolffemale and definitions.wolffemale.attackIfStressed == true))
        elseif type(originalPickUndeadType) ~= "function" then
            print("[ChilaSeda_AnimalBalance][WolfCombat] result=skipped reason=UndeadWildlife-picker-missing")
        end
    end

    print("[ChilaSeda_AnimalBalance] defensive wildlife enabled animalTypes=" .. tostring(enabled)
        .. " undeadWildlifeTypes=" .. tostring(registered))
end

Events.OnGameBoot.Add(applyDefensiveWildlife)
