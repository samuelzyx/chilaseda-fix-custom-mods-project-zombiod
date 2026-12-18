package chilaseda.viewpointhalo;

import java.util.ArrayList;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.scripting.objects.Fixing;

/** Keeps one malformed Fixing definition from aborting the global repair lookup. */
@Patch(className = "zombie.scripting.objects.Fixing", methodName = "getRequiredItem", warmUp = true)
public final class FixingRequiredItemNullGuard {
    private static final boolean TRACE_ENABLED = true;
    private static final int MAX_TRACE_LINES = 16;
    private static int traceLines;

    @Patch.OnExit
    public static void replaceNullRequiredItem(
            @Patch.This Fixing fixing,
            @Patch.Return(readOnly = false) ArrayList<String> requiredItems) {
        if (requiredItems != null) return;
        requiredItems = safeRequiredItems(null, fixing == null ? null : fixing.getName());
    }

    public static ArrayList<String> safeRequiredItems(ArrayList<String> requiredItems, String fixingName) {
        if (requiredItems != null) return requiredItems;
        traceNullRequiredItem(fixingName);
        return new ArrayList<>();
    }

    private static synchronized void traceNullRequiredItem(String fixingName) {
        if (!TRACE_ENABLED || traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        System.out.println("[ChilaSeda_FixingRequiredItemGuard] event=null-required-item fixing="
                + String.valueOf(fixingName) + " fallback=empty-list");
    }

    private FixingRequiredItemNullGuard() { }
}
