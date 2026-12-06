-- Keep unrelated diagnostics quiet while collecting Mirage's clothing-skin trace.
ChilaSedaDiagnosticTraceFocusMode = true
ChilaSedaViewpointCarryWeightTraceEnabled = not ChilaSedaDiagnosticTraceFocusMode
-- Turn off after capturing one clothing change and reviewing its render handoff.
ChilaSedaViewpointMirageTraceEnabled = true

function ChilaSedaDiagnosticTraceFocused()
	return ChilaSedaDiagnosticTraceFocusMode == true
end
