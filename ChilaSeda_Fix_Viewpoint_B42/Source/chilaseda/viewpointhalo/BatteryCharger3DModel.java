package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import viewpoint.packs.ModelPacks;
import viewpoint.packs.PackBind;
import viewpoint.render.PackModel;
import zombie.iso.IsoObject;
import zombie.iso.objects.IsoCarBatteryCharger;

import java.util.concurrent.atomic.AtomicBoolean;

/** Supplies authored third-person models for empty and connected battery chargers. */
@Patch(className = "viewpoint.world.PackGather", methodName = "bind", warmUp = true, strictMatch = false)
public final class BatteryCharger3DModel {
    // Viewpoint indexes this resource pack under pack.properties' id, not the owning PZ mod ID.
    private static final String PACK_ID = "chilaseda-battery-charger";
    private static final boolean TRACE_BIND_SUCCESS = true;
    private static final AtomicBoolean WARNED = new AtomicBoolean();
    private static final AtomicBoolean EMPTY_BIND_REPORTED = new AtomicBoolean();
    private static final AtomicBoolean CONNECTED_BIND_REPORTED = new AtomicBoolean();
    private static volatile PackBind emptyBind;
    private static volatile PackBind connectedBind;

    @Patch.OnEnter(skipOn = true)
    public static boolean skipSpriteBindingForCharger(@Patch.Argument(0) IsoObject object) {
        return skipSpriteBindingForChargerBridge(object);
    }

    /** Public bridge for the callback copied into Viewpoint's package. */
    public static boolean skipSpriteBindingForChargerBridge(IsoObject object) {
        return object instanceof IsoCarBatteryCharger && bindFor((IsoCarBatteryCharger) object) != null;
    }

    @Patch.OnExit
    public static void provideChargerModel(
            @Patch.Argument(0) IsoObject object,
            @Patch.Return(readOnly = false) PackBind result) {
        result = provideChargerModelBridge(object, result);
    }

    /** Public bridge for the callback copied into Viewpoint's package. */
    public static PackBind provideChargerModelBridge(IsoObject object, PackBind result) {
        if (object instanceof IsoCarBatteryCharger) {
            PackBind bind = bindFor((IsoCarBatteryCharger) object);
            if (bind != null) return bind;
        }
        return result;
    }

    // PackGather.bind is private and skips ModelPacks.provide for unregistered/null sprites.
    public static PackBind bindFor(IsoCarBatteryCharger charger) {
        boolean connected = charger.getBattery() != null;
        PackBind cached = connected ? connectedBind : emptyBind;
        if (cached != null) return cached;

        String modelId = connected ? "charger_connected" : "charger_empty";
        PackModel model = ModelPacks.model(PACK_ID, modelId);
        if (model == null) {
            warnOnce("event=bind result=fallback reason=resource-pack-missing-or-inactive pack="
                    + PACK_ID + " model=" + modelId);
            return null;
        }

        cached = new PackBind(model, 0.0f, 0.0f, 0.0f, 0.0f, 1.0f);
        if (connected) connectedBind = cached;
        else emptyBind = cached;
        reportBind(connected);
        return cached;
    }

    private static void reportBind(boolean connected) {
        if (!TRACE_BIND_SUCCESS) return;
        AtomicBoolean reported = connected ? CONNECTED_BIND_REPORTED : EMPTY_BIND_REPORTED;
        if (reported.compareAndSet(false, true)) {
            System.out.println("[ChilaSeda_ViewpointBatteryCharger3D] event=bind state="
                    + (connected ? "connected" : "empty") + " result=bound");
        }
    }

    private static void warnOnce(String message) {
        if (WARNED.compareAndSet(false, true)) {
            System.out.println("[ChilaSeda_ViewpointBatteryCharger3D] " + message);
        }
    }

    private BatteryCharger3DModel() { }
}
