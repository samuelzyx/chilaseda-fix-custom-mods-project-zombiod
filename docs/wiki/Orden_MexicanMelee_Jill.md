# Jill mod order: Mexican Melee

## Change

On 2026-12-16, `MexicanMeleeAncientWepons` (Workshop) was moved before the local mods in the active Jill save profile. Its local compatibility patch remains after the Workshop mod. This keeps Workshop entries ahead of local mods and preserves `ZeroWeightKeys_B42` as the final mod.

## Target and verification

- Save profile: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_16_12_2026_6PM\mods.txt`
- Installed target profile uses Project Zomboid 42.23.0 (Steam).
- Encoding: UTF-8 without BOM; first bytes decode to `VERSION = 1,`.
- Backup: `backups/2026-12-16_19-37-54-0600/Saves/Sandbox/Jill_Valantine_16_12_2026_6PM/mods.txt`
- Backup SHA-256: `60876ADCDA6DA8CEB90E8707AF31F4657BD6C7972B5F03C0D2947ACEB90E0B46`
- Result SHA-256: `388B65D3B5C921E720BF461CF7B75D3CCE92A50236B042DDBAEC71EFE562C612`
- Workshop ID `MexicanMeleeAncientWepons` appears before the first local `ChilaSeda_` entry; `ChilaSeda_MexicanMeleeAncientWepons_B42` remains after its Workshop source; IDs are unique; `ZeroWeightKeys_B42` is last.

## Rollback

With Project Zomboid closed, restore the backup over the target only if the target has not changed since this edit. Otherwise, move only `MexicanMeleeAncientWepons` back to its previous position directly before `ChilaSeda_MexicanMeleeAncientWepons_B42`. Keep UTF-8 without BOM, `VERSION = 1,`, unique IDs, and `ZeroWeightKeys_B42` last.

## Mexican Ancient Armory GUI translations (2026-12-21)

The Spanish translation mod now covers the Mexican Ancient Armory Workshop source and local B42 adapter. `ChilaSeda_Translations_ES_B42` 1.5.21 loads after both `MexicanMeleeAncientWepons` (Workshop 2861943662) and `ChilaSeda_MexicanMeleeAncientWepons_B42` 0.1.14. In the Jill template and active save, the translation ID is after the local adapter and before `ZeroWeightKeys_B42`. Both lists have UTF-8 without BOM, start with `VERSION = 1,`, contain unique IDs, and retain `ZeroWeightKeys_B42` last.

- Active save: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_21_12_2026_11PM\mods.txt`
- Save backup: `backups/2026-12-21_13-21-19-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_11PM/mods.txt`
- Previous save SHA-256: `CC5416D3EE7481D76442B2D9F922B0DBBA6939A06ADAB772E1342072B0FF7FCA`
- Updated save SHA-256: `5DAF91E52C6F8E0DF428C665ACD59DB5BAF9EB2722607A17483CA91B688C6226`
- Template: `kits/Zombicidio_Jill_B42/mods.txt`
- Template backup: `backups/2026-12-21_13-21-19-0600/kits/Zombicidio_Jill_B42/mods.txt`
- Previous template SHA-256: `AB7CBFFB2427CE0C6FB327A4B661B81BB171D4CA90729D67EEA79A7ED1E5F749`
- Updated template SHA-256: `E8272C0412542FC841429E5EBB073DBE1A45F2BC5137BB98C329366D354AF0C6`

To roll back with Project Zomboid closed, restore each backup over its matching target only if that target has not changed since this edit. If it has changed, move only the `ChilaSeda_Translations_ES_B42` entry back to its previous position and preserve any later local-mod entries. Recheck UTF-8 without BOM, the `VERSION = 1,` header, unique IDs, translation-after-addon ordering, and `ZeroWeightKeys_B42` last.
