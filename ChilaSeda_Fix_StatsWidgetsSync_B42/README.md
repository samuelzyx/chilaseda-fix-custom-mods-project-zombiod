# ChilaSeda Fix - Stats Widgets Sync

Local integration patch for the active Jill profile. It leaves both Workshop mods intact.

- `WKCS_UI` draws its zombie total from a persistent independent counter. This patch makes the
  displayed value use `player:getZombieKills()`, the same character statistic shown by the
  character information panel and Survivor Briefing. If that API cannot be read, it delegates
  to WKCS's original getter.
- Survivor Briefing's Cyberpunk look builds its time/date subtitle once. This patch refreshes
  its clock through the look's existing `Card:liveClock()` method whenever the card renders.
- The `48` shown by WKCS is the injury count, not a zombie count. Other WKCS rows represent
  survived time, animal kills, and distance.

The bounded trace marker is `[ChilaSeda_StatsWidgetsSync]`. `TRACE_ENABLED` is enabled for
runtime validation and can be disabled in the Lua file after Chila confirms the result.

## Rollback

Remove `ChilaSeda_Fix_StatsWidgetsSync_B42` from Jill's active and template `mods.txt` files.
No Workshop file or save data is changed by the patch.
