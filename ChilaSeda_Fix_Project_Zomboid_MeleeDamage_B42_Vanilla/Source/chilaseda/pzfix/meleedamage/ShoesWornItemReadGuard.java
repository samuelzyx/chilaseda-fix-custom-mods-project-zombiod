package chilaseda.pzfix.meleedamage;

import java.util.concurrent.atomic.AtomicInteger;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.inventory.InventoryItem;
import zombie.inventory.types.Clothing;
import zombie.scripting.objects.ItemBodyLocation;

/** Keeps an invalid non-clothing item in Shoes from crashing Vanilla stomp damage. */
@Patch(className = "zombie.characters.IsoGameCharacter", methodName = "getWornItem", warmUp = true)
public final class ShoesWornItemReadGuard {
    private static final String LOG_TAG = "[ChilaSeda_MeleeDamageGuard] ";
    private static final int MAX_TRACE_LINES = 32;
    private static final AtomicInteger TRACE_LINES = new AtomicInteger();
    public static volatile boolean TRACE_ENABLED = true;

    @Patch.OnExit
    public static void filterInvalidFootwear(
            @Patch.Argument(0) ItemBodyLocation location,
            @Patch.Return(readOnly = false) InventoryItem originalResult) {
        originalResult = safeWornItem(location, originalResult);
    }

    /** Returns invalid footwear as absent, matching Vanilla's no-shoes combat fallback. */
    public static InventoryItem safeWornItem(ItemBodyLocation location, InventoryItem item) {
        if (item == null || !isInvalidFootwearRead(location, item.getClass())) {
            return item;
        }

        traceInvalidFootwearRead(item.getClass());
        return null;
    }

    static void traceInvalidFootwearRead(Class<?> itemClass) {
        if (!TRACE_ENABLED) return;
        int traceLine = TRACE_LINES.getAndIncrement();
        if (traceLine >= MAX_TRACE_LINES) return;
        System.out.println(LOG_TAG + "event=invalid-worn-item slot=Shoes itemClass="
                + itemClass.getSimpleName()
                + " action=return-null fallback=vanilla-no-shoes trace="
                + (traceLine + 1) + "/" + MAX_TRACE_LINES);
    }

    public static boolean isInvalidFootwearRead(ItemBodyLocation location, Class<?> itemClass) {
        return location == ItemBodyLocation.SHOES
                && itemClass != null
                && !Clothing.class.isAssignableFrom(itemClass);
    }

    public static void setTraceEnabled(boolean enabled) {
        TRACE_ENABLED = enabled;
    }

    private ShoesWornItemReadGuard() { }
}
