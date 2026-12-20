local TRACE_ENABLED = true
local MAX_TRACE_LINES = 6
local traceLines = 0

local function trace(message)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES then return end
	traceLines = traceLines + 1
	print("[ChilaSeda_RRARCanadaGooseModelFix] " .. tostring(message))
end

local replacementModels = {
	gander = "ChilaSeda_RRARCanadaGoose_Gander_Model",
	goose = "ChilaSeda_RRARCanadaGoose_Goose_Model",
	gosling = "ChilaSeda_RRARCanadaGoose_Gosling_Model",
}

local ok, family = pcall(require, "RRARCanadaGooseDefinitions783")
if not ok or type(family) ~= "table" or type(family.rows) ~= "table"
		or type(AnimalDefinitions) ~= "table" or type(AnimalDefinitions.animals) ~= "table" then
	trace("result=fallback reason=rrar-definitions-unavailable")
	return
end

for _, row in ipairs(family.rows) do
	local replacement = replacementModels[row.role]
	local definition = AnimalDefinitions.animals[row.type]
	if replacement and type(definition) == "table" then
		local previous = definition.bodyModel
		definition.bodyModel = replacement
		trace("result=applied type=" .. tostring(row.type)
			.. " previous=" .. tostring(previous)
			.. " model=" .. replacement)
	else
		trace("result=fallback type=" .. tostring(row.type)
			.. " reason=animal-definition-or-role-unavailable")
	end
end
