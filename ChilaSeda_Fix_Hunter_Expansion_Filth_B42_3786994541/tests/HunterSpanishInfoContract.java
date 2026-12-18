import java.nio.file.Files;
import java.nio.file.Path;

import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class HunterSpanishInfoContract {
    public static void main(String[] args) throws Exception {
        Path fixturePath = Path.of(args[0]);
        String fixture = Files.readString(fixturePath);
        J2SEPlatform platform = new J2SEPlatform();
        KahluaTable environment = platform.newEnvironment();
        LuaClosure chunk = LuaCompiler.loadstring(fixture, fixturePath.toString(), environment);
        KahluaThread thread = new KahluaThread(platform, environment);
        thread.debugOwnerThread = Thread.currentThread();
        thread.call(chunk, new Object[0]);
        if (!Boolean.TRUE.equals(environment.rawget("CONTRACT_RESULT"))) {
            throw new AssertionError("Hunter Spanish info contract failed: "
                    + environment.rawget("CONTRACT_ERROR"));
        }
        System.out.println("Hunter Expansion Spanish info contract passed");
        System.out.println("Four page titles, translated content, images, spacing markup, and bounded traces verified");
    }
}
