package chilaseda.viewpointfixes;

import java.util.concurrent.atomic.AtomicInteger;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.characters.IsoGameCharacter;
import zombie.characters.IsoZombie;

/** Lets a living zombie remain a melee candidate during temporary unshootable states. */
@Patch(className = "zombie.characters.IsoGameCharacter", methodName = "isShootable", warmUp = true)
public final class MeleeShootableTargetPatch {
    private static final int MAX_TRACE_LINES = 24;
    private static final AtomicInteger TRACE_LINES = new AtomicInteger();
    public static volatile boolean TRACE_ENABLED = true;

    @Patch.OnExit
    public static void allowSelectedMeleeZombie(
            @Patch.This IsoGameCharacter candidate,
            @Patch.Return(readOnly = false) boolean originalResult) {
        if (originalResult || !(candidate instanceof IsoZombie)
                || !MeleeTargetContext.isActiveMeleeTarget(candidate)) {
            return;
        }
        originalResult = true;
        trace(candidate);
    }

    /** Keeps the change scoped to a candidate explicitly selected for local melee. */
    public static boolean shouldAllowMeleeTarget(boolean originalShootable, boolean activeMeleeTarget) {
        return originalShootable || activeMeleeTarget;
    }

    private static void trace(IsoGameCharacter zombie) {
        if (!TRACE_ENABLED) return;
        int line = TRACE_LINES.getAndIncrement();
        if (line >= MAX_TRACE_LINES) return;
        System.out.println("[ChilaSeda_ForestMelee] result=melee-target-allowed reason=temporary-unshootable"
                + " x=" + zombie.getX() + " y=" + zombie.getY() + " z=" + zombie.getZ()
                + " trace=" + (line + 1) + "/" + MAX_TRACE_LINES);
    }

    public static void setTraceEnabled(boolean enabled) {
        TRACE_ENABLED = enabled;
    }

    private MeleeShootableTargetPatch() { }
}
