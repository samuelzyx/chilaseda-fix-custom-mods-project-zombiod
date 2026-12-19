package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import org.lwjglx.input.Mouse;
import viewpoint.core.View;
import viewpoint.input.FreeCam;
import zombie.debug.DebugLog;

/** Keeps a physically held right-click available only while the Viewpoint camera owns the cursor. */
@Patch(className = "viewpoint.input.MouseButtons", methodName = "rightHeld", warmUp = true)
public final class ViewpointRightClickCombatInputFix {
    public static volatile boolean TRACE_ENABLED = true;
    private static final int MAX_TRACE_LINES = 32;
    private static int traceLines;
    private static boolean fallbackActive;
    private static boolean releasedCursorBlocked;

    @Patch.OnExit
    public static void preserveHeldButton(
            @Patch.Return(readOnly = false) boolean originalResult) {
        originalResult = preserveHeldRightClick(originalResult);
    }

    /** Public because ZombieBuddy inlines the advice into Viewpoint's input package. */
    public static synchronized boolean preserveHeldRightClick(boolean originalResult) {
        boolean viewpointEnabled;
        boolean freeCamera;
        boolean cachedRightDown;
        boolean uiCaptured;
        boolean physicalRightDown = false;
        boolean lookCaptured;
        try {
            viewpointEnabled = View.enabled;
            freeCamera = FreeCam.active;
            boolean[] buttons = zombie.input.Mouse.buttonDownStates;
            cachedRightDown = buttons != null && buttons.length > 1 && buttons[1];
            boolean[] capturedButtons = zombie.input.Mouse.uiCaptured;
            uiCaptured = capturedButtons != null && capturedButtons.length > 1 && capturedButtons[1];
            lookCaptured = viewpoint.input.Look.captured;
            if (Mouse.isCreated()) physicalRightDown = Mouse.isButtonDown(1);
        } catch (Throwable unavailable) {
            trace("event=input-read result=original reason=" + unavailable.getClass().getSimpleName());
            return originalResult;
        }

        boolean heldRightDown = cachedRightDown || physicalRightDown;
        boolean result = resolve(originalResult, viewpointEnabled, lookCaptured, freeCamera,
                heldRightDown, uiCaptured);
        boolean usedFallback = !originalResult && result;
        boolean blockedForReleasedCursor = !originalResult && viewpointEnabled && !lookCaptured
                && heldRightDown && !uiCaptured;
        if (blockedForReleasedCursor && !releasedCursorBlocked) {
            trace("event=guard-blocked result=original reason=cursor-released uiCaptured=" + uiCaptured);
        }
        releasedCursorBlocked = blockedForReleasedCursor;
        if (usedFallback && !fallbackActive) {
            trace("event=guard-restored result=held-right-click lookCaptured=" + lookCaptured
                    + " cached=" + cachedRightDown + " physical=" + physicalRightDown
                    + " uiCaptured=" + uiCaptured + " freeCamera=" + freeCamera);
        } else if (!usedFallback && fallbackActive && !heldRightDown) {
            trace("event=guard-fallback-ended result=button-released");
        }
        fallbackActive = usedFallback || (fallbackActive && heldRightDown);
        return result;
    }

    public static boolean resolve(boolean originalResult, boolean viewpointEnabled,
            boolean lookCaptured, boolean freeCamera, boolean rightButtonHeld, boolean uiCaptured) {
        if (originalResult) return true;
        return viewpointEnabled && lookCaptured && !freeCamera && rightButtonHeld && !uiCaptured;
    }

    private static void trace(String message) {
        if (!TRACE_ENABLED || traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        DebugLog.log("[ChilaSeda_ViewpointRightClickCombat] " + message);
    }

    private ViewpointRightClickCombatInputFix() { }
}
