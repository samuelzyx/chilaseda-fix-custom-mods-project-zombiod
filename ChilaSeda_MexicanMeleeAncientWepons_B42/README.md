# Mexican Ancient Armory - B42 and Viewpoint compatibility

This local addon bridges the B41-only Workshop mod `MexicanMeleeAncientWepons` to the B42 foraging API. It does not contain Workshop source, textures, meshes, or other assets.

## What it changes

- Uses B42's forage tables as aliases for the legacy globals expected by the Workshop mod before its Lua files load.
- Converts the legacy `zoneChance` field and the old `Nav` zone name before B42 builds its forage definitions.
- Restores B42's native client `ISForageAction.new` and `start` after the Workshop mod replaces them with B41 signatures, and removes the B41-only `forage` method. B42's `perform` and `complete` remain native, including its normal found-item halo.
- The Workshop weapon definitions, loot entries, recipes, clothing, textures, and meshes remain supplied by the original subscribed mod.

## Load order

Activate the Workshop ID `2861943662` / mod ID `MexicanMeleeAncientWepons`, Project Viewpoint, ZombieBuddy, and this addon. The local addon requires Viewpoint and ZombieBuddy, loads after both, and declares `loadModBefore=MexicanMeleeAncientWepons` so its B42 bootstrap runs before the B41 Lua file. Keep the local addon with Jill's other local mods at the end of `mods.txt`; `loadModBefore` determines runtime script order.

## Traces

The bounded `[ChilaSeda_MexicanMeleeAncientWepons_B42]` trace is off by default and capped at 24 messages per Lua file per load. To enable it for diagnosis, set `ChilaSedaMexicanArmoryB42TraceEnabled = true` at the top of `42/media/lua/shared/Foraging/ChilaSedaMexicanArmoryB42.lua`. The markers report bootstrap, zone normalization, action restoration, and explicit fallback conditions.

## Limits and validation

The bridge covers the confirmed B41/B42 foraging API mismatch. B42 item loading, loot generation, clothing rendering, and first-person weapon meshes still need a full Jill load and in-game confirmation. Check Error Magnifier, `console.txt`, `DebugLog.txt`, and the trace marker after that load.
