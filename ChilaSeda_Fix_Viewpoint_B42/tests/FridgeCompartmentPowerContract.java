package chilaseda.viewpointhalo;

public final class FridgeCompartmentPowerContract {
    public static void main(String[] args) {
        require(FridgeCompartmentPowerPatch.resolvePower(true, false, true, false),
                "objects without compartment state must keep vanilla power result");
        require(!FridgeCompartmentPowerPatch.resolvePower(true, true, true, true),
                "a disconnected compartment must remain off while grid power exists");
        require(FridgeCompartmentPowerPatch.resolvePower(false, true, false, true),
                "a connected compartment must work even when the shared vanilla unplug flag is set");
        require(!FridgeCompartmentPowerPatch.resolvePower(true, true, false, false),
                "a connected compartment must still lose power when the grid is off");
        require(!FridgeCompartmentPowerPatch.resolvePower(false, true, true, false),
                "a disconnected compartment must remain off when the grid is off");
        System.out.println("Fridge compartment power contract passed");
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }
}
