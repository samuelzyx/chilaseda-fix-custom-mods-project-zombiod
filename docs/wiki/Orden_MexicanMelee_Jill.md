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
