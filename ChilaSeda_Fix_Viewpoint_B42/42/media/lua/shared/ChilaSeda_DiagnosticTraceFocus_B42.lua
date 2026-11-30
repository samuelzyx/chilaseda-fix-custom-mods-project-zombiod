-- Keep unrelated diagnostics quiet; Mirage's confirmed skin trace is off by default.
ChilaSedaDiagnosticTraceFocusMode = true
ChilaSedaViewpointCarryWeightTraceEnabled = not ChilaSedaDiagnosticTraceFocusMode
-- Set true temporarily to collect up to 48 Mirage startup/bridge trace lines.
ChilaSedaViewpointMirageTraceEnabled = false

function ChilaSedaDiagnosticTraceFocused()
	return ChilaSedaDiagnosticTraceFocusMode == true
end
