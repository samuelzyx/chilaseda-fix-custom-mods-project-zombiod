package chilaseda.viewpointhalo;

import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Set;

import me.zed_0xff.zombie_buddy.Exposer;
import zombie.characters.IsoGameCharacter;
import zombie.inventory.InventoryItem;

/** Keeps Mirage's detached render snapshot from changing equipped-weight accounting. */
@Exposer.LuaClass(name = "ChilaSedaViewpointMiragePhysicalWornJ")
public final class MiragePhysicalWornWeightBridge {
    private static final Map<IsoGameCharacter, Set<InventoryItem>> TEMPORARY_PHYSICAL_WORN =
            new IdentityHashMap<>();

    private MiragePhysicalWornWeightBridge() { }

    public static synchronized boolean begin(IsoGameCharacter character) {
        if (character == null) return false;
        TEMPORARY_PHYSICAL_WORN.put(character,
                Collections.newSetFromMap(new IdentityHashMap<>()));
        return true;
    }

    public static synchronized boolean add(IsoGameCharacter character, InventoryItem item) {
        Set<InventoryItem> items = TEMPORARY_PHYSICAL_WORN.get(character);
        return items != null && item != null && (items.add(item) || items.contains(item));
    }

    public static synchronized void clear(IsoGameCharacter character) {
        TEMPORARY_PHYSICAL_WORN.remove(character);
    }

    public static synchronized boolean contains(IsoGameCharacter character, InventoryItem item) {
        Set<InventoryItem> items = TEMPORARY_PHYSICAL_WORN.get(character);
        return items != null && items.contains(item);
    }
}
