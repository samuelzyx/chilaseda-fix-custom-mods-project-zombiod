import java.nio.file.Files;
import java.nio.file.Path;
import java.io.File;

import zombie.ZomboidFileSystem.PZModFolder;
import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class MexicanArmoryB42KahluaContract {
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
        System.out.println("Mexican Armory B42 Kahlua contract passed");
        System.out.println("B42 PZModFolder resolves the original Workshop media junction");
        Object diagnostics = environment.rawget("CONTRACT_DIAGNOSTICS");
        if (diagnostics instanceof String text && !text.isEmpty()) {
            System.out.println(text);
        }
    }
}
