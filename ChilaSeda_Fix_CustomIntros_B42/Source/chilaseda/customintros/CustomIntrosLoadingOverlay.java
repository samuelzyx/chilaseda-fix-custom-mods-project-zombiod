package chilaseda.customintros;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.concurrent.atomic.AtomicInteger;

import me.zed_0xff.zombie_buddy.Patch;

/** Draws the vanilla loading zombie and quick tips above the custom intro canvas. */
@Patch(className = "pzcustomintros.Boot", methodName = "renderLoading", warmUp = true)
public final class CustomIntrosLoadingOverlay {
    public static volatile boolean TRACE_ENABLED = true;
    private static final int MAX_TRACE_LINES = 24;
    private static final AtomicInteger TRACE_LINES = new AtomicInteger();
    private static volatile boolean overlayReadyLogged;

    @Patch.OnExit
    public static void drawVanillaLoadingDetails(@Patch.Return boolean introRendered) {
        if (introRendered) drawVanillaLoadingDetails();
    }

    /** Public because ZombieBuddy inlines the advice into pzcustomintros.Boot. */
    public static void drawVanillaLoadingDetails() {
        try {
            Object state = currentLoadingState();
            if (state == null) return;
            Class<?> type = state.getClass();
            invoke(type, state, "renderProgressIndicator");
            invoke(type, state, "doQuickTips");
            if (!overlayReadyLogged) {
                overlayReadyLogged = true;
                trace("event=overlay-ready methods=vanilla-zombie,vanilla-quick-tips");
            }
        } catch (Throwable error) {
            trace("event=overlay-fallback result=custom-intro-only reason="
                    + error.getClass().getSimpleName());
        }
    }

    private static Object currentLoadingState() throws ReflectiveOperationException {
        Class<?> loadingType = Class.forName("zombie.gameStates.GameLoadingState");
        Object states = Class.forName("zombie.GameWindow").getField("states").get(null);
        if (states == null) return null;
        Object current = states.getClass().getField("current").get(states);
        return loadingType.isInstance(current) ? current : null;
    }

    private static void invoke(Class<?> type, Object target, String name) throws ReflectiveOperationException {
        Method method = type.getDeclaredMethod(name);
        method.setAccessible(true);
        method.invoke(target);
    }

    private static void trace(String message) {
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
