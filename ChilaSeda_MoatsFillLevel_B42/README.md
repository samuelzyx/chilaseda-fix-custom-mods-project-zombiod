# ChilaSeda - Moats Fill Level (B42) 0.1.5

## Changes in 0.1.5

- Make the status row identify an unfinished Moats trench explicitly (`Zanja Moats`) and enable bounded search traces that distinguish a detected trench from no matching trench on the selected and cardinally adjacent tiles.

## Changes in 0.1.4

- Show the fill amount for Moats tiles on the tile itself and on a cardinally adjacent water-source tile. The latter is the square where vanilla exposes the `Beber` action; each nearby unfinished trench is identified by coordinates so multiple trenches remain distinguishable.

## Changes in 0.1.3

- Attach the informational fill row to the original Viewpoint interaction target so its collector keeps the row when the Moats tile is a different object on the same square. The bounded trace reports which target path was used.

Adds a read-only water status entry to Viewpoint's world interaction list when the selected square contains an unfinished Moats tile. The entry shows the synchronized fluid amount, capacity, percentage, and the amount still needed for the tile to become normal water. Hovering the entry explains the conversion and repeats the measured values.

The displayed amount comes from the tile's fluid container (with Moats mod data as a fallback); capacity comes from the tile's saved `waterMax`, then the vanilla large rain-collector capacity used by Moats when the tile is created. The row is labeled `Zanja Moats` so it is distinguishable from a natural water source, and its tooltip states that the object is an unfinished Moats trench. It does not estimate progress from elapsed time. Once Moats converts the filled tile into vanilla water, the Moats sprite is gone and this status entry stops appearing.

Before Viewpoint calls the native world-object fetch, the patch removes entries whose sprite or sprite name is missing. The native fetch calls `spriteName.equals(...)` and crashes on those malformed entries; valid objects are preserved, and the original list is not mutated. The read-only fill status can still be built from the Moats floor when an invalid world-object entry is skipped.

The patch loads after `MoatsB42`, `Viewpoint`, and `ChilaSeda_Fix_Viewpoint_B42`. It leaves Workshop files untouched. A bounded `[ChilaSeda_MoatsFillLevel]` trace records hook installation, detected status display, no-trench searches by square, invalid-sprite filtering, and data/API fallbacks during Jill validation.
