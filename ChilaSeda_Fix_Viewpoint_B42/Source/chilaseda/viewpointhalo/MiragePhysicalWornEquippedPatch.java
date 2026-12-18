package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.characters.IsoGameCharacter;
import zombie.inventory.InventoryItem;

/** Preserves the equipped classification of physical clothes hidden by Mirage's render snapshot. */
@Patch(className = "zombie.characters.IsoGameCharacter",
        methodName = "isEquippedClothing", warmUp = true)
public final class MiragePhysicalWornEquippedPatch {
    private MiragePhysicalWornEquippedPatch() { }

    @Patch.OnExit
    public static void preservePhysicalClothingClassification(
            @Patch.This IsoGameCharacter character,
            @Patch.Argument(0) InventoryItem item,
            @Patch.Return(readOnly = false) boolean originalResult) {
        if (!originalResult && MiragePhysicalWornWeightBridge.contains(character, item)) {
            originalResult = true;
        }
    }
}
