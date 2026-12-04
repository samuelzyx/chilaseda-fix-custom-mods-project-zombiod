package chilaseda.animalbalance;

import java.util.concurrent.atomic.AtomicInteger;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.characters.IsoGameCharacter;

/** Skips the vanilla lunge callback only when its receiver has no Moodles. */
@Patch(className = "zombie.characters.IsoGameCharacter", methodName = "attackFromWindowsLunge", warmUp = true)
public final class ZombieLungeNullMoodlesGuard {
    public static volatile boolean TRACE_ENABLED = true;
    public static final int MAX_TRACE_LINES = 24;
    public static final AtomicInteger TRACE_LINES = new AtomicInteger();

    @Patch.OnEnter(skipOn = true)
    public static boolean skipIfReceiverHasNoMoodles(@Patch.This IsoGameCharacter character) {
        if (character == null || !shouldSkip(character.getMoodles() != null)) return false;
        trace("event=attack-skipped reason=receiver-moodles-null fallback=no-lunge-attack");
        return true;
    }

    /** Public for the injected call and directly testable without a live character. */
    public static boolean shouldSkip(boolean hasMoodles) {
        return !hasMoodles;
    }

    public static void trace(String message) {
        if (!TRACE_ENABLED) return;
        int line = TRACE_LINES.getAndIncrement();
        if (line < MAX_TRACE_LINES) {
            System.out.println("[ChilaSeda_ZombieLungeMoodlesGuard] " + message
                    + " trace=" + (line + 1) + "/" + MAX_TRACE_LINES);
        }
    }

    public static void setTraceEnabled(boolean enabled) {
        TRACE_ENABLED = enabled;
    }

    private ZombieLungeNullMoodlesGuard() { }
}
