local WOLF_TYPES = { "wolfpup", "wolfmale", "wolffemale" }
local WOLF_TYPE_SET = { wolfpup = true, wolfmale = true, wolffemale = true }
local NO_WOLF_REANIMATION = {}
local WOLF_ZOMBIE_ACQUIRE_RANGE = 3.5
local WOLF_DEFENSE_SCAN_INTERVAL = 15
local wolfDefenseTicks = 0
local wolfDefenseTraceLines = 0

if ChilaSedaAnimalBalanceWolfCombatTraceEnabled == nil then
    ChilaSedaAnimalBalanceWolfCombatTraceEnabled = true
end

local function wolfDefenseTrace(message)
    if ChilaSedaAnimalBalanceWolfCombatTraceEnabled ~= true or wolfDefenseTraceLines >= 12 then return end
    wolfDefenseTraceLines = wolfDefenseTraceLines + 1
    print("[ChilaSeda_AnimalBalance][WolfCombatTrace] " .. tostring(message))
end

local function scanWolfDefense()
    wolfDefenseTicks = wolfDefenseTicks + 1
    if wolfDefenseTicks < WOLF_DEFENSE_SCAN_INTERVAL then return end
    wolfDefenseTicks = 0

    local cell = type(getCell) == "function" and getCell() or nil
    if not cell or type(cell.getAnimals) ~= "function" or type(cell.getZombieList) ~= "function" then
        wolfDefenseTrace("defense result=fallback reason=cell-animal-or-zombie-list-unavailable")
        return
    end

    local animals, zombies = cell:getAnimals(), cell:getZombieList()
    if not animals or not zombies or type(animals.size) ~= "function" or type(zombies.size) ~= "function" then
        wolfDefenseTrace("defense result=fallback reason=invalid-cell-entity-lists")
        return
    end

    for animalIndex = 0, animals:size() - 1 do
        local animal = animals:get(animalIndex)
        local animalType = animal and animal:getAnimalType() or nil
        if animal and WOLF_TYPE_SET[animalType] and not animal:isDead() and not animal:isAnimalAttacking() then
            local nearestZombie
            local nearestDistance = WOLF_ZOMBIE_ACQUIRE_RANGE
            for zombieIndex = 0, zombies:size() - 1 do
                local zombie = zombies:get(zombieIndex)
                if zombie and not zombie:isDead() and zombie:getZ() == animal:getZ() then
                    local distance = zombie:DistTo(animal)
                    if distance <= nearestDistance then
                        nearestZombie = zombie
                        nearestDistance = distance
                    end
                end
            end

            if nearestZombie then
                local behavior = animal:getBehavior()
                if behavior then
                    local ok, err = pcall(function() behavior:goAttack(nearestZombie) end)
                    wolfDefenseTrace("defense type=" .. tostring(animalType)
                        .. " distance=" .. string.format("%.2f", nearestDistance)
                        .. " result=" .. (ok and "attack-requested" or "fallback")
                        .. (ok and "" or " reason=goAttack-error:" .. tostring(err)))
                else
                    wolfDefenseTrace("defense type=" .. tostring(animalType)
                        .. " result=fallback reason=animal-behavior-unavailable")
                end
            end
        end
    end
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
            -- wolf family from fleeing zombies. The tick bridge below initiates attacks in
            -- single player because vanilla's attackBack callback is GameServer.server-only.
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
                .. " fleeZombies="
                .. tostring(definitions.wolfpup and definitions.wolfpup.fleeZombies == false)
                .. ","
                .. tostring(definitions.wolfmale and definitions.wolfmale.fleeZombies == false)
                .. "," .. tostring(definitions.wolffemale and definitions.wolffemale.fleeZombies == false)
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
Events.OnTick.Add(scanWolfDefense)
