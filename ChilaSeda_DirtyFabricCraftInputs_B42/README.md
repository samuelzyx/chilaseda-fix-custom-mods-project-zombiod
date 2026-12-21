# ChilaSeda - Dirty Fabric Craft Inputs (B42)

Adds `Base.RippedSheetsDirty` as an alternative for non-hygiene fabric inputs in selected KnoxPacks and Terzi Masasi recipes. Recipe inputs are rebuilt from their loaded source lines so quantities, tools, flags, and other ingredients remain intact.

The disinfecting rag and sterile medical recipes are intentionally excluded. The patch runs after the source mods at `OnGameBoot`, reports bounded recipe-level results, and restores the captured input lines if a recipe reload fails.

## Local verification

Use `node --test tests/dirty-fabric-inputs-contract.test.mjs` from the workspace root. Runtime traces begin with `[ChilaSeda_DirtyFabricCraftInputs]`.
