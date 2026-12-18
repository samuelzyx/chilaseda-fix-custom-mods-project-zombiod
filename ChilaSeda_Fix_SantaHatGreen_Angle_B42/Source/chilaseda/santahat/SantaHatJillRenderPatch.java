package chilaseda.santahat;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.core.skinnedmodel.model.ModelInstanceRenderData;

/** Applies the Jill-only Santa hat transform to this render instance. */
@Patch(className = "zombie.core.skinnedmodel.model.ModelInstanceRenderData",
        methodName = "initModel", warmUp = true, strictMatch = false)
public final class SantaHatJillRenderPatch {
    @Patch.OnExit
    public static void adjustJillHatCallback(@Patch.This ModelInstanceRenderData renderData) {
        SantaHatJillRenderBridge.adjustJillHat(renderData);
    }

    private SantaHatJillRenderPatch() { }
}
