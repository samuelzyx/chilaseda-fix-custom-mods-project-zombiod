# ChilaSeda Fix - Project Zomboid Melee Damage (B42, Vanilla) 0.1.0

The Build 42.22.2 stomp-damage path reads `getWornItem(SHOES)`, casts the result to `Clothing`, then checks for `null`. A non-Clothing item in that slot therefore throws before the existing no-shoes fallback can run.

This local patch filters only reads of the Shoes slot: valid `Clothing` and all other worn-item slots pass through unchanged. A non-Clothing Shoes entry is returned as `null`, so Vanilla uses its existing no-shoes combat fallback. The patch does not remove, move, or modify the stored item.

The bounded diagnostic marker is `[ChilaSeda_MeleeDamageGuard] event=invalid-worn-item`. `TRACE_ENABLED` is on for the initial Jill validation and can be changed after confirmation with `luajava.bindClass("chilaseda.pzfix.meleedamage.ShoesWornItemReadGuard").setTraceEnabled(false)`. To re-enable it if the error returns, pass `true`. At most 32 lines are written per process.

Requires ZombieBuddy 2.3.4 or newer. The patch is packaged in this mod's Java archive; it does not modify the Project Zomboid or Workshop files.
