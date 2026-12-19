package chilaseda.viewpointhalo;

public final class ViewpointRightClickCombatInputContract {
    private static int checks;

    public static void main(String[] args) {
        check(true, true, false, false, false, false, false,
                "preserve vanilla true result");
        check(false, false, false, false, false, true, false,
                "leave isometric or non-Viewpoint input unchanged");
        check(false, false, true, true, true, true, false,
                "do not aim from free camera");
        check(false, false, true, true, false, false, false,
                "do not infer a held button when both mouse sources are up");
        check(false, false, true, true, false, true, true,
                "do not steal a UI-captured right click");
        check(false, false, true, false, false, true, false,
                "do not restore combat input while cursor is released for UI");
        check(true, false, true, true, false, true, false,
                "restore held combat input while Viewpoint camera owns the cursor");
        check(true, true, true, false, false, true, true,
                "preserve vanilla result when UI capture is active");
        check(true, true, true, false, true, true, false,
                "preserve vanilla result in free camera");
        check(true, true, true, false, false, false, false,
                "never discard an already accepted vanilla result");
        if (checks != 10) throw new AssertionError("expected 10 right-click contract checks, got " + checks);
        System.out.println("Viewpoint right-click combat contracts passed: " + checks);
    }

    private static void check(boolean expected, boolean original, boolean viewpointEnabled,
            boolean lookCaptured, boolean freeCamera, boolean rightButtonHeld, boolean uiCaptured,
            String label) {
        boolean actual = ViewpointRightClickCombatInputFix.resolve(
                original, viewpointEnabled, lookCaptured, freeCamera, rightButtonHeld, uiCaptured);
        checks++;
        if (actual != expected) {
            throw new AssertionError(label + ": expected " + expected + ", got " + actual);
        }
    }

    private ViewpointRightClickCombatInputContract() { }
}
