package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import viewpoint.core.View;
import viewpoint.input.FreeCam;
import viewpoint.interact.InventorySettings;
import zombie.GameTime;
import zombie.characters.IsoPlayer;
import zombie.core.Core;
import zombie.debug.DebugLog;

/** Lets Viewpoint claim its own inventory input during pause, when its UI is enabled. */
@Patch(className = "viewpoint.interact.InventoryScreen", methodName = "serves", warmUp = true)
public final class ViewpointPausedInventory {
    public static volatile boolean TRACE_ENABLED = false;
    private static final int MAX_TRACE_LINES = 24;
    private static int traceLines;

    @Patch.OnExit
    public static void allowNativeInventoryDuringPause(
            @Patch.Argument(0) IsoPlayer player,
            @Patch.Return(readOnly = false) boolean originalResult) {
        boolean paused;
        try {
            paused = GameTime.isGamePaused();
        } catch (Throwable ignored) {
            return;
        }
        if (!paused) return;

        boolean localPlayer = player != null && player.isLocalPlayer();
        boolean dead = player == null || player.isDead();
        boolean tutorial;
        try {
            Core core = Core.getInstance();
            tutorial = core == null || core.isTutorial();
        } catch (Throwable ignored) {
            tutorial = true;
        }

        boolean inventoryUiEnabled;
        boolean viewpointEnabled;
        boolean freeCamera;
        try {
            inventoryUiEnabled = InventorySettings.UI.get();
            viewpointEnabled = View.enabled;
            freeCamera = FreeCam.active;
        } catch (Throwable ignored) {
            trace("event=paused-route result=original reason=setting-unavailable");
            return;
        }

        boolean result = ViewpointInventoryPauseGate.shouldServe(
                originalResult,
                paused,
                localPlayer,
                dead,
                freeCamera,
                tutorial,
                inventoryUiEnabled,
                viewpointEnabled);
        if (result != originalResult) originalResult = result;

        if (result) {
            trace("event=paused-route result=viewpoint key-and-sidebar-ready");
        } else {
            trace("event=paused-route result=original player=" + localPlayer
                    + " dead=" + dead
                    + " free-camera=" + freeCamera
                    + " tutorial=" + tutorial
                    + " inventory-ui=" + inventoryUiEnabled
                    + " viewpoint=" + viewpointEnabled);
        }
    }

    public static void trace(String message) {
        if (!TRACE_ENABLED || traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        DebugLog.log("[ChilaSeda_ViewpointPausedInventory] " + message);
    }

    private ViewpointPausedInventory() { }
}
