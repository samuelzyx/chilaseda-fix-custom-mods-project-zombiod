local TAG = "[ChilaSeda_CombatTextChevalDamage] "
local TRACE_ENABLED = true
local TRACE_LIMIT = 12
local traceCount = 0
local lastHealthByUid = {}

local function trace(message)
	if TRACE_ENABLED and traceCount < TRACE_LIMIT then
		traceCount = traceCount + 1
		print(TAG .. tostring(message))
	end
end

local contactOffsets = { { 0, 0 }, { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }
local baselineOffsets = {
	{ 0, 0 }, { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 },
	{ 1, 1 }, { 1, -1 }, { -1, 1 }, { -1, -1 },
	{ 2, 0 }, { -2, 0 }, { 0, 2 }, { 0, -2 },
}

local function hasCheval(zombie, offsets)
	local okSquare, current = pcall(function() return zombie:getCurrentSquare() end)
	if not okSquare or not current then return false end
	local cell = getCell()
	if not cell then return false end
	local x, y, z = current:getX(), current:getY(), current:getZ()
	for _, offset in ipairs(offsets) do
		local square = offset[1] == 0 and offset[2] == 0 and current
			or cell:getGridSquare(x + offset[1], y + offset[2], z)
		if square then
			local okObjects, objects = pcall(function() return square:getSpecialObjects() end)
			if okObjects and objects then
				for index = 0, objects:size() - 1 do
					local object = objects:get(index)
					if object and instanceof(object, "IsoThumpable") then
						local okData, data = pcall(function() return object:getModData() end)
						if okData and data and data.ChevalType then return true end
					end
				end
			end
		end
	end
	return false
end

local function hasChevalAtContact(zombie)
	return hasCheval(zombie, contactOffsets)
end

local function visibleToACombatTextManager(zombie)
	local cache = CombatTextCache
	local managers = cache and cache.HealthBarManagers
	if type(managers) ~= "table" then return false end
	for _, manager in pairs(managers) do
		if manager and manager.active and manager.player then
			local okPlayer, px, py = pcall(function() return manager.player:getX(), manager.player:getY() end)
			local okZombie, zx, zy = pcall(function() return zombie:getX(), zombie:getY() end)
			if okPlayer and okZombie then
				local radius = 20
				local settings = manager.HealthBar and manager.HealthBar.HideWhenInactive
				if settings and type(settings.distanceMoreThan) == "number" then
					radius = settings.distanceMoreThan
				end
				local dx, dy = px - zx, py - zy
				if dx * dx + dy * dy < radius * radius then return true end
			end
		end
	end
	return false
end

local function registerDamage(zombie, uid, previousHealth, currentHealth)
	local cache = CombatTextCache
	local managers = cache and cache.HealthBarManagers
	if type(managers) ~= "table" then return false, "health-bar-managers-unavailable" end
	local tracking = cache.TrackingList[uid]
	if tracking then return false, "already-tracked" end
	tracking = {
		fullHp = previousHealth * 100.0,
		 hp = previousHealth * 100.0,
		isDead = zombie:isDead(),
		entity = zombie,
		isOnFire = false,
		isBleeding = false,
		weapon = nil,
		isCrit = false,
		tick = getGameTime():getCalender():getTimeInMillis(),
	}
	cache.TrackingList[uid] = tracking
	cache.TrackingListCount = (cache.TrackingListCount or 0) + 1
	local added = 0
	for _, manager in pairs(managers) do
		if manager and type(manager.onHit) == "function" then
			local ok = pcall(manager.onHit, manager, uid, nil, false, tracking)
			if ok then
				local bar = manager.barList and manager.barList[uid]
				if bar then
					bar.currentHp = previousHealth * 100.0
					bar.maxHp = math.max(previousHealth * 100.0, currentHealth * 100.0)
					added = added + 1
				end
			end
		end
	end
	if added == 0 then
		cache.TrackingList[uid] = nil
		cache.TrackingListCount = math.max(0, cache.TrackingListCount - 1)
		return false, "manager-did-not-create-visible-bar"
	end
	return true, "tracked"
end

local function observeZombie(zombie)
	if not zombie then return end
	local okUid, uid = pcall(function() return zombie:getUID() end)
	local okHealth, health = pcall(function() return zombie:getHealth() end)
	if not okUid or uid == nil or not okHealth or type(health) ~= "number" then return end
	if not hasCheval(zombie, baselineOffsets) or not visibleToACombatTextManager(zombie) then
		lastHealthByUid[uid] = nil
		return
	end
	local previous = lastHealthByUid[uid]
	lastHealthByUid[uid] = health
	if previous and health < previous and hasChevalAtContact(zombie)
			and not (CombatTextCache and CombatTextCache.TrackingList[uid]) then
		local ok, reason = registerDamage(zombie, uid, previous, health)
		trace("result=" .. (ok and "tracked" or "fallback") .. " source=cheval uid="
			.. tostring(uid) .. " delta=" .. tostring((previous - health) * 100.0)
			.. " reason=" .. tostring(reason))
	end
end

local function forgetDeadZombie(zombie)
	if not zombie then return end
	local ok, uid = pcall(function() return zombie:getUID() end)
	if ok and uid ~= nil then lastHealthByUid[uid] = nil end
end

if Events and Events.OnZombieUpdate and type(Events.OnZombieUpdate.Add) == "function"
		and Events.OnZombieDead and type(Events.OnZombieDead.Add) == "function"
		and CombatTextCache and type(CombatTextCache.TrackingList) == "table" then
	Events.OnZombieUpdate.Add(observeZombie)
	Events.OnZombieDead.Add(forgetDeadZombie)
	trace("result=ready target=CombatText source=ChevalType contact=same-or-adjacent")
else
	trace("result=fallback reason=CombatText-or-zombie-events-unavailable")
end
