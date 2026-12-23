package chilaseda.viewpointhalo;

public final class ForagingArrowSuppressionContract {
    public static void main(String[] args) {
        expect(true, true, true, "visible find with object picture");
        expect(true, false, false, "visible find without object picture");
        expect(false, true, false, "offscreen find with object picture");
        expect(false, false, false, "offscreen find without object picture");
        System.out.println("forage arrow suppression contract passed");
    }

    private static void expect(boolean shown, boolean hasPicture, boolean expected, String scenario) {
        boolean actual = ForagingArrowCameraProjection.shouldSuppressProjectedArrow(shown, hasPicture);
        if (actual != expected) {
            throw new AssertionError(scenario + ": expected " + expected + ", got " + actual);
        }
    }

    private ForagingArrowSuppressionContract() { }
}
