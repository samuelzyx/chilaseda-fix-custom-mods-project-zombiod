package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import java.util.HashSet;
import java.util.Set;
import se.krka.kahlua.vm.KahluaTable;
import zombie.inventory.ItemContainer;
import zombie.iso.IsoObject;

/** Applies independent powered state to the fridge and freezer containers of one appliance. */
@Patch(className = "zombie.inventory.ItemContainer", methodName = "isPowered", warmUp = true, strictMatch = false)
public final class FridgeCompartmentPowerPatch {
    public static final String FRIDGE_KEY = "ChilaSeda_ViewpointFridgePower_fridge";
    public static final String FREEZER_KEY = "ChilaSeda_ViewpointFridgePower_freezer";
    private static final int MAX_TRACE_LINES = 24;
    private static final Set<String> tracedStates = new HashSet<>();
    private static volatile int traceLines;

    @Patch.OnExit
    public static void applyCompartmentPower(
            @Patch.This ItemContainer container,
            @Patch.Return(readOnly = false) boolean powered) {
        if (container == null || !(container.isFridge() || container.isFreezer())) return;
        IsoObject parent = container.getParent();
        if (parent == null || !parent.canUnplug()) return;
        KahluaTable modData = parent.getModData();
        if (modData == null) return;

        String key = container.isFreezer() ? FREEZER_KEY : FRIDGE_KEY;
        Object value = modData.rawget(key);
        if (!(value instanceof Boolean disconnected)) return;

        boolean gridPowered = ItemContainer.isObjectPowered(parent, true);
        powered = resolvePower(powered, true, disconnected, gridPowered);
        String compartment = container.isFreezer() ? "freezer" : "fridge";
        String traceKey = System.identityHashCode(parent) + ":" + compartment
                + ":" + disconnected + ":" + gridPowered;
        traceOnce(traceKey, "appliance=" + System.identityHashCode(parent)
                + " container=" + compartment + " disconnected=" + disconnected
                + " gridPowered=" + gridPowered
                + " result=" + powered);
    }

    static boolean resolvePower(boolean originalPower, boolean hasOverride,
            boolean disconnected, boolean gridPowered) {
        if (!hasOverride) return originalPower;
        return !disconnected && gridPowered;
    }

    private static synchronized void traceOnce(String key, String message) {
        if (traceLines >= MAX_TRACE_LINES || !tracedStates.add(key)) return;
        traceLines++;
        System.out.println("[ChilaSeda_ViewpointFridgePower] " + message);
    }

    private FridgeCompartmentPowerPatch() { }
}
