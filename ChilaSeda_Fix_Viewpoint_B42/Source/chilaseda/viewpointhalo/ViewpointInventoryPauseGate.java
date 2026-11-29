package chilaseda.viewpointhalo;

/** Pure routing rule for Viewpoint's native inventory while the world is paused. */
public final class ViewpointInventoryPauseGate {
    public static boolean shouldServe(
            boolean originalResult,
            boolean gamePaused,
            boolean localPlayer,
            boolean dead,
            boolean freeCamera,
            boolean tutorial,
            boolean inventoryUiEnabled,
            boolean viewpointEnabled) {
        if (originalResult) return true;
        return gamePaused
                && localPlayer
                && !dead
                && !freeCamera
                && !tutorial
                && inventoryUiEnabled
                && viewpointEnabled;
    }

    private ViewpointInventoryPauseGate() { }
}
