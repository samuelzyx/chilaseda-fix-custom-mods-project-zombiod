# ChilaSeda - Vehicle Battery Charge Indicator (B42)

Shows the current battery charge percentage centered above the battery indicator
in Realistic Dashboard. The dashboard's warning texture and behavior remain
unchanged. Percentage colors are red (0-20%), yellow (21-50%), and green
(51-100%). Charge is read from the installed battery item, with
`getBatteryCharge()` as fallback.

The Workshop original is untouched. This addon loads after Realistic Dashboard
& Gauges (`RealisticDash`) and uses `warnBatteryTex` to position the text from
the active vehicle layout and dashboard scale. Addon version: 1.1.0.

Runtime diagnostics use `[ChilaSeda_VehicleBatteryChargeIndicator]` and emit at most 8 events per load. The trace is enabled for Jill validation; set `ChilaSedaVehicleBatteryChargeTraceEnabled = false` to turn it off and `true` to reactivate it. Events report overlay draw/skip and whether charge came from the battery item or vehicle fallback.

Jill activation requires a full game restart.