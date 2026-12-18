local TRACE_ENABLED = true
local MAX_TRACE_LINES = 16
local traceLines = 0
local tracedSubjects = setmetatable({}, { __mode = "k" })

local function safeMethod(object, method)
	if not object then return nil end
	local ok, value = pcall(function()
		local fn = object[method]
		if type(fn) ~= "function" then return nil end
		return fn(object)
	end)
	return ok and value or nil
end

local function capture(source, subject)
	if not TRACE_ENABLED or traceLines >= MAX_TRACE_LINES or not subject
			or tracedSubjects[subject] then return end
	local animalType = safeMethod(subject, "getAnimalType")
	if type(animalType) ~= "string"
			or not string.find(string.lower(animalType), "rrar_canadagoose", 1, true) then return end

	local visual = safeMethod(subject, "getAnimalVisual")
	local modelScript = safeMethod(visual, "getModelScript")
	local modelScriptName = safeMethod(modelScript, "getName")
	local name = type(modelScriptName) == "string" and modelScriptName or "unknown"
	local isSkeleton = safeMethod(visual, "isSkeleton")
	local subjectSkeleton = safeMethod(subject, "isAnimalSkeleton")
		or safeMethod(subject, "shouldBeSkeleton")
	local headless = string.find(string.lower(name), "headless", 1, true) ~= nil
	tracedSubjects[subject] = true
	traceLines = traceLines + 1
	print("[ChilaSeda_ViewpointGooseModel] source=" .. tostring(source)
		.. " animalType=" .. tostring(animalType)
		.. " model=" .. tostring(name)
		.. " modelScript=" .. tostring(modelScriptName)
		.. " headless=" .. tostring(headless)
		.. " visualSkeleton=" .. tostring(isSkeleton)
		.. " subjectSkeleton=" .. tostring(subjectSkeleton))
end

local trace = { capture = capture }
ChilaSedaViewpointGooseModelTrace = trace

local ok, labels = pcall(require, "RRARAnimalLabels753")
if ok and type(labels) == "table" and type(labels.info) == "function"
		and labels.ChilaSedaViewpointGooseTraceInstalled ~= true then
	local originalInfo = labels.info
	labels.info = function(animal, ...)
		capture("animal-info-avatar", animal)
		return originalInfo(animal, ...)
	end
	labels.ChilaSedaViewpointGooseTraceInstalled = true
end
