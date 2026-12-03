package chilaseda.customintros;

import java.lang.reflect.Field;
import java.util.concurrent.atomic.AtomicInteger;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.gameStates.GameStateMachine.StateAction;

/** Releases the vanilla final click gate after the loading intro and world are ready. */
@Patch(className = "zombie.gameStates.GameLoadingState", methodName = "update", warmUp = true)
public final class CustomIntrosAutoContinue {
    public static volatile boolean TRACE_ENABLED = true;
    private static final int MAX_TRACE_LINES = 24;
    private static final AtomicInteger TRACE_LINES = new AtomicInteger();

    @Patch.OnExit
    public static void continueWhenReady(@Patch.Return(readOnly = false) StateAction originalResult) {
        boolean activeIntro;
        boolean introClosed;
        boolean clickGate;
        boolean trouble;
        try {
            Class<?> boot = Class.forName("pzcustomintros.Boot");
            Object session = readStatic(boot, "loading");
            activeIntro = session != null;
            introClosed = session != null && readBoolean(session.getClass(), session, "closed");
            Class<?> loading = Class.forName("zombie.gameStates.GameLoadingState");
            clickGate = readBoolean(loading, null, "done")
                    && readBoolean(loading, null, "playerCreated")
                    && readBoolean(loading, null, "showedClickToSkip")
                    && !worldStreamBusy()
                    && !animationsLoading();
            trouble = readBoolean(loading, null, "unexpectedError")
                    || readBoolean(loading, null, "worldVersionError")
                    || readBoolean(loading, null, "playerWrongIP")
                    || readBoolean(loading, null, "convertingWorld")
                    || (Boolean) Class.forName("zombie.GameWindow").getField("serverDisconnected").get(null);
        } catch (Throwable error) {
            trace("event=auto-continue-fallback result=vanilla-click-gate reason="
                    + error.getClass().getSimpleName());
            return;
        }

        boolean advance = shouldAutoContinue(originalResult == StateAction.Remain,
                activeIntro, introClosed, clickGate, trouble);
        if (advance) {
            originalResult = StateAction.Continue;
            trace("event=auto-continue result=continue intro=finished loading=ready");
        }
    }

    public static boolean shouldAutoContinue(boolean originalRemains, boolean activeIntro,
            boolean introClosed, boolean loadingReady, boolean trouble) {
        return originalRemains && activeIntro && introClosed && loadingReady && !trouble;
    }

    public static Object readStatic(Class<?> type, String name) throws ReflectiveOperationException {
        Field field = type.getDeclaredField(name);
        field.setAccessible(true);
        return field.get(null);
    }

    public static boolean readBoolean(Class<?> type, Object target, String name)
            throws ReflectiveOperationException {
        Field field = type.getDeclaredField(name);
        field.setAccessible(true);
        return field.getBoolean(target);
    }

    public static boolean worldStreamBusy() throws ReflectiveOperationException {
        Class<?> type = Class.forName("zombie.iso.WorldStreamer");
        Object instance = type.getField("instance").get(null);
        return (Boolean) type.getMethod("isBusy").invoke(instance);
    }

    public static boolean animationsLoading() throws ReflectiveOperationException {
        Class<?> type = Class.forName("zombie.core.skinnedmodel.ModelManager");
        Object instance = type.getField("instance").get(null);
        return (Boolean) type.getMethod("isLoadingAnimations").invoke(instance);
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

    private CustomIntrosAutoContinue() { }
}
