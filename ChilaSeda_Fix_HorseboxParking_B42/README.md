# ChilaSeda Fix Horsebox Parking (B42)

## 1.0.4

Protects Kahlua lookup of optional controller methods. The runtime trace showed that accessing the public Java CarController.park() through userdata throws before the previous fallback can run. The helper now catches lookup failures and uses BaseVehicle:setForceBrake(); the focused contract covers that fallback. It does not simulate Bullet movement, so Jill still needs to confirm the trailer stops.

## 1.0.3

Use B42.23's `CarController.park()` for an unattached Horsebox. That method sends the configured braking force directly to Bullet and clears stale controls; if the controller is unavailable or the call fails, the patch falls back to `setForceBrake()`. Attached Horseboxes keep the previous behavior: they use `setForceBrake()` only while the tow vehicle's engine is off, and restore their original braking force when it runs. The focused contract verifies the public vanilla APIs and that `park()` is limited to the detached Horsebox. It does not simulate Bullet movement; Jill validation must confirm that the trailer actually stops.

## 1.0.2

The runtime trace showed that the patch was sending the vanilla brake control, but the Horsebox script sets `brakingForce = 1`, which is too weak to hold the detached trailer. While the Horsebox is unattached or its tow vehicle is off, the patch now temporarily sets its braking force to `25` and refreshes `setForceBrake()`. When the tow vehicle starts, it restores the original braking force and stops refreshing the control. If another mod changes the force while parked, that newer value is preserved when the parking state ends.

## 1.0.1

Refresh the vanilla `setForceBrake()` control every four ticks only while the Horsebox is unattached or its towing vehicle engine is off. When the towing engine starts, the patch stops refreshing it, so the vanilla one-second force-brake window expires and normal towing resumes. Vehicle state tracking uses weak keys so unloaded vehicle objects are not retained.

## 1.0.0

The vanilla Horsebox has the same low generic braking force (`1`) as the other unpowered trailers and no automatic parking brake. This patch calls B42.23's public `BaseVehicle.setForceBrake()` every four ticks only when `Base.Trailer_Horsebox` is unattached or its towing partner's engine is off. When the towing partner's engine is running, the patch leaves the trailer's brakes alone. Other vehicle scripts are ignored.

The bounded runtime marker `[ChilaSeda_HorseboxParkingBrake]` reports `applied`, `released`, `skipped`, or `fallback`. Set `TRACE_ENABLED` to `false` in the Lua file after Chila confirms the behavior; set it back to `true` if the issue returns.
