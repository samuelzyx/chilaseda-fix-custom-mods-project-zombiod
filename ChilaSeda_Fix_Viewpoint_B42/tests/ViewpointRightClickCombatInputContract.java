package chilaseda.viewpointhalo;

public final class ViewpointRightClickCombatInputContract {
    private static int checks;

    public static void main(String[] args) {
        check(true, true, false, false, false, false,
                "preserve vanilla true result");
        check(false, false, false, false, true, false,
                "leave isometric or non-Viewpoint input unchanged");
        check(false, false, true, true, true, false,
                "do not aim from free camera");
        check(false, false, true, false, false, false,
                "do not infer a held button when both mouse sources are up");
        check(false, false, true, false, true, true,
                "do not steal a UI-captured right click");
        check(true, false, true, false, true, false,
                "restore combat intent when held click outlives camera capture");
        check(true, true, true, false, true, true,
                "preserve vanilla result when UI capture is active");
        check(true, true, false, true, true, false,
                "preserve vanilla result in free camera");
        if (checks != 8) throw new AssertionError("expected 8 right-click contract checks, got " + checks);
        System.out.println("Viewpoint right-click combat contracts passed: " + checks);
    }

    private static void check(boolean expected, boolean original, boolean viewpointEnabled,
            boolean freeCamera, boolean rightButtonHeld, boolean uiCaptured, String label) {
        boolean actual = ViewpointRightClickCombatInputFix.resolve(
                original, viewpointEnabled, freeCamera, rightButtonHeld, uiCaptured);
        checks++;
        if (actual != expected) {
            throw new AssertionError(label + ": expected " + expected + ", got " + actual);
        }
    }

    private ViewpointRightClickCombatInputContract() { }
}
