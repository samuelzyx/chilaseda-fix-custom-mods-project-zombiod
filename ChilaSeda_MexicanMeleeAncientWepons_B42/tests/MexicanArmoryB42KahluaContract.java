import java.nio.file.Files;
import java.nio.file.Path;
import java.io.File;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.lang.reflect.Field;
import java.util.stream.Stream;
import java.util.ArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.xml.parsers.DocumentBuilderFactory;

import zombie.ZomboidFileSystem.PZModFolder;
import zombie.scripting.ScriptParser;
import zombie.scripting.ScriptParser.Block;
import zombie.scripting.objects.Fixing;
import zombie.scripting.objects.ItemTag;
import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class MexicanArmoryB42KahluaContract {
    private static int countBlocks(Block parent, String type) {
        int count = 0;
        for (Block child : parent.children) {
            if (type.equals(child.type)) count++;
            count += countBlocks(child, type);
        }
        return count;
    }

    private static Block findBlock(Block parent, String type, String id) {
        for (Block child : parent.children) {
            if (type.equals(child.type) && id.equals(child.id)) return child;
            Block nested = findBlock(child, type, id);
            if (nested != null) return nested;
        }
        return null;
    }

    private static void collectBlocks(Block parent, String type, ArrayList<Block> found) {
        for (Block child : parent.children) {
            if (type.equals(child.type)) found.add(child);
            collectBlocks(child, type, found);
        }
    }

    private static String value(Block block, String key) {
        if (block == null) return null;
        for (ScriptParser.Value value : block.values) {
            if (key.equalsIgnoreCase(value.getKey().trim())) return value.getValue().trim();
        }
        return null;
    }

    private static void assertItemType(Block script, String id, String expected) {
        Block item = findBlock(script, "item", id);
        String actual = value(item, "ItemType");
        if (!expected.equalsIgnoreCase(actual)) {
            throw new AssertionError("B42 item type missing or invalid: " + id + "=" + actual
                    + " expected=" + expected);
        }
    }

    private static void parseAllMedia(Path mediaRoot, KahluaTable environment) throws Exception {
        Path scriptsRoot = mediaRoot.resolve("scripts");
        if (Files.isDirectory(scriptsRoot)) {
            try (Stream<Path> files = Files.walk(scriptsRoot)) {
                for (Path script : files.filter(Files::isRegularFile)
                        .filter(path -> path.toString().toLowerCase().endsWith(".txt")).toList()) {
                    if (ScriptParser.parse(Files.readString(script)) == null) {
                        throw new AssertionError("B42 ScriptParser returned null for " + script);
                    }
                }
            }
        }
        Path sandbox = mediaRoot.resolve("sandbox-options.txt");
        if (Files.isRegularFile(sandbox) && ScriptParser.parse(Files.readString(sandbox)) == null) {
            throw new AssertionError("B42 ScriptParser returned null for " + sandbox);
        }
        try (Stream<Path> files = Files.walk(mediaRoot)) {
            for (Path xml : files.filter(Files::isRegularFile)
                    .filter(path -> path.toString().toLowerCase().endsWith(".xml")).toList()) {
                DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
                factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
                factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
                factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
                factory.newDocumentBuilder().parse(xml.toFile());
            }
        }
        Path luaRoot = mediaRoot.resolve("lua");
        if (Files.isDirectory(luaRoot)) {
            try (Stream<Path> files = Files.walk(luaRoot)) {
                for (Path lua : files.filter(Files::isRegularFile)
                        .filter(path -> path.toString().toLowerCase().endsWith(".lua")).toList()) {
                    LuaCompiler.loadstring(Files.readString(lua), lua.toString(), environment);
                }
            }
        }
    }

    private static void assertPublicMethod(String className, String methodName, Class<?>... parameters)
            throws Exception {
        Method method = Class.forName(className).getMethod(methodName, parameters);
        if (!Modifier.isPublic(method.getModifiers())) {
            throw new AssertionError(className + "." + methodName + " is not public");
        }
    }

    private static void assertPublicField(String className, String fieldName) throws Exception {
        Field field = Class.forName(className).getField(fieldName);
        if (!Modifier.isPublic(field.getModifiers())) {
            throw new AssertionError(className + "." + fieldName + " is not public");
        }
    }

    private static void verifyB42PublicApi() throws Exception {
        Field sharpenableTag = ItemTag.class.getField("SHARPENABLE");
        if (!Modifier.isPublic(sharpenableTag.getModifiers())
                || !Modifier.isStatic(sharpenableTag.getModifiers())
                || sharpenableTag.getType() != ItemTag.class) {
            throw new AssertionError("B42 ItemTag.SHARPENABLE is unavailable or has an unexpected type");
        }
        assertPublicMethod("zombie.scripting.objects.Item", "hasTag", ItemTag.class);
        assertPublicMethod("zombie.inventory.InventoryItem", "isSharpenable");
        assertPublicMethod("zombie.scripting.objects.Item", "getWorldStaticModel");
        assertPublicMethod("zombie.scripting.objects.Item", "getWeaponSprite");
        assertPublicMethod("zombie.scripting.objects.Item", "getMaxRange");
        assertPublicMethod("zombie.scripting.objects.Item", "getMinAngle");
        assertPublicField("zombie.scripting.objects.Item", "weaponLength");
        assertPublicMethod("zombie.scripting.ScriptManager", "getModelScript", String.class);
        assertPublicMethod("zombie.scripting.objects.ModelScript", "getMeshName");
        assertPublicMethod("zombie.scripting.objects.ModelScript", "getTextureName");
        assertPublicMethod("zombie.scripting.objects.ModelScript", "getAttachmentById", String.class);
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
                || !modFolder.common.canonicalFile.toPath().toAbsolutePath().normalize()
                        .equals(commonMediaPath.toAbsolutePath().normalize())) {
            throw new AssertionError("B42 did not resolve the local common/media copy");
        }
        if (Files.isSymbolicLink(commonMediaPath)) {
            throw new AssertionError("common/media must not escape the shim folder through a link");
        }
        if (!new File(modFolder.common.canonicalFile, "scripts/MexicanMeleeAncientWepons_items.txt").isFile()) {
            throw new AssertionError("B42 media path cannot see the copied Workshop item scripts");
        }
        Path recipePath = commonMediaPath.resolve("scripts/MexicanMeleeAncientWepons_recetas.txt");
        Block recipeScript = ScriptParser.parse(Files.readString(recipePath));
        if (recipeScript == null || countBlocks(recipeScript, "craftRecipe") != 12) {
            throw new AssertionError("B42 parser did not read all 12 converted craft recipes");
        }
        Path weaponPath = commonMediaPath.resolve("scripts/MexicanMeleeAncientWepons_armas.txt");
        Block weaponScript = ScriptParser.parse(Files.readString(weaponPath));
        if (weaponScript == null || countBlocks(weaponScript, "item") != 16) {
            throw new AssertionError("B42 parser did not read all 16 adjusted weapon definitions");
        }
        String[] weaponIds = {
                "macuahitultdemano", "hachadesilex", "hachadecobre", "hachaobsidiana",
                "espadamacuahuitl", "cuchillotecpal", "lanzateputzopilli", "espadaezilacatzin",
                "lanzadenamor", "espadaderosita", "masodeplebeyo", "garrotedeguerrero",
                "cuauhololli", "bateconobsidiana", "bateconsilex", "armamaya"
        };
        String[] weaponCategories = {
                "base:longblade", "base:axe", "base:axe", "base:axe",
                "base:longblade", "base:smallblade", "base:improvised;base:spear",
                "base:longblade", "base:improvised;base:spear", "base:longblade",
                "base:smallblunt", "base:smallblunt", "base:improvised;base:blunt",
                "base:improvised;base:blunt", "base:improvised;base:blunt", "base:smallblade"
        };
        String[] numericFields = {"CriticalChance", "MinDamage", "MaxDamage", "MinRange", "MaxRange"};
        for (int i = 0; i < weaponIds.length; i++) {
            String weaponId = weaponIds[i];
            assertItemType(weaponScript, weaponId, "base:weapon");
            Block weapon = findBlock(weaponScript, "item", weaponId);
            if (!weaponId.equals(value(weapon, "WeaponSprite"))
                    || value(weapon, "WorldStaticModel") != null) {
                throw new AssertionError("B42 weapon must use WeaponSprite and its native world attachment: "
                        + weaponId);
            }
            if (!weaponCategories[i].equals(value(weapon, "Categories"))) {
                throw new AssertionError("B42 weapon category is invalid for " + weaponId + ": "
                        + value(weapon, "Categories"));
            }
            for (String field : numericFields) {
                String raw = value(weapon, field);
                try {
                    if (raw == null || !Double.isFinite(Double.parseDouble(raw))) throw new NumberFormatException();
                } catch (NumberFormatException invalid) {
                    throw new AssertionError("B42 weapon field is missing or nonnumeric: "
                            + weaponId + "." + field + "=" + raw);
                }
            }
            if (Double.parseDouble(value(weapon, "MaxDamage")) < Double.parseDouble(value(weapon, "MinDamage"))
                    || Double.parseDouble(value(weapon, "MaxRange")) < Double.parseDouble(value(weapon, "MinRange"))) {
                throw new AssertionError("B42 weapon damage/reach interval is inverted: " + weaponId);
            }
            String damageCategory = value(weapon, "DamageCategory");
            if (value(weapon, "SwingAnim") == null
                    || (damageCategory != null && !damageCategory.matches("(?i)(Slash|Blunt|Pierce)"))) {
                throw new AssertionError("B42 weapon combat animation or damage category is invalid: " + weaponId);
            }
        }
        Path[] convertedItems = {
                commonMediaPath.resolve("scripts/MexicanMeleeAncientWepons_items.txt"),
                commonMediaPath.resolve("scripts/MexicanMeleeAncientWepons_literature.txt"),
                commonMediaPath.resolve("scripts/clothing/MexicanMeleeAncientWepons_clothing_hats.txt"),
                commonMediaPath.resolve("scripts/clothing/MexicanMeleeAncientWepons_clothing_shoes.txt"),
                commonMediaPath.resolve("scripts/clothing/MexicanMeleeAncientWepons_clothing_suits.txt")
        };
        String[][] convertedIds = {
                {"obsidiana", "silex"}, {"revista"},
                {"jaguar_mascara", "pantera_mascara", "aguila_mascara", "cuextecalt_casco", "zitla_casco", "tlacochcalcatl_casco"},
                {"chanclasprehispanicas"},
                {"jaguarcuerpo", "pantera_cuerpo", "aguilacuerpo", "cuextecaltcuerpo", "zitla_cuerpo", "tlacochcalcatlcuerpo", "tlamanicuerpo", "quachicquehcuerpo", "tapa_raboz", "taparabozrojo", "taparabozverde"}
        };
        String[] convertedTypes = {"base:normal", "base:literature", "base:clothing", "base:clothing", "base:clothing"};
        for (int i = 0; i < convertedItems.length; i++) {
            Block parsed = ScriptParser.parse(Files.readString(convertedItems[i]));
            for (String id : convertedIds[i]) assertItemType(parsed, id, convertedTypes[i]);
        }
        Path repairPath = commonMediaPath.resolve("scripts/MexicanMeleeAncientWepons_reparado.txt");
        String repairText = Files.readString(repairPath);
        int repairBodyStart = repairText.indexOf('{');
        int repairBodyEnd = repairText.lastIndexOf('}');
        if (repairBodyStart < 0 || repairBodyEnd <= repairBodyStart) {
            throw new AssertionError("B42 repair script module wrapper is malformed");
        }
        ScriptParser.parse(repairText);
        Matcher repairMatcher = Pattern.compile("(?s)fixing\\s+([^,{]+),\\s*\\{([^}]*)}").matcher(repairText);
        ArrayList<Fixing> loadedFixings = new ArrayList<>();
        while (repairMatcher.find()) {
            Fixing fixing = new Fixing();
            fixing.Load(repairMatcher.group(1).trim(), "{" + repairMatcher.group(2) + "}");
            if (fixing.getRequiredItem() == null || fixing.getRequiredItem().size() != 1
                    || fixing.getFixers().size() != 1) {
                throw new AssertionError("B42 did not load required item and fixer for " + repairMatcher.group(1));
            }
            String required = fixing.getRequiredItem().get(0);
            if (!required.startsWith("MexicanMeleeAncientWepons.")) {
                throw new AssertionError("B42 repair required item is not fully qualified: " + required);
            }
            String requiredId = required.substring("MexicanMeleeAncientWepons.".length());
            if (findBlock(weaponScript, "item", requiredId) == null) {
                throw new AssertionError("B42 repair points to an undefined weapon item: " + required);
            }
            String fixerType = fixing.getFixers().get(0).getFixerName();
            if (!fixerType.startsWith("MexicanMeleeAncientWepons.")) {
                throw new AssertionError("B42 repair material is not fully qualified: " + fixerType);
            }
            String fixerId = fixerType.substring("MexicanMeleeAncientWepons.".length());
            boolean materialExists = false;
            for (Path convertedItem : convertedItems) {
                Block itemScript = ScriptParser.parse(Files.readString(convertedItem));
                if (findBlock(itemScript, "item", fixerId) != null) materialExists = true;
            }
            if (!materialExists) {
                throw new AssertionError("B42 repair points to an undefined material item: " + fixerType);
            }
            loadedFixings.add(fixing);
        }
        if (loadedFixings.size() != 12) {
            throw new AssertionError("B42 Fixing.Load did not load all 12 repairs; found=" + loadedFixings.size());
        }
        Path modelPath = commonMediaPath.resolve("scripts/MexicanMeleeAncientWepons_modelos.txt");
        Block modelScript = ScriptParser.parse(Files.readString(modelPath));
        if (modelScript == null || countBlocks(modelScript, "model") < 16
                || countBlocks(modelScript, "attachment") < 32) {
            throw new AssertionError("B42 parser did not read weapon models with world and held attachments");
        }
        parseAllMedia(commonMediaPath, environment);
        parseAllMedia(versionMediaPath, environment);
        verifyB42PublicApi();
        System.out.println("Mexican Armory B42 Kahlua contract passed");
        System.out.println("B42 PZModFolder resolves local media and parses 12 recipes and repairs, 16 weapons, and attached weapon models");
        System.out.println("All audited B42 Java methods are public with the expected parameters");
        Object diagnostics = environment.rawget("CONTRACT_DIAGNOSTICS");
        if (diagnostics instanceof String text && !text.isEmpty()) {
            System.out.println(text);
        }
    }
}
