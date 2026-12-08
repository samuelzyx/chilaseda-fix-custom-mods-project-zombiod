# Mexican Ancient Armory - B42 and Viewpoint compatibility

This local addon bridges the B41-only Workshop mod `MexicanMeleeAncientWepons` to the B42 foraging API. It does not contain Workshop source, textures, meshes, or other assets.

## What it changes

- Uses B42's forage tables as aliases for the legacy globals expected by the Workshop mod before its Lua files load.
- Converts the legacy `zoneChance` field and the old `Nav` zone name before B42 builds its forage definitions.
- Restores B42's native client `ISForageAction.new` and `start` after the Workshop mod replaces them with B41 signatures, and removes the B41-only `forage` method. B42's `perform` and `complete` remain native, including its normal found-item halo.
- Aliases the B41 loot distribution key `BedroomSideTable` to B42's `BedroomSidetable` before the Workshop server distribution script loads.
- The Workshop weapon definitions, loot entries, recipes, clothing, textures, and meshes remain supplied by the original subscribed mod.

## Load order

The Workshop item has only a root `mod.info`, which B42 does not scan. `MexicanMeleeAncientWepons_B42Shim` supplies versioned `42/mod.info` with the original ID and links its `common/media` to the installed Workshop media folder without copying or editing Workshop files. Run the shim's `Install-MediaLink.ps1` once if the junction is missing.

Activate Workshop ID `2861943662` / mod ID `MexicanMeleeAncientWepons`, Project Viewpoint, ZombieBuddy, this bridge, and the local shim. The bridge requires Viewpoint and ZombieBuddy, loads after both, and declares `loadModBefore=MexicanMeleeAncientWepons` so it runs before the shim's linked Workshop Lua. Keep the local bridge at the end of Jill's local mods in `mods.txt`; `loadModBefore` determines runtime script order.

## Traces

The bounded `[ChilaSeda_MexicanMeleeAncientWepons_B42]` trace is off by default and capped at 24 messages per Lua file per load. To enable it for diagnosis, set `ChilaSedaMexicanArmoryB42TraceEnabled = true` at the top of `42/media/lua/shared/Foraging/ChilaSedaMexicanArmoryB42.lua`. The markers report bootstrap, zone normalization, action restoration, loot-key aliasing, and explicit fallback conditions.

## Limits and validation

The bridge covers confirmed B41/B42 foraging and loot-key mismatches. B42 item loading, loot generation, clothing rendering, and first-person weapon meshes still need a full Jill load and in-game confirmation. The contract compares Java method visibility/signatures against the installed B42 JAR and checks the Workshop action and loot calls against B42 Lua. Check Error Magnifier, `console.txt`, `DebugLog.txt`, and the trace marker after that load.
