# Mexican Ancient Armory B42 layout shim

## Version 0.1.8

- Carries the Tecpal knife's B42 plant-cutting, sharp-knife, butchering, and sharpening tags, plus vanilla belt/webbing display transforms. Refresh with `Install-MediaCopy.ps1` after updating the local armory files.

## Version 0.1.7

- Adds explicit Build 42 hit-bone collision lengths to the two stone bats and Cuauhololli, matched to vanilla Baseball Bat and large-club equivalents. Refresh with `Install-MediaCopy.ps1` after updating the local armory files.

## Version 0.1.6

- Carries the Copper Axe durability parity update from the compatibility addon. Refresh with `Install-MediaCopy.ps1` after updating the local armory files.

## Version 0.1.5

- Carries the B42 sharpening support added by the local armory overlay. The Workshop files remain untouched; run `Install-MediaCopy.ps1` to refresh the shim's owned media copy.
- Copies the armory overlay's ten normalized weapon meshes into the shim, alongside the corrected B42 categories/combat data and native `WeaponSprite` floor rendering.

The subscribed Workshop item `2861943662` has only a Build 41 root `mod.info` and root `media/`. Build 42 scans `42/mod.info` or `common/mod.info`, so it does not discover the Workshop ID by itself.

This local shim supports Build 42.22 through 42.23 and supplies `42/mod.info` with the original ID `MexicanMeleeAncientWepons`. B42.23 rejects directory junctions that point outside a mod folder, so `common/media` is a local mirror of the subscribed Workshop media, not a link. `Install-MediaCopy.ps1` refreshes the mirror and overlays the tracked B42 recipes, repair definitions, weapon definitions, clothing item definitions, outfit metadata, model bindings, and ten corrected weapon meshes. It also adapts B41 Lua assumptions that failed on B42.23: foraging defaults may be absent when legacy definitions run, B42 renamed `BedroomSideTable` to `BedroomSidetable`, and the loot table referenced a weapon ID that no longer exists. The installer checks source markers and changes only this local mirror; the original Workshop files remain untouched. The old `Install-MediaLink.ps1` name remains as a wrapper. Keep `ChilaSeda_MexicanMeleeAncientWepons_B42` enabled as well for its B42 action and distribution compatibility.

## Install or refresh the local media copy

Run `Install-MediaCopy.ps1` from this folder after a Workshop update or a fresh checkout. It resolves the Workshop item by exact mod ID, copies its `media` into a staged directory under this shim, overlays the B42-compatible tracked scripts and ten local weapon meshes, verifies each copied file, and swaps it into `common/media`. It removes a previous junction only when that junction points to this exact Workshop media path. It only replaces an existing local copy when its ownership marker matches this mod. The script never writes to the Workshop source.

After the copy exists, fully restart Project Zomboid and load Jill. Validate that the game recognizes the original ID, reads all Lua without a `leaves the folder` error or `defaultItemDef`/`BedroomSideTable` errors, loads the 12 recipes taught by the Codice, and exposes Obsidiana/Silex foraging. The first-person and third-person models still need runtime checking.
