# ChilaSeda Fix - Combat Text detects Cheval de Frise damage (B42)

This local compatibility patch connects Cheval de Frise damage to the tracking behavior expected by Workshop Combat Text. Combat Text normally starts tracking a zombie after a player weapon hit. This patch records a nearby zombie's health before it reaches a Cheval and starts Combat Text's existing health bar and floating-damage path when its health drops on contact. That includes the first Cheval hit without a prior player attack.

The patch depends on `CombatText` and `ChevalDeFriseFix`, loads after both, and does not modify either Workshop folder. Its bounded runtime marker is `[ChilaSeda_CombatTextChevalDamage]`; it reports `result=ready`, then `result=tracked` when an environmental hit starts tracking, or a bounded fallback reason. Keep `TRACE_ENABLED = true` for Jill validation; set it to `false` after Chila confirms the behavior.

Local validation uses a Kahlua contract that establishes a nearby health baseline, moves the zombie into Cheval contact without a player attack, and verifies the first environmental damage starts the normal display path. It also checks unrelated damage, display distance, and existing player-hit tracking. Runtime confirmation still needs Jill.
