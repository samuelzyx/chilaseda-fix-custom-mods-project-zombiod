ChilaSedaAnimalBalanceWolfPriority = ChilaSedaAnimalBalanceWolfPriority or {}

local WolfPriority = ChilaSedaAnimalBalanceWolfPriority

function WolfPriority.isWolfType(animalType)
    return animalType == "wolfmale" or animalType == "wolffemale"
end

function WolfPriority.shouldYieldToPlayer(playerDistance, priorityRange, preyType)
    return playerDistance <= priorityRange and not WolfPriority.isWolfType(preyType)
end

function WolfPriority.shouldAcquireWolfNearPlayer(playerDistance, priorityRange, hasNonAnimalTarget, currentAnimalType)
    if playerDistance > priorityRange or hasNonAnimalTarget then return false end
    return currentAnimalType == nil or WolfPriority.isWolfType(currentAnimalType)
end
