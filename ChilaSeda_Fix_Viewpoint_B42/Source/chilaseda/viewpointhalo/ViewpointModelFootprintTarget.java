package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import org.joml.Vector3f;
import viewpoint.render.MousePick;
import zombie.iso.IsoCell;
import zombie.iso.IsoGridSquare;
import zombie.iso.IsoObject;
import zombie.iso.objects.IsoDeadBody;
import zombie.iso.sprite.IsoSprite;
import zombie.iso.sprite.IsoSpriteGrid;

/** Extends Viewpoint picking across the actual visible footprint of large objects. */
@Patch(className = "viewpoint.interact.MouseTargets", methodName = "find", warmUp = true, strictMatch = false)
public final class ViewpointModelFootprintTarget {
    private static final int MAX_TILE_RADIUS = 5;
    private static final int MAX_ANIMAL_RADIUS = 4;
    private static final int MAX_TRACE_LINES = 16;
    private static final boolean TRACE_ENABLED = true;
    private static volatile int traceLines;
    private static volatile boolean bridgeEntryTraced;
    private static int cachedTileX = Integer.MIN_VALUE, cachedTileY, cachedTileZ;
    private static IsoObject cachedStaticTarget;
    private static boolean cachedStaticScan;
    private static long cachedStaticMissUntil;

    @Patch.OnExit
    public static void extendStaticTarget(
            @Patch.Argument(0) MousePick.Hit hit,
            @Patch.Argument(1) IsoCell cell,
            @Patch.Return(readOnly = false) IsoObject result) {
        result = extendStaticTargetBridge(hit, cell, result);
    }

    /** Public entry point for the advice copied into Viewpoint's package. */
    public static IsoObject extendStaticTargetBridge(MousePick.Hit hit, IsoCell cell, IsoObject result) {
        if (!bridgeEntryTraced) {
            bridgeEntryTraced = true;
            trace("event=static-target-bridge result=entered");
        }
        if (hit == null || cell == null) return result;
        double x = hit.x(), y = hit.y(), z = hit.z();
        if (covers(result, x, y, z)) return result;

        int tileX = floor(x), tileY = floor(y), tileZ = floor(z);
        long now = System.currentTimeMillis();
        if (tileX == cachedTileX && tileY == cachedTileY && tileZ == cachedTileZ && cachedStaticScan) {
            if (cachedStaticTarget != null && covers(cachedStaticTarget, x, y, z)) {
                return cachedStaticTarget;
            }
            if (cachedStaticTarget == null && now < cachedStaticMissUntil) return result;
        }
        cachedTileX = tileX;
        cachedTileY = tileY;
        cachedTileZ = tileZ;
        cachedStaticScan = true;
        cachedStaticTarget = null;
        IsoObject best = null;
        double bestDistance = Double.POSITIVE_INFINITY;
        for (int dx = -MAX_TILE_RADIUS; dx <= MAX_TILE_RADIUS; dx++) {
            for (int dy = -MAX_TILE_RADIUS; dy <= MAX_TILE_RADIUS; dy++) {
                IsoGridSquare square = cell.getGridSquare(tileX + dx, tileY + dy, tileZ);
                if (square == null) continue;
                for (int index = 0; index < square.getObjects().size(); index++) {
                    IsoObject candidate = square.getObjects().get(index);
                    if (!covers(candidate, x, y, z)) continue;
                    double distance = distanceSquared(candidate, x, y, z);
                    if (distance < bestDistance) {
                        best = candidate;
                        bestDistance = distance;
                    }
                }
            }
        }
        if (best != null) {
            result = best;
            cachedStaticTarget = best;
            cachedStaticMissUntil = 0;
            trace("event=static-footprint result=extended target=" + best.getClass().getSimpleName()
                    + " hit=" + tileX + "," + tileY + "," + tileZ);
        } else {
            cachedStaticMissUntil = now + 200;
            trace("event=static-footprint result=vanilla-fallback reason=no-covered-target hit="
                    + tileX + "," + tileY + "," + tileZ);
        }
        return result;
    }

    static boolean containsGridTile(int objectX, int objectY, int objectZ,
            int gridWidth, int gridHeight, int gridLevels, int gridX, int gridY, int gridZ,
            int targetX, int targetY, int targetZ) {
        int originX = objectX - gridX;
        int originY = objectY - gridY;
        int originZ = objectZ - gridZ;
        return gridWidth > 0 && gridHeight > 0 && gridLevels > 0
                && targetX >= originX && targetX < originX + gridWidth
                && targetY >= originY && targetY < originY + gridHeight
                && targetZ >= originZ && targetZ < originZ + gridLevels;
    }

    static double radiusFromModelBounds(double minX, double maxX, double minY, double maxY, double scale) {
        if (!Double.isFinite(minX) || !Double.isFinite(maxX) || !Double.isFinite(minY)
                || !Double.isFinite(maxY) || !Double.isFinite(scale) || scale <= 0
                || minX > maxX || minY > maxY) return 0;
        double extent = Math.max(Math.max(Math.abs(minX), Math.abs(maxX)),
                Math.max(Math.abs(minY), Math.abs(maxY)));
        return Math.min(MAX_TILE_RADIUS, extent * scale);
    }

    static double radiusFromAnimalSize(double size) {
        if (!Double.isFinite(size) || size <= 0) return 0.36;
        return Math.min(MAX_ANIMAL_RADIUS, Math.max(0.36, size * 0.5));
    }

    static boolean containsPoint(double centerX, double centerY, double centerZ,
            double x, double y, double z, double radius, double zTolerance) {
        double dx = centerX - x, dy = centerY - y;
        return radius > 0 && dx * dx + dy * dy <= radius * radius
                && Math.abs(centerZ - z) <= zTolerance;
    }

    private static boolean covers(IsoObject object, double x, double y, double z) {
        if (object == null) return false;
        IsoGridSquare square = object.getSquare();
        if (square == null) return false;
        IsoSprite sprite = object.getSprite();
        IsoSpriteGrid grid = sprite == null ? null : sprite.getSpriteGrid();
        if (grid != null && grid.getWidth() > 0 && grid.getHeight() > 0) {
            int gridX = grid.getSpriteGridPosX(sprite);
            int gridY = grid.getSpriteGridPosY(sprite);
            int gridZ = grid.getSpriteGridPosZ(sprite);
            if (containsGridTile(square.getX(), square.getY(), square.getZ(),
                    grid.getWidth(), grid.getHeight(), grid.getLevels(), gridX, gridY, gridZ,
                    floor(x), floor(y), floor(z))) return true;
        }

        double radius = modelRadius(object);
        if (radius <= 0.5) return false;
        double centerX = object.getX(), centerY = object.getY();
        return Math.abs(x - centerX) <= radius && Math.abs(y - centerY) <= radius
                && Math.abs(z - object.getZ()) <= Math.max(1.0, radius * 2.0);
    }

    private static double modelRadius(IsoObject object) {
        try {
            var spriteModel = object.getSpriteModel();
            if (spriteModel == null || spriteModel.getModelScriptName() == null) return 0;
            var modelScript = zombie.scripting.ScriptManager.instance
                    .getModelScript(spriteModel.getModelScriptName());
            if (modelScript == null || modelScript.loadedModel == null
                    || modelScript.loadedModel.mesh == null) return 0;
            Vector3f min = modelScript.loadedModel.mesh.minXyz;
            Vector3f max = modelScript.loadedModel.mesh.maxXyz;
            if (min == null || max == null) return 0;
            double scale = Math.abs(spriteModel.getScale() * modelScript.scale);
            return radiusFromModelBounds(min.x, max.x, min.y, max.y, scale);
        } catch (RuntimeException ignored) {
            return 0;
        }
    }

    static double animalRadius(IsoDeadBody body) {
        double fromSize = radiusFromAnimalSize(body.getAnimalSize());
        double fromModel = modelRadius(body);
        return Math.min(MAX_ANIMAL_RADIUS, Math.max(fromSize, fromModel));
    }

    private static double distanceSquared(IsoObject object, double x, double y, double z) {
        double dx = object.getX() - x, dy = object.getY() - y, dz = object.getZ() - z;
        return dx * dx + dy * dy + dz * dz;
    }

    private static int floor(double value) { return (int) Math.floor(value); }

    private static synchronized void trace(String message) {
        if (!TRACE_ENABLED) return;
        if (traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        System.out.println("[ChilaSeda_ViewpointModelFootprint] " + message);
    }

    private ViewpointModelFootprintTarget() { }
}
