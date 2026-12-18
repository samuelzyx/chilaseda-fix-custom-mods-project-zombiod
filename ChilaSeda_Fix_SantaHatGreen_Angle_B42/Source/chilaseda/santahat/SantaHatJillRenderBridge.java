package chilaseda.santahat;

import java.util.HashSet;
import java.util.Set;
import org.joml.Matrix4f;
import zombie.characters.IsoGameCharacter;
import zombie.characters.IsoPlayer;
import zombie.characters.WornItems.WornItem;
import zombie.core.skinnedmodel.model.ModelInstance;
import zombie.core.skinnedmodel.model.ModelInstanceRenderData;
import zombie.core.skinnedmodel.visual.ItemVisual;
import zombie.inventory.InventoryItem;

/** Public bridge used by the injected callback; all private work stays here. */
public final class SantaHatJillRenderBridge {
    public static final String GREEN_SANTA_HAT = "Base.Hat_SantaHatGreen";
    public static final String RED_SANTA_HAT = "Base.Hat_SantaHat";
    public static final String JILL_SKIN = "Base.RE3_Jill";
    public static final float ROTATION_DEGREES = 28.0f;
    public static final float LOWER_Z = 0.025f;
    private static final boolean TRACE_ENABLED = true;
    private static final int MAX_TRACE_LINES = 8;
    private static final Set<Integer> tracedCharacters = new HashSet<>();
    private static int traceLines;

    public static void adjustJillHat(ModelInstanceRenderData renderData) {
        if (renderData == null || renderData.modelInstance == null) return;
        ModelInstance modelInstance = renderData.modelInstance;
        ItemVisual itemVisual = modelInstance.getItemVisual();
        if (itemVisual == null) return;

        IsoGameCharacter character = modelInstance.character;
        boolean isPlayer = character instanceof IsoPlayer;
        boolean hasJillSkin = character != null && wearsJillSkin(character);
        String itemType = itemVisual.getItemType();
        if (!shouldAdjust(itemType, isPlayer, hasJillSkin)) return;

        applyJillHatTransform(renderData.xfrm);
        traceOnce(character, "result=adjusted item=" + itemType
                + " skin=" + JILL_SKIN
                + " rotationDeg=" + ROTATION_DEGREES
                + " lowerZ=" + LOWER_Z);
    }

    public static boolean shouldAdjust(String itemType, boolean isPlayer, boolean wearsJillSkin) {
        return isSantaHat(itemType) && isPlayer && wearsJillSkin;
    }

    public static boolean isSantaHat(String itemType) {
        return GREEN_SANTA_HAT.equals(itemType) || RED_SANTA_HAT.equals(itemType);
    }

    public static void applyJillHatTransform(Matrix4f transform) {
        if (transform == null) return;
        transform.translate(0.0f, 0.0f, -LOWER_Z)
                .rotateX((float) Math.toRadians(ROTATION_DEGREES));
    }

    private static boolean wearsJillSkin(IsoGameCharacter character) {
        for (WornItem wornItem : character.getWornItems().getItems()) {
            InventoryItem item = wornItem.getItem();
            if (item != null && JILL_SKIN.equals(item.getFullType())) return true;
        }
        return false;
    }

    private static synchronized void traceOnce(IsoGameCharacter character, String message) {
        if (!TRACE_ENABLED || traceLines >= MAX_TRACE_LINES) return;
        int key = System.identityHashCode(character);
        if (!tracedCharacters.add(key)) return;
        traceLines++;
        System.out.println("[ChilaSeda_SantaHatJillRender] " + message);
    }

    private SantaHatJillRenderBridge() { }
}
