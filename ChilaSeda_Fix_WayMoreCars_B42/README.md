# ChilaSeda Fix - WayMoreCars (B42)

Removes animation channels for 23 helper bones that are not present in the
Project Zomboid character skeleton from the two Chevalier D6 pickup bed entry
animations supplied by WayMoreCars. The FBX model, mesh, bone hierarchy,
deformers, and all other animation channels remain intact.

The patch ships only local replacement assets under `42/media/anims_X/Bob` and
loads after `WayMoreCars`. It does not modify the Workshop installation.

The source FBX files are binary. `tools/sanitize-waymorecars-fbx.mjs` rebuilds
the local copies while preserving the original FBX properties and updating
node offsets and object counts. Run it with source and destination path pairs.

The runtime marker `[ChilaSeda_WayMoreCarsSkeletonFix]` confirms the patch Lua
file loaded. The game `DebugLog` must also be checked for any remaining
`ImportedSkeleton.collectBoneFrames` errors.
