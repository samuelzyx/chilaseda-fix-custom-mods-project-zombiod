package chilaseda.viewpointhalo;

public final class ViewpointNativePauseAndTabsContract {
    public static void main(String[] args) {
        require(ViewpointInventoryPauseGate.shouldServe(
                false, true, true, false, false, false, true, true),
                "enabled native inventory must claim paused input for a living local player");
        require(ViewpointInventoryPauseGate.shouldServe(
                true, false, false, true, true, true, false, false),
                "an already allowed original route must remain allowed");
        require(!ViewpointInventoryPauseGate.shouldServe(
                false, false, true, false, false, false, true, true),
                "the patch must not change unpaused routing");
        require(!ViewpointInventoryPauseGate.shouldServe(
                false, true, true, false, false, false, false, true),
                "disabled integrated UI must preserve the game's route");
        require(!ViewpointInventoryPauseGate.shouldServe(
                false, true, true, false, false, false, true, false),
                "disabled Viewpoint must preserve the game's route");
        require(!ViewpointInventoryPauseGate.shouldServe(
                false, true, false, false, false, false, true, true),
                "remote or missing players must preserve the game's route");
        require(!ViewpointInventoryPauseGate.shouldServe(
                false, true, true, true, false, false, true, true),
                "dead players must preserve the game's route");
        require(!ViewpointInventoryPauseGate.shouldServe(
                false, true, true, false, true, false, true, true),
                "free camera must preserve the game's route");
        require(!ViewpointInventoryPauseGate.shouldServe(
                false, true, true, false, false, true, true, true),
                "tutorial mode must preserve the game's route");

        float centered = ViewpointSettingsTabLayout.centeredStartX(
                100f, 600f, new float[]{120f, 80f, 40f, 70f, 90f}, 18f);
        require(close(centered, 164f), "a fitting group of tabs must be centered in its content region");
        require(close(ViewpointSettingsTabLayout.centeredStartX(
                        100f, 600f, new float[]{150f, 140f, 130f, 120f, 110f}, 18f),
                        100f),
                "tabs wider than their region must keep the native wrapping fallback");
        require(close(ViewpointSettingsTabLayout.centeredStartX(
                        100f, 600f, new float[]{200f}, 18f),
                        100f),
                "a single tab must keep its original position");
        require(close(ViewpointSettingsTabLayout.centeredStartX(
                        100f, 600f, new float[]{200f, -1f}, 18f),
                        100f),
                "invalid widths must keep the native layout");
        System.out.println("Viewpoint paused inventory and tab layout contract passed");
    }

    private static boolean close(float actual, float expected) {
        return Math.abs(actual - expected) < 0.001f;
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private ViewpointNativePauseAndTabsContract() { }
}
