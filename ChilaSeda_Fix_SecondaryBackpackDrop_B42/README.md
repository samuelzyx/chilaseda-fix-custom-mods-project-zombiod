# ChilaSeda Fix - Secondary Backpack Drop (B42)

Local patch for the handoff of a held backpack during Viewpoint's native inventory actions.
Workshop originals remain untouched.

## Behavior

- Keeps a backpack in the inventory when a one-handed flashlight is equipped in the secondary hand.
- Drops a backpack held in the secondary hand when Viewpoint equips a two-handed weapon or completes
  a heavy-item equip that replaces both hands.
- Leaves other inventory items and non-Viewpoint hand changes alone.

## Dependencies and diagnostics

Requires the existing vanilla timed-action APIs. Loads after Viewpoint when it is active. The trace
`[ChilaSeda_SecondaryBackpackDropFix]` is capped at 24 lines per process and starts enabled for
validation. Disable it after confirmation with
`ChilaSedaSecondaryBackpackDropTraceEnabled = false`.

## Validation

Run `node --test tests/secondary-backpack-drop-contract.test.mjs`. The contract compiles the Lua with
the installed Kahlua compiler and exercises the two-handed, heavy-item, flashlight-preservation, and
non-Viewpoint paths.
