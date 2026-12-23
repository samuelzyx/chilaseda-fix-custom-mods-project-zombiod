# Mexican Ancient Armory - B42 and Viewpoint compatibility

## Version 0.1.16

- Gives the Tecpal knife Build 42's namespaced cut-plant, sharp-knife, butcher-animal, and sharpenable tags so vanilla plant cutting, carving recipes, butchering, and sharpening recognize it.
- Adds vanilla belt and webbing attachment transforms to the Tecpal model. Its existing floor and hand transforms stay unchanged; the model retains the original Workshop mesh and texture.

## Version 0.1.15

- Matches melee hit-bone collision lengths to their Build 42 vanilla equivalents: the two stone bats use the Baseball Bat length, and the Cuauhololli uses the large-club length. The test checks all 16 weapon lengths against vanilla peers and preserves the original B41 ranges, hit arcs, hit counts, animations, and hand/back attachment categories. B42 `CombatManager.DoSwingCollisionBoneCheck` samples the weapon path using `weaponLength + 0.5`.
- Confirms Viewpoint's gear preview binds the actual player through vanilla `ISUI3DModel`, so its equipped weapon rendering uses these B42 model scripts and attachments. The existing test checks the B41 mesh/texture identity, every hand/world attachment, and all ten mesh-axis corrections.

## Version 0.1.14

- Matches the Copper Axe's normal and head condition wear values to Build 42's `Base.Axe`: condition 13, one-in-35 normal wear, and a 1.5 head-condition wear multiplier. It does not use `OnBreak.FireAxe`, which would replace a copper weapon with Fire Axe parts.

- Preserves B42 vanilla zombie attached-weapon outfit tables while adding the Mexican Ancient distributions. Fixes invalid right-leg blood locations and replaces missing custom definition references with installed vanilla definitions. The focused contract loads vanilla weapon distributions first, verifies outfit tables and checks the installer output against the local media copy. Runtime corpse placement still needs Jill confirmation.

## Version 0.1.13

- Reinstalls Build 42's five-argument forage action constructor and pickup animation at game boot, after all client mods load. The Workshop's B41 constructor no longer turns B42 forage clicks into actions with a null character, so native right-click pickup and Viewpoint forage pickup can reach the normal inventory transfer path.

## Version 0.1.12

- Adds Build 42's native sharpening tag and vanilla starting sharpness to the 11 edged weapons, axes, and spears that have a cutting edge. They can use the normal whetstone, file, and grindstone recipes and weapon-sharpen keybind. Blunt clubs and bats remain ineligible.
- Migrates all 16 weapon categories to Build 42's namespaced categories, fixes a malformed critical-chance value on the Guerrero's club, and audits the combat animation, damage, and range data with the installed B42 parser.
- Restores the vanilla `WeaponSprite` path for dropped weapons. B42's vanilla spears and melee weapons use their model's `world` attachment and do not set `WorldStaticModel`; the latter had been added to these weapons by the bridge and could render a floor item with the wrong orientation.
- Normalizes the longitudinal axis of every weapon mesh to the positive-Y basis used by B42's vanilla weapon models. Nine additional meshes now have tracked local root corrections alongside the Teputzopilli correction; the other six already use that basis. Both `world` and `Bip01_Prop2` attachments use the corrected mesh basis.

This local addon supports Build 42.22 through 42.23 and bridges the B41-only Workshop mod `MexicanMeleeAncientWepons` to B42's foraging, weapon, and melee systems. It contains ten tracked weapon-mesh axis corrections and B42 weapon-script compatibility changes; all other Workshop source, textures, meshes, and assets remain in the subscribed mod.

## What it changes

- Uses B42's forage tables as aliases for the legacy globals expected by the Workshop mod. The copied forage definitions also establish these aliases locally if load order differs.
- Reinstalls B42's `ISForageAction` constructor/start after Workshop client scripts load and removes the legacy `forage` method. This protects vanilla right-click pickup and Viewpoint pickup even when the Workshop entry precedes the local compatibility addon in the active `mods.txt`.
- Makes the copied legacy foraging definitions establish those B42 aliases themselves and safely skip optional B41 default-item hand tables when the B42 defaults are not initialized yet. This prevents the load-order `defaultItemDef` exception.
- Converts the legacy `zoneChance` field and the old `Nav` zone name before B42 builds its forage definitions.
- Restores B42's native client `ISForageAction.new` and `start` after the Workshop mod replaces them with B41 signatures, and removes the B41-only `forage` method. B42's `perform` and `complete` remain native, including its normal found-item halo.
- Declares `loadModBefore=MexicanMeleeAncientWepons` using the B42 mod ID so the addon captures the native constructor before the Workshop script replaces it; the constructor contract verifies that a restored forage action retains the player character.
- Aliases the B41 loot distribution key `BedroomSideTable` to B42's `BedroomSidetable` inside the copied Workshop script before its first insertion, so it remains safe even when the B42 bridge loads later.
- Replaces the B41 `recipe` block with 12 B42 `craftRecipe` definitions. The recipe IDs match the Codice's `TeachedRecipes` list, including the previously mismatched Macuahuitl name; duplicate Xnut definitions are collapsed to one.
- Converts all 16 legacy `Type = Weapon` definitions to Build 42's `ItemType = base:weapon`, and uses B42's namespaced weapon categories. The contract checks each weapon's category, attack animation, damage interval, and range interval. The Workshop's balance values remain in the tracked local weapon-script overlay except for the corrected malformed `CriticalChance` value.
- Converts the 2 material items, the Codice, and all 18 wearable items to B42 `ItemType` values. The local contract checks every wearable XML model and texture path and verifies its GUID registration.
- Gives all 18 dropped clothing items explicit, valid ground-model bindings. Adds missing mask models, points the Tlacochcalcatl helmet at its installed mesh, removes a duplicate model definition, and validates every model/texture file.
- Fixes outfit metadata used by zombie spawns: `Guerrero_tlacochcalcatl` now has matching case across spawn, hair, and clothing definitions, the two outfit GUIDs are unique, and all outfit item GUIDs resolve.
- Corrects eight stale loot references to the undefined `mazoquahololli` ID to the existing, modeled `cuauhololli` item. The installer checks the exact source count and rejects any leftover stale ID.
- Removes the Codice's dangling `WorldStaticModel=revista3d` entry because the Workshop ships no mesh or model definition for it; the magazine uses its regular item icon on the floor.
- Converts all 12 B41 repair blocks to B42 `Require =` and `Fixer =` syntax with fully-qualified module item types. The focused contract instantiates B42 `Fixing` objects and verifies each required weapon and repair material resolves to a local item definition.
- Restores the missing `world` and `Bip01_Prop2` attachment transforms on all 16 weapon models, using matching Build 42 vanilla weapon-model transforms. Model IDs match each item's `WeaponSprite`; dropped weapons use that same model's native `world` attachment, as vanilla melee weapons do.
- Normalizes the local frame basis for every mesh whose longitudinal axis pointed opposite to B42's vanilla weapon basis. This covers the Teputzopilli, both Macuahuitl models, the obsidian and silex bats, the Tzilacatzin, the flint axe, the Tecpal knife, the obsidian axe, and Xnut. The contract checks the exact root matrix and verifies all ten corrected files are copied into the local media mirror. The Workshop assets stay untouched.
- Workshop loot entries, clothing/outfit assets, textures, and meshes remain supplied by the original subscribed mod. Local overlays are tracked in this addon; the Workshop originals stay untouched.

## Load order

The Workshop item has only a root `mod.info`, which B42 does not scan. `MexicanMeleeAncientWepons_B42Shim` supplies versioned `42/mod.info` with the original ID and a local `common/media` mirror. B42.23 rejects the old external junction because it escapes the mod folder. Run `MexicanMeleeAncientWepons_B42Shim/Install-MediaCopy.ps1` after a Workshop update or fresh checkout; it copies the Workshop media locally, overlays the tracked B42 recipes and weapon weights, and applies checked compatibility edits to the two legacy Lua files without changing Workshop files. The separate compatibility addon reinstalls B42's forage action at `OnGameBoot`, after Workshop Lua has loaded, so its behavior does not depend on `loadModBefore` changing the active list order.

Activate Workshop ID `2861943662` / mod ID `MexicanMeleeAncientWepons`, Project Viewpoint, ZombieBuddy, this bridge, and the local shim. The bridge requires Viewpoint and ZombieBuddy and loads after both. The Lua compatibility edits are also applied directly to the local shim copy, so their correctness does not depend on the bridge's scripts loading before the Workshop files.

## Traces

The bounded `[ChilaSeda_MexicanMeleeAncientWepons_B42]` trace is enabled for Jill validation and capped at 40 messages per Lua file per load. The weapon audit reports each item's resolved `WeaponSprite`, mesh and texture, and its `world`/hand attachments; missing script or attachment bindings get explicit fallback markers. The server distribution audit reports `zombie attached-weapon audit result=ready vanilla=Bandit_Early/Mid/Late custom=6 entries=11` when vanilla Bandit stages survive and every custom zombie outfit list is dense; otherwise it emits a `zombie attached-weapon audit fallback=...` marker. After Chila confirms the fixes, turn it off by setting `ChilaSedaMexicanArmoryB42TraceEnabled = false` at the top of `42/media/lua/shared/Foraging/ChilaSedaMexicanArmoryB42.lua`. Other markers report bootstrap, zone normalization, action restoration, loot-key aliasing, and explicit fallback conditions.

## Limits and validation

The focused contract compiles the B42 bridge, parses all copied scripts and XML, compiles the copied Lua with Kahlua, checks every weapon's category/combat data and model/texture binding, compares hit-bone collision length to the vanilla peer, verifies all ten corrected weapon-mesh axes and their installed mirror copies, checks clothing model/texture/GUID references, and loads each converted repair definition with the installed B42 API. The trace includes `weapon collision result=ready item=... weaponLength=... maxRange=... minAngle=...` for each weapon or an explicit fallback. Held/world rendering and attacks still need one full Jill load and in-game confirmation. Manifests support B42.22 through 42.23. Check Error Magnifier, `console.txt`, `DebugLog.txt`, and the trace marker after that load.
