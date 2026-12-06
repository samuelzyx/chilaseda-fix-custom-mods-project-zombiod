package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.characters.IsoGameCharacter;
import zombie.inventory.InventoryItem;

/** Preserves the equipped classification of physical clothes hidden by Mirage's render snapshot. */
@Patch(className = "zombie.characters.IsoGameCharacter",
        methodName = "isEquippedClothing", warmUp = true)
public final class MiragePhysicalWornEquippedPatch {
    private MiragePhysicalWornEquippedPatch() { }

    @Patch.OnEnter(skipOn = true)
    public static boolean countPhysicalClothingDuringMirageRender(
            @Patch.This IsoGameCharacter character,
            @Patch.Argument(0) InventoryItem item) {
        return MiragePhysicalWornWeightBridge.contains(character, item);
    }
}
