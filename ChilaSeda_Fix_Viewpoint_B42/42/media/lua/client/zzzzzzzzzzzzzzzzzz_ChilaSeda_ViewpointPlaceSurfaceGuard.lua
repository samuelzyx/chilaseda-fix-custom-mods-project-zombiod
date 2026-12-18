local TRACE_ENABLED = true
local traceLogged = false
local TAG = "[ChilaSeda_ViewpointPlaceSurfaceGuard]"
local cursorClass

local function install()
	cursorClass = ISPlace3DItemCursor
	if type(cursorClass) ~= "table" then return false end
	if cursorClass.ChilaSedaSurfaceGuardInstalled then return true end

	local originalCheck = cursorClass.checkSelectSurfaceKey
	if type(originalCheck) ~= "function" then return false end

	cursorClass.checkSelectSurfaceKey = function(self, ...)
		if type(self.surfacesPossible) ~= "table" then
			if TRACE_ENABLED and not traceLogged then
				traceLogged = true
				print(TAG .. " surface-toggle skipped; surface list not ready")
			end
			return
		end
		return originalCheck(self, ...)
	end
	cursorClass.ChilaSedaSurfaceGuardInstalled = true
	print(TAG .. " patch installed")
	return true
end

if not install() then
	local tickEvent = Events and Events.OnTick
	if tickEvent and type(tickEvent.Add) == "function" and type(tickEvent.Remove) == "function" then
		local function retryInstall()
			if install() then
				tickEvent.Remove(retryInstall)
			end
		end
		tickEvent.Add(retryInstall)
		print(TAG .. " waiting for placement cursor class")
	else
		print(TAG .. " patch skipped; OnTick unavailable before cursor class load")
	end
end
