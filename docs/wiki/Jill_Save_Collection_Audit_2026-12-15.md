# Jill save mod profile and Workshop collection audit

Date: 2026-12-15 17:40:24 -06:00
Current save: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_15_12_2026_5PM\mods.txt`
Game target: Project Zomboid Build 42.23; Viewpoint 0.1.7.1.

## Profile changes

The active save was updated with these Workshop Mod IDs:

| Workshop ID | Mod ID | Reason/source |
|---|---|---|
| 3851705649 | `AlcoholPlus` | Requested by Chila. Installed `mod.info` declares `versionMin=42.0.0`. Optional lore toggles remain disabled. |
| 3814371646 | `TrueCigarettes` | Requested by Chila. Installed `mod.info` declares `versionMin=42.13`. Optional `TrueCigarettesLighters` remains disabled. |
| 3818605173 | `DGVPosters` | Requested by Chila. Installed `mod.info` declares `versionMin=42.13`; package description requires Viewpoint and ZombieBuddy, both already active. Steam page displays removed/incompatible notices; this is not runtime validation. |
| 3546314080 | `Waterpipes` | Required by active local patch `ChilaSeda_Fix_Water_Pipes_ModData_B42_3546314080` (`require=Waterpipes`, `loadModAfter=Waterpipes`). Installed package has a 42.20 variant. |
| 3773911887 | `ThisIsYourLife` | Required by active local patch `ChilaSeda_TIYLReadOpensJournal_B42` (`require=ThisIsYourLife`). Installed package declares `versionMin=42.21.0`. |

The optional Alcohol+ lore add-ons and True Cigarettes lighter add-on were not enabled. Local mods remain after Workshop mods, `ZeroWeightKeys_B42` remains last, and `mods.txt` remains UTF-8 without BOM with the literal `VERSION = 1,` header.

Final save SHA-256: `0A3FE82809BC071E633AAA0A38CA5485B6612BC5D41A9A2CAEC16E3B84F89EB3`. The edit initially targeted the 1PM save path. During final verification, that folder was no longer present; the current 5PM save has this exact same SHA-256 and contains all five added IDs. The backups preserve the original 1PM relative path.

## Backups and rollback

- Before adding the three requested mods: `C:\Users\zyxsa\Zomboid\mods\backups\2026-12-15_17-32-30-0600\Saves\Sandbox\Jill_Valantine_15_12_2026_1PM\mods.txt`; SHA-256 `08BBFB01196C1402019180B4951D6E33C58EDC7A9AB27BB0A464B0500663A00B`.
- Before adding the two required dependencies: `C:\Users\zyxsa\Zomboid\mods\backups\2026-12-15_17-38-29-0600\Saves\Sandbox\Jill_Valantine_15_12_2026_1PM\mods.txt`; SHA-256 `2D055BC7A00C83B213C943507A00F821CF652B408F177A13A0F01F5AC28DCB32`.
- To undo only Waterpipes and ThisIsYourLife, close PZ and restore the second backup. To undo all five additions, close PZ and restore the first backup. Recheck the header, BOM, IDs, local-mod ordering, and `ZeroWeightKeys_B42` position after restoring.

## Collection comparison

Steam collection `3812814868` contains 139 items. None of the three requested items is in it. If the collection is intended to reproduce the active save, add these 21 active Workshop items that are absent from the collection:

- Alcohol+ (`3851705649`), True Cigarettes (`3814371646`), Any Wall Posters 3D (`3818605173`).
- Homemade Things (`3391325510`), Get Up Quick (`3444943638`), TwisTonFire - Outside Freezer (`3566244478`), TwisTonFire - Map Improvements (`3627539752`), My Spiffo (`3662138083`), Cheval de Frise Fix (`3698715963`), It is of interest to me! (`3796373365`), Survivor Briefing (`3808944882`), Viewpoint - Visible Loot (`3818189653`), Viewpoint - 3D RVs (`3820158673`), ground attack for small animals (`3821366883`), View3dfix (`3824199038`), DeadWorks Vehicle Framework (`3825724093`), Texture Fix (Viewpoint) (`3842155294`), Grappling Hook (`3842199842`), Camping & Hiking Expanded (`3849842429`), KINETICS - Parkour (`3849888641`), Anvil Case (`3849938931`).

The active Viewpoint - 3D RVs item depends on DeadWorks Vehicle Framework; both are absent from the collection. Do not remove active mods just because the collection omits them.

Ten collection items have no active Workshop Mod ID in this save: LiveWire (`3821807453`), Map Symbol Size Slider (`2734705913`), NeatUI - Grid Inventory (`3818729237`), Project Viewpoint: KK's Shelves in 3D (`3815931973`), Ros's Radical Animal Remaster (`3819478254`), 3d Blood VFX for Viewpoint (`3811472160`), Project Reflections (`3835034413`), Project Viewpoint: General Mod Map Fix (`3813929757`), Viewpoint - Crop Visibility Fix (`3812659173`), and Viewpoint - Right Click Fix (`3819018807`). The shelves are represented in the save by the local fork `ChilaSeda_ProjectViewpointShelves_B42_23`; do not enable both versions without a reason. Some collection entries are retained as paused candidates. The local pause inventory has stale status rows for General Mod Map Fix and Crop Visibility Fix; the active save file is the source of truth for this comparison.

This audit does not edit the public Steam collection. It compares collection child IDs from Steam's `GetCollectionDetails` API with Mod IDs parsed from installed Workshop `mod.info` files and the active save's `mods.txt`.
