package chilaseda.viewpointhalo;

public final class ModelFootprintContract {
    private static void check(boolean value, String message) {
        if (!value) throw new AssertionError(message);
    }

    public static void main(String[] args) {
        check(viewpoint.interact.ModelFootprintBridgeAccessContract.callBridge() == null,
                "animal public bridge is callable from Viewpoint's package and preserves null fallback");
        check(viewpoint.interact.ModelFootprintBridgeAccessContract.callStaticTargetBridge() == null,
                "static-target public bridge is callable from Viewpoint's package and preserves null fallback");
        check(ViewpointModelFootprintTarget.containsGridTile(
                10, 20, 0, 4, 3, 1, 0, 0, 0, 13, 22, 0),
                "large sprite grid includes its far occupied tile");
        check(!ViewpointModelFootprintTarget.containsGridTile(
                10, 20, 0, 4, 3, 1, 0, 0, 0, 14, 22, 0),
                "sprite grid excludes the tile just beyond its footprint");
        check(ViewpointModelFootprintTarget.containsGridTile(
                12, 21, 0, 4, 3, 1, 2, 1, 0, 13, 22, 0),
                "sprite-grid anchor position maps back to its true origin");
        check(!ViewpointModelFootprintTarget.containsGridTile(
                10, 20, 0, 4, 3, 1, 0, 0, 0, 11, 22, 1),
                "footprints do not leak across floors");

        check(Math.abs(ViewpointModelFootprintTarget.radiusFromModelBounds(
                -0.3, 0.5, -1.25, 0.2, 1.0) - 1.25) < 1e-6,
                "model mesh X/Y bounds determine its floor-plane pick radius");
        check(ViewpointModelFootprintTarget.radiusFromModelBounds(0, 1, 0, 1, 10) == 5,
                "model-derived tile search is bounded");
        check(ViewpointModelFootprintTarget.radiusFromModelBounds(2, -2, 0, 1, 1) == 0,
                "invalid model bounds fall back safely");
        check(ViewpointModelFootprintTarget.radiusFromAnimalSize(4) == 2,
                "animal body pick radius scales with actual animal size");
        check(ViewpointModelFootprintTarget.radiusFromAnimalSize(99) == 4,
                "animal footprint search is bounded");
        check(ViewpointModelFootprintTarget.radiusFromAnimalSize(Double.NaN) == 0.36,
                "missing animal size keeps the vanilla pick radius");
        check(ViewpointModelFootprintTarget.containsPoint(
                10.0, 20.0, 0.0, 11.5, 20.0, 0.0, 2.0, 0.8),
                "animal footprint includes points within its measured radius");
        check(!ViewpointModelFootprintTarget.containsPoint(
                10.0, 20.0, 0.0, 12.1, 20.0, 0.0, 2.0, 0.8),
                "animal footprint excludes points beyond its radius");
        check(!ViewpointModelFootprintTarget.containsPoint(
                10.0, 20.0, 0.0, 10.0, 20.0, 0.9, 2.0, 0.8),
                "animal footprint rejects points on another elevation");
        System.out.println("Viewpoint model-footprint contract passed (14 checks)");
    }
}
