local TAG = "[ChilaSeda_ViewpointFilterCategoryTranslation] "
local MAX_TRACE_LINES = 24
local traceLines = 0
local traced = {}

if ChilaSedaViewpointFilterCategoryTraceEnabled == nil then
    ChilaSedaViewpointFilterCategoryTraceEnabled = false
end

local function traceOnce(key, message)
    if ChilaSedaViewpointFilterCategoryTraceEnabled == false or traceLines >= MAX_TRACE_LINES then return end
    if traced[key] then return end
    traced[key] = true
    traceLines = traceLines + 1
    print(TAG .. message)
end

local function traceValue(value)
    return tostring(value or ""):gsub("%s+", "_")
end

local labelKeys = {
    ["Weapons"] = "IGUI_ES_PZAPI_Viewpoint_Weapons",
    ["Ammunition"] = "IGUI_ES_PZAPI_Viewpoint_Ammunition",
    ["Equipment"] = "IGUI_ES_PZAPI_Viewpoint_Equipment",
    ["Medical"] = "IGUI_ES_PZAPI_Viewpoint_Medical",
    ["Food and drink"] = "IGUI_ES_PZAPI_Viewpoint_Food and drink",
    ["Tools"] = "IGUI_ES_PZAPI_Viewpoint_Tools",
    ["Materials"] = "IGUI_ES_PZAPI_Viewpoint_Materials",
    ["Books and maps"] = "IGUI_ES_PZAPI_Viewpoint_Books and maps",
    ["Other"] = "IGUI_Viewpoint_Other",
    ["Junk"] = "IGUI_Viewpoint_Junk",
    ["Trash"] = "IGUI_Viewpoint_Junk",
}

local function translateLabel(label, source)
    if type(label) ~= "string" or label == "" then return label end
    local key = labelKeys[label]
    if not key then
        traceOnce("unmapped:" .. label, "event=label result=fallback reason=no-mapping source=" .. source
            .. " input=" .. traceValue(label) .. " output=" .. traceValue(label))
        return label
    end

    local getter = getTextOrNull
    if type(getter) == "function" then
        local ok, translated = pcall(getter, key)
        if ok and type(translated) == "string" and translated ~= "" and translated ~= key then
            traceOnce("translated:" .. label, "event=label result=translated source=" .. source
                .. " input=" .. traceValue(label) .. " key=" .. traceValue(key)
                .. " output=" .. traceValue(translated))
            return translated
        end
        traceOnce("missing:" .. label, "event=label result=fallback reason=translation-missing source=" .. source
            .. " input=" .. traceValue(label) .. " key=" .. traceValue(key)
            .. " output=" .. traceValue(label))
        return label
    end

    traceOnce("getter:" .. label, "event=label result=fallback reason=translator-unavailable source=" .. source
        .. " input=" .. traceValue(label) .. " key=" .. traceValue(key)
        .. " output=" .. traceValue(label))
    return label
end

local function install()
    if type(require) == "function" then
        local ok, reason = pcall(require, "Viewpoint_InvData")
        if not ok then
            traceOnce("install", "event=install result=fallback reason=require-failed detail=" .. traceValue(reason))
            return
        end
    end

    local data = ViewpointInvData
    if type(data) ~= "table" then
        traceOnce("install", "event=install result=fallback reason=inventory-data-unavailable")
        return
    end
    if data.chilaSedaFilterCategoryTranslationInstalled == true then
        traceOnce("install", "event=install result=already-installed")
        return
    end
    if type(data.typeName) ~= "function" then
        traceOnce("install", "event=install result=fallback reason=typeName-unavailable")
        return
    end

    local originalTypeName = data.typeName
    data.typeName = function(category, ...)
        return translateLabel(originalTypeName(category, ...), "typeName")
    end

    if type(data.line) == "function" then
        local originalLine = data.line
        data.line = function(category, junk, ...)
            return translateLabel(originalLine(category, junk, ...), "line")
        end
    end

    data.chilaSedaFilterCategoryTranslationInstalled = true
    traceOnce("install", "event=install result=installed method=ViewpointInvData.typeName,line max=" .. MAX_TRACE_LINES)
end

install()
