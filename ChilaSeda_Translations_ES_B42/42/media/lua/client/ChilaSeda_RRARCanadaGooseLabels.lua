local okFamily, family = pcall(require, "RRARCanadaGooseDefinitions783")
if not okFamily or type(family) ~= "table" or type(family.rows) ~= "table" then return end

local okCaptions, captions = pcall(require, "AMRAnimalLabels617")
local okLabels, labels = pcall(require, "RRARAnimalLabels753")
if not okCaptions or type(captions) ~= "table" or type(captions.types) ~= "table"
		or not okLabels or type(labels) ~= "table" or type(labels.roles) ~= "table" then return end

local function translated(key, fallback)
	if type(getText) == "function" then
		local ok, value = pcall(getText, key)
		if ok and type(value) == "string" and value ~= "" and value ~= key then return value end
	end
	return fallback
end

local species = translated("IGUI_AnimalType_Global_rrar_canadagoose", "Canada Goose")
local breed = translated("IGUI_Breed_rrar_canadagoose", "Canada Goose")
local rolesByType = {}
for _, row in ipairs(family.rows) do
	local roleKey = "IGUI_AnimalType_" .. row.type
	local fallback = "Canada Goose " .. tostring(row.stage)
	local label = translated(roleKey, fallback)
	rolesByType[row.type] = { species = species, breed = breed, label = label }
	captions.types[row.type] = label
	labels.roles[row.type] = {
		species = species,
		stage = row.stage,
		family = breed,
		label = label,
		key = species .. ":" .. tostring(row.stage),
	}
end

local originalInfo = labels.info
if type(originalInfo) == "function" and labels.chilaSedaCanadaGooseLabelsInstalled ~= true then
	labels.info = function(animal, ...)
		local ok, animalType = pcall(function() return animal:getAnimalType() end)
		local role = ok and rolesByType[animalType]
		if role then
			return { species = role.species, breed = role.breed, title = role.label }
		end
		return originalInfo(animal, ...)
	end
	labels.chilaSedaCanadaGooseLabelsInstalled = true
end

local traceCount = 0
local TRACE_ENABLED = true
if TRACE_ENABLED and type(print) == "function" and #family.rows > 0 and traceCount < 3 then
	traceCount = traceCount + 1
	print("[ChilaSeda_RRARCanadaGooseLabels] rows=" .. tostring(#family.rows)
		.. " species=" .. species .. " result=localized")
end
