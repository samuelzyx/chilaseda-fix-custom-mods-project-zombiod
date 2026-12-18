package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.iso.IsoObject;
import zombie.iso.objects.IsoCarBatteryCharger;
import zombie.iso.sprite.IsoSprite;

/** Skips invalid world objects before Viewpoint's context menu reaches the vanilla fetch logic. */
@Patch(className = "zombie.iso.ISWorldObjectContextMenuLogic", methodName = "fetch", warmUp = true)
public final class NullSpriteContextFetchGuard {
    private static volatile boolean warned;
    private static volatile boolean chargerAllowedReported;

    @Patch.OnEnter(skipOn = true)
    public static boolean skipObjectWithoutSpriteName(@Patch.Argument(1) IsoObject object) {
        return skipObjectWithoutSpriteNameBridge(object);
    }

    /** Public bridge for the callback copied into zombie.iso.ISWorldObjectContextMenuLogic. */
    public static boolean skipObjectWithoutSpriteNameBridge(IsoObject object) {
        if (object == null) {
            warnOnce("null world object");
            return true;
        }

        IsoSprite sprite = object.getSprite();
        boolean hasSpriteName = sprite != null && sprite.getName() != null;
        boolean skip = shouldSkipObjectWithoutSpriteName(object.getClass(), hasSpriteName);
        if (!skip) {
            if (!hasSpriteName && object instanceof IsoCarBatteryCharger) reportAllowedChargerOnce();
            return false;
        }

        warnOnce(object.getClass().getName());
        return skip;
    }

    public static boolean shouldSkipObjectWithoutSpriteName(Class<?> objectClass, boolean hasSpriteName) {
        if (objectClass == null) return true;
        return !IsoCarBatteryCharger.class.isAssignableFrom(objectClass) && !hasSpriteName;
    }

    private static void reportAllowedChargerOnce() {
        if (chargerAllowedReported) return;
        chargerAllowedReported = true;
        System.out.println("[ChilaSeda Viewpoint] Allowed sprite-less IsoCarBatteryCharger through context fetch");
    }

    public static void warnOnce(String objectType) {
        if (warned) return;
        warned = true;
        System.out.println("[ChilaSeda Viewpoint] Skipped world-object menu fetch without a sprite name: " + objectType);
    }

    private NullSpriteContextFetchGuard() { }
}
