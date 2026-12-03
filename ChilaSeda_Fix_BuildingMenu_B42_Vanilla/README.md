# ChilaSeda Fix - Building Menu Refresh and Recent Recipes (B42)

This local patch targets the vanilla building menu and does not replace Workshop files.

- After the player moves and the building panel refreshes, force the vanilla container update to repopulate recipe inputs and recalculate whether the selected recipe can be built.
- Open the recipe list sorted by vanilla `LastUsed`, putting the most recently used recipes first.

The bounded runtime trace uses `[ChilaSeda_BuildingMenuFix]` and can be disabled by setting `TRACE_ENABLED = false` in `ChilaSeda_BuildingMenuFix.lua` after in-game confirmation. It logs the refresh path and whether recent sorting applied or fell back to vanilla.

## Validation

Run `node --test ChilaSeda_Fix_BuildingMenu_B42_Vanilla/tests/building-menu-contract.test.mjs`. In Jill, move away from and back to a construction-material area while keeping the recipe selected; confirm the requirements and Build button refresh without reopening or pressing Build. Reopen Edificio and confirm recently used recipes appear first.
