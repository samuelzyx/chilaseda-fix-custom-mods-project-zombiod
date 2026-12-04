package chilaseda.customintros;

import java.lang.reflect.Method;
import java.lang.reflect.Constructor;
import java.util.concurrent.atomic.AtomicInteger;

import me.zed_0xff.zombie_buddy.Patch;

/** Draws the vanilla loading zombie and quick tips above the custom intro canvas. */
@Patch(className = "pzcustomintros.GameCanvas", methodName = "end", warmUp = true)
public final class CustomIntrosLoadingOverlay {
    // ZombieBuddy inserts this advice into pzcustomintros.GameCanvas. Every
    // member it references must be public across that package boundary.
    public static volatile boolean TRACE_ENABLED = true;
    public static final int MAX_TRACE_LINES = 24;
    public static final AtomicInteger TRACE_LINES = new AtomicInteger();
    public static volatile boolean overlayReadyLogged;
    public static volatile Object overlayLoadingState;

    /** Runs before PZ Custom Intros closes its UI frame, after the custom canvas draws. */
    @Patch.OnExit
    public static void drawVanillaLoadingDetails() {
        try {
            Object state = getOverlayLoadingState();
            Class<?> type = state.getClass();
            invoke(type, state, "renderProgressIndicator");
            invoke(type, state, "doQuickTips");
            if (!overlayReadyLogged) {
                overlayReadyLogged = true;
                trace("event=overlay-draw-issued frame=custom-intro-ui methods=vanilla-zombie,vanilla-quick-tips");
            }
        } catch (Throwable error) {
            trace("event=overlay-fallback result=custom-intro-only reason="
                    + error.getClass().getSimpleName());
        }
    }

    public static Object getOverlayLoadingState() throws ReflectiveOperationException {
        Object state = overlayLoadingState;
        if (state != null) return state;
        Class<?> loadingType = Class.forName("zombie.gameStates.GameLoadingState");
        synchronized (CustomIntrosLoadingOverlay.class) {
            state = overlayLoadingState;
            if (state == null) {
                Constructor<?> constructor = loadingType.getDeclaredConstructor();
                constructor.setAccessible(true);
                state = constructor.newInstance();
                // Populate vanilla's translated quick-tip lists without calling
                // enter(), which has unrelated game-state side effects.
                invoke(loadingType, state, "loadQuickTipList");
                overlayLoadingState = state;
                trace("event=overlay-state-ready source=vanilla-GameLoadingState");
            }
        }
        return state;
    }

    public static void invoke(Class<?> type, Object target, String name) throws ReflectiveOperationException {
        Method method = type.getDeclaredMethod(name);
        method.setAccessible(true);
        method.invoke(target);
    }

    public static void trace(String message) {
        if (!TRACE_ENABLED) return;
        int line = TRACE_LINES.getAndIncrement();
        if (line < MAX_TRACE_LINES) {
            System.out.println("[ChilaSeda_CustomIntrosLoading] " + message
                    + " trace=" + (line + 1) + "/" + MAX_TRACE_LINES);
        }
    }

    public static void setTraceEnabled(boolean enabled) {
        TRACE_ENABLED = enabled;
    }

    private CustomIntrosLoadingOverlay() { }
}
