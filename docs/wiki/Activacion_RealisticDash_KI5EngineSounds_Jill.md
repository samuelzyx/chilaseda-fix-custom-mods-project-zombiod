# Realistic Dashboard and KI5 Engine Sounds in Jill

## Change

On 2026-12-22, the Jill profile template and active save `Jill_Valantine_21_12_2026_12PM_V0` were changed to replace `RetroDashboard` (Workshop 3739256322) with `RealisticDash` (Workshop 3635591071), and add `KI5EngineSounds` (Workshop 3826650541). The local battery percentage addon remains enabled with ID `ChilaSeda_RetroDashboardChargeIndicator_B42`; version 1.1.0 now loads after `RealisticDash` and draws battery charge above its `warnBatteryTex` warning indicator. The battery item charge is preferred; vehicle charge is the fallback. KI5 Engine Sounds does not affect battery charge or dashboard rendering.

The installed Realistic Dashboard mod is version 2.0.2 and declares `versionMin=42.0`. The KI5 Engine Sounds mod declares `versionMin=42.21.0`. Steam currently marks the Realistic Dashboard Workshop page removed/incompatible, so keep the installed Workshop files intact and do not overwrite them.

## Local checks

The Kahlua contract `ChilaSeda_RetroDashboardChargeIndicator_B42/tests/realistic-dashboard-charge-indicator-contract.test.mjs` passed 1/1. It checks load order, the installed Realistic Dashboard battery indicator positions, the rendered percentage, charge fallback, and missing-indicator behavior. The mod lists retain `VERSION = 1,`, UTF-8 without BOM, unique required IDs, and `ZeroWeightKeys_B42` as the last entry. Runtime behavior has not yet been confirmed in Jill.

## Files and hashes

Save file:

- Destination: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_21_12_2026_12PM_V0\mods.txt`
- Result SHA-256: `9C8040A4F2ED6739276D4E4014D0651858967B35FE19DED751C1DEB2D8773768`
- Original backup: `backups/2026-12-22_11-03-10-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_12PM_V0/mods.txt`
- Backup SHA-256: `B33ED98369B4633172E5500D69F350FB72AF6FEC37E6BE16BF6495AA48B32503`

Jill template:

- Destination: `kits/Zombicidio_Jill_B42/mods.txt`
- Result SHA-256: `4B84C7F8B608AEA8441379DFE44D9265EE7A3D29212280EEDC62671FA1F009B6`
- Original backup: `backups/2026-12-22_11-03-10-0600/kits/Zombicidio_Jill_B42/mods.txt`
- Backup SHA-256: `A0C5459856A2F2B3A2F33B7244BFA369E74F1783E172B7524A5979623032E17E`

Additional recovery copy made after a partial write attempt, before completing the save edit:

- `backups/2026-12-22_11-06-00-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_12PM_V0/mods.txt`
- SHA-256: `A2FB96FA7D63F72FCF4F401D7C2F8EE165AEC71994B3E56CCFAD6D69100D29EC`

## Rollback

With Project Zomboid closed, restore each original backup over its corresponding destination only if that destination still has the result hash above. If either destination changed later, edit only its mod list: restore `RetroDashboard`, remove `RealisticDash` and `KI5EngineSounds`, and retain all unrelated lines. Recheck UTF-8 without BOM, literal `VERSION = 1,` at byte zero, unique IDs, and final `ZeroWeightKeys_B42`. To roll back only the dashboard while retaining KI5 sounds, restore `RetroDashboard`, remove `RealisticDash`, and remove `KI5EngineSounds` only if Chila no longer wants it; restore the addon mod.info and Lua from version control to return the percentage addon to its old dependency.

## Runtime check

After a full restart (not Lua Reload), check the dashboard and percent on more than one vehicle, and check the percentage at low, medium, and high battery charge. Confirm a missing vehicle battery uses the vehicle charge fallback. Check sound on more than one KI5 vehicle. Review `console.txt` and `DebugLog.txt` for Lua errors.