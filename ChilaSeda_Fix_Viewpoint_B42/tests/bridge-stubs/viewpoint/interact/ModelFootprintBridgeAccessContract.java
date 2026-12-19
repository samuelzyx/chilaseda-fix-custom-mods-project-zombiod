package viewpoint.interact;

import chilaseda.viewpointhalo.ViewpointAnimalBodyFootprintTarget;
import chilaseda.viewpointhalo.ViewpointModelFootprintTarget;
import zombie.iso.IsoMovingObject;

/** Compile this caller as Viewpoint's package to enforce bridge visibility. */
public final class ModelFootprintBridgeAccessContract {
    public static IsoMovingObject callBridge() {
        return ViewpointAnimalBodyFootprintTarget.extendAnimalBodyTargetBridge(
                null, 0, 0, 0, 0, 0, 0, null);
    }

    public static zombie.iso.IsoObject callStaticTargetBridge() {
        return ViewpointModelFootprintTarget.extendStaticTargetBridge(null, null, null);
    }

    public static void main(String[] args) {
        if (callBridge() != null) throw new AssertionError("null result fallback changed");
        if (callStaticTargetBridge() != null) throw new AssertionError("static result fallback changed");
        System.out.println("Viewpoint package bridge access passed for both callbacks");
    }

    private ModelFootprintBridgeAccessContract() { }
}
