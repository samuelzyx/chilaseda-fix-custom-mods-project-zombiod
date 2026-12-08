import java.nio.file.Files;
import java.nio.file.Path;
import java.io.File;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;

import zombie.ZomboidFileSystem.PZModFolder;
import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class MexicanArmoryB42KahluaContract {
    private static void assertPublicMethod(String className, String methodName, Class<?>... parameters)
            throws Exception {
        Method method = Class.forName(className).getMethod(methodName, parameters);
        if (!Modifier.isPublic(method.getModifiers())) {
            throw new AssertionError(className + "." + methodName + " is not public");
        }
    }

    private static void verifyB42PublicApi() throws Exception {
        assertPublicMethod("zombie.inventory.ItemContainer", "AddItems", String.class, int.class);
        assertPublicMethod("zombie.characters.IsoGameCharacter", "getOutfitName");
        assertPublicMethod("zombie.characters.IsoGameCharacter", "getInventory");
        assertPublicMethod("zombie.characters.IsoGameCharacter", "isTimedActionInstant");
        assertPublicMethod("zombie.inventory.InventoryItem", "IsDrainable");
        assertPublicMethod("zombie.inventory.InventoryItem", "getConditionMax");
        assertPublicMethod("zombie.inventory.InventoryItem", "setCondition", int.class);
        assertPublicMethod("zombie.inventory.InventoryItem", "getFullType");
        assertPublicMethod("zombie.inventory.InventoryItem", "getDisplayName");
        assertPublicMethod("zombie.inventory.InventoryItem", "getTexture");
        assertPublicMethod("zombie.inventory.InventoryItem", "isBroken");
        assertPublicMethod("zombie.inventory.InventoryItem", "setName", String.class);
        assertPublicMethod("zombie.inventory.types.DrainableComboItem", "setUsedDelta", float.class);
        assertPublicMethod("zombie.inventory.types.Food", "getBaseHunger");
        assertPublicMethod("zombie.inventory.types.Food", "setBaseHunger", float.class);
        assertPublicMethod("zombie.inventory.types.Food", "getHungChange");
        assertPublicMethod("zombie.inventory.types.Food", "setHungChange", float.class);
        assertPublicMethod("zombie.inventory.types.Food", "getCarbohydrates");
        assertPublicMethod("zombie.inventory.types.Food", "setCarbohydrates", float.class);
        assertPublicMethod("zombie.inventory.types.Food", "getLipids");
        assertPublicMethod("zombie.inventory.types.Food", "setLipids", float.class);
        assertPublicMethod("zombie.inventory.types.Food", "getProteins");
        assertPublicMethod("zombie.inventory.types.Food", "setProteins", float.class);
        assertPublicMethod("zombie.inventory.types.Food", "getCalories");
        assertPublicMethod("zombie.inventory.types.Food", "setCalories", float.class);
        assertPublicMethod("zombie.inventory.types.Food", "getUnhappyChange");
        assertPublicMethod("zombie.inventory.types.Food", "setUnhappyChange", float.class);
        assertPublicMethod("zombie.core.textures.Texture", "getName");
        assertPublicMethod("java.util.ArrayList", "size");
        assertPublicMethod("java.util.ArrayList", "get", int.class);
    }

    public static void main(String[] args) throws Exception {
        Path luaPath = Path.of(args[0]);
        String lua = Files.readString(luaPath);
        J2SEPlatform platform = new J2SEPlatform();
        KahluaTable environment = platform.newEnvironment();
        LuaClosure chunk = LuaCompiler.loadstring(lua, luaPath.toString(), environment);
        KahluaThread thread = new KahluaThread(platform, environment);
        thread.debugOwnerThread = Thread.currentThread();
        thread.call(chunk, new Object[0]);
        Object result = environment.rawget("CONTRACT_RESULT");
        if (!Boolean.TRUE.equals(result)) {
            throw new AssertionError("Mexican Armory B42 Kahlua contract failed: "
                    + environment.rawget("CONTRACT_ERROR"));
        }
        PZModFolder modFolder = new PZModFolder();
        Path commonMediaPath = Path.of(args[1]);
        Path versionMediaPath = Path.of(args[2]);
        modFolder.setWithCatch(commonMediaPath.toFile(), versionMediaPath.toFile());
        if (modFolder.common.canonicalFile == null
                || !modFolder.common.canonicalFile.toPath().equals(commonMediaPath.toRealPath())) {
            throw new AssertionError("B42 did not resolve the common/media junction");
        }
        if (!new File(modFolder.common.canonicalFile, "scripts/MexicanMeleeAncientWepons_items.txt").isFile()) {
            throw new AssertionError("B42 media path cannot see the Workshop item scripts");
        }
        verifyB42PublicApi();
        System.out.println("Mexican Armory B42 Kahlua contract passed");
        System.out.println("B42 PZModFolder resolves the original Workshop media junction");
        System.out.println("All audited B42 Java methods are public with the expected parameters");
        Object diagnostics = environment.rawget("CONTRACT_DIAGNOSTICS");
        if (diagnostics instanceof String text && !text.isEmpty()) {
            System.out.println(text);
        }
    }
}
