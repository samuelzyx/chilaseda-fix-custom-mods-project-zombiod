-- Keep unrelated diagnostics quiet while the confirmed Mirage skin issue is diagnosed.
ChilaSedaDiagnosticTraceFocusMode = true
ChilaSedaViewpointCarryWeightTraceEnabled = not ChilaSedaDiagnosticTraceFocusMode
-- Temporarily enabled for the active skin diagnosis (max 48 lines); disable after Chila confirms the fix.
ChilaSedaViewpointMirageTraceEnabled = true

function ChilaSedaDiagnosticTraceFocused()
	return ChilaSedaDiagnosticTraceFocusMode == true
end
