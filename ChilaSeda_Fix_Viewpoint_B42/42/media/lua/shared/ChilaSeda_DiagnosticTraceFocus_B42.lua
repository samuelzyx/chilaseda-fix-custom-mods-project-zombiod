-- Temporarily keep only the Mirage world-appearance diagnostic active.
ChilaSedaDiagnosticTraceFocusMode = true
ChilaSedaViewpointCarryWeightTraceEnabled = not ChilaSedaDiagnosticTraceFocusMode

function ChilaSedaDiagnosticTraceFocused()
	return ChilaSedaDiagnosticTraceFocusMode == true
end
