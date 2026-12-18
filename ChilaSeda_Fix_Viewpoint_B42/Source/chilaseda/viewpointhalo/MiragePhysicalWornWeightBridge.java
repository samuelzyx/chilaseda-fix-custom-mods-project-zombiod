package chilaseda.viewpointhalo;

import java.util.Collections;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Set;

import me.zed_0xff.zombie_buddy.Exposer;
import zombie.characters.IsoGameCharacter;
import zombie.inventory.InventoryItem;

/** Keeps Mirage's detached render snapshot from changing equipped-weight accounting. */
@Exposer.LuaClass(name = "ChilaSedaViewpointMiragePhysicalWornJ")
public final class MiragePhysicalWornWeightBridge {
    private static final Map<IsoGameCharacter, Set<Integer>> TEMPORARY_PHYSICAL_WORN_IDS =
            new IdentityHashMap<>();
    private static final Map<IsoGameCharacter, Set<InventoryItem>>
            TEMPORARY_UNASSIGNED_PHYSICAL_WORN = new IdentityHashMap<>();

    private MiragePhysicalWornWeightBridge() { }

    public static synchronized boolean begin(IsoGameCharacter character) {
        if (character == null) return false;
        TEMPORARY_PHYSICAL_WORN_IDS.put(character, new HashSet<>());
        TEMPORARY_UNASSIGNED_PHYSICAL_WORN.remove(character);
        return true;
    }

    public static synchronized boolean add(IsoGameCharacter character, InventoryItem item) {
        if (character == null || item == null) return false;
        Set<Integer> itemIds = TEMPORARY_PHYSICAL_WORN_IDS.get(character);
        Set<InventoryItem> unassignedItems =
                TEMPORARY_UNASSIGNED_PHYSICAL_WORN.get(character);
        if (itemIds == null) return false;
        int itemId = item.getID();
        if (itemId > 0) return itemIds.add(itemId) || itemIds.contains(itemId);
        if (unassignedItems == null) {
            unassignedItems = Collections.newSetFromMap(new IdentityHashMap<>());
            TEMPORARY_UNASSIGNED_PHYSICAL_WORN.put(character, unassignedItems);
        }
        return unassignedItems.add(item) || unassignedItems.contains(item);
    }

    public static synchronized void clear(IsoGameCharacter character) {
        TEMPORARY_PHYSICAL_WORN_IDS.remove(character);
        TEMPORARY_UNASSIGNED_PHYSICAL_WORN.remove(character);
    }

    public static synchronized boolean contains(IsoGameCharacter character, InventoryItem item) {
        if (character == null || item == null) return false;
        Set<Integer> itemIds = TEMPORARY_PHYSICAL_WORN_IDS.get(character);
        Set<InventoryItem> unassignedItems =
                TEMPORARY_UNASSIGNED_PHYSICAL_WORN.get(character);
        if (itemIds == null) return false;
        int itemId = item.getID();
        return itemId > 0 ? itemIds.contains(itemId)
                : unassignedItems != null && unassignedItems.contains(item);
    }
}
