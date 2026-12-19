package viewpoint.interact;

import chilaseda.viewpointhalo.ViewpointAnimalBodyFootprintTarget;
import zombie.iso.IsoMovingObject;

/** Compile this caller as Viewpoint's package to enforce bridge visibility. */
public final class ModelFootprintBridgeAccessContract {
    public static IsoMovingObject callBridge() {
        return ViewpointAnimalBodyFootprintTarget.extendAnimalBodyTargetBridge(
                null, 0, 0, 0, 0, 0, 0, null);
    }

    public static void main(String[] args) {
        if (callBridge() != null) throw new AssertionError("null result fallback changed");
        System.out.println("Viewpoint package bridge access passed");
    }

    private ModelFootprintBridgeAccessContract() { }
}
