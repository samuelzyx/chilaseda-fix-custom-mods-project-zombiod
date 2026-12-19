package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import me.zed_0xff.zombie_buddy.Exposer;
import zombie.iso.IsoCell;
import zombie.iso.IsoGridSquare;
import zombie.iso.IsoMovingObject;
import zombie.iso.objects.IsoDeadBody;

/** Expands Viewpoint's fixed body-center pick to the animal's measured footprint. */
@Patch(className = "viewpoint.interact.MouseTargets", methodName = "body", warmUp = true, strictMatch = false)
@Exposer.LuaClass(name = "ChilaSedaViewpointModelFootprintJ")
public final class ViewpointAnimalBodyFootprintTarget {
    private static final int MAX_TILE_RADIUS = 5;
    private static final int MAX_TRACE_LINES = 8;
    private static volatile int traceLines;
    private static int cachedTileX = Integer.MIN_VALUE, cachedTileY, cachedTileZ;
    private static IsoDeadBody cachedAnimalTarget;
    private static long cachedAnimalMissUntil;

    public static double animalRadiusForLua(IsoDeadBody body) {
        return body == null || !body.isAnimal()
                ? 0.36 : ViewpointModelFootprintTarget.animalRadius(body);
    }

    @Patch.OnExit
    public static void extendAnimalBodyTarget(
            @Patch.Argument(0) IsoCell cell,
            @Patch.Argument(1) double x,
            @Patch.Argument(2) double y,
            @Patch.Argument(3) double z,
            @Patch.Argument(4) int tileX,
            @Patch.Argument(5) int tileY,
            @Patch.Argument(6) int tileZ,
            @Patch.Return(readOnly = false) IsoMovingObject result) {
        result = extendAnimalBodyTargetBridge(cell, x, y, z, tileX, tileY, tileZ, result);
    }

    /** Public entry point for the advice copied into Viewpoint's package. */
    public static IsoMovingObject extendAnimalBodyTargetBridge(
            IsoCell cell,
            double x,
            double y,
            double z,
            int tileX,
            int tileY,
            int tileZ,
            IsoMovingObject result) {
        if (result != null || cell == null) return result;
        long now = System.currentTimeMillis();
        if (tileX == cachedTileX && tileY == cachedTileY && tileZ == cachedTileZ) {
            if (cachedAnimalTarget != null && contains(cachedAnimalTarget, x, y, z)) {
                return cachedAnimalTarget;
            }
            if (cachedAnimalTarget == null && now < cachedAnimalMissUntil) return result;
        }
        cachedTileX = tileX;
        cachedTileY = tileY;
        cachedTileZ = tileZ;
        cachedAnimalTarget = null;
        IsoDeadBody best = null;
        double bestDistance = Double.POSITIVE_INFINITY;
        for (int dx = -MAX_TILE_RADIUS; dx <= MAX_TILE_RADIUS; dx++) {
            for (int dy = -MAX_TILE_RADIUS; dy <= MAX_TILE_RADIUS; dy++) {
                IsoGridSquare square = cell.getGridSquare(tileX + dx, tileY + dy, tileZ);
                if (square == null) continue;
                for (int index = 0; index < square.getMovingObjects().size(); index++) {
                    if (!(square.getMovingObjects().get(index) instanceof IsoDeadBody body)
                            || !body.isAnimal()) continue;
                    double dxBody = body.getX() - x;
                    double dyBody = body.getY() - y;
                    double distance = dxBody * dxBody + dyBody * dyBody;
                    if (contains(body, x, y, z) && distance < bestDistance) {
                        best = body;
                        bestDistance = distance;
                    }
                }
            }
        }
        if (best != null) {
            cachedAnimalTarget = best;
            cachedAnimalMissUntil = 0;
            trace("event=animal-body-footprint target=" + best.getAnimalType()
                    + " size=" + best.getAnimalSize() + " radius="
                    + ViewpointModelFootprintTarget.animalRadius(best));
            return best;
        } else {
            cachedAnimalMissUntil = now + 200;
        }
        return result;
    }

    private static boolean contains(IsoDeadBody body, double x, double y, double z) {
        return body != null && body.isAnimal()
                && ViewpointModelFootprintTarget.containsPoint(body.getX(), body.getY(), body.getZ(),
                        x, y, z, ViewpointModelFootprintTarget.animalRadius(body), 0.8);
    }

    private static synchronized void trace(String message) {
        if (traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        System.out.println("[ChilaSeda_ViewpointAnimalBodyFootprint] " + message);
    }

    private ViewpointAnimalBodyFootprintTarget() { }
}
