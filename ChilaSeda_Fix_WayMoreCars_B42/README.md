# ChilaSeda Fix - WayMoreCars (B42)

Removes 23 helper-bone model nodes and their animation channels because those
bones are not present in the Project Zomboid character skeleton. This applies
to the two Chevalier D6 pickup bed entry animations supplied by WayMoreCars.
The mesh, supported skeleton, deformers, and all other animation channels
remain intact.

The patch ships only local replacement assets under `42/media/anims_X/Bob` and
loads after `WayMoreCars`. It does not modify the Workshop installation.

It also wraps vanilla `forageSystem.processEntries` without changing valid
entries. If an entry has a missing or nonnumeric zone/month/weather/time value,
the wrapper copies that entry, gives the invalid zone/month weight zero, and
neutralizes invalid modifiers for that entry so the rebusqueda can continue.
The bounded marker `[ChilaSeda_WayMoreCarsForageGuard]` identifies the zone,
forage entry, invalid fields, and fallback. This keeps the original definition
tables untouched while recording which data caused the fallback.

The source FBX files are binary. `tools/sanitize-waymorecars-fbx.mjs` rebuilds
the local copies while preserving the original FBX properties and updating
node offsets and object counts. Run it with source and destination path pairs.

The runtime markers `[ChilaSeda_WayMoreCarsSkeletonFix]` and
`[ChilaSeda_WayMoreCarsForageGuard]` confirm the patch Lua files loaded. The
game `DebugLog` must also be checked for any remaining
`ImportedSkeleton.collectBoneFrames` errors or forage-guard fallback markers.
