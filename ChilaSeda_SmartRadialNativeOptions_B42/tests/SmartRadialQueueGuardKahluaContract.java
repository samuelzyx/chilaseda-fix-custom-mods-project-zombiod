import java.nio.file.Files;
import java.nio.file.Path;

import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class SmartRadialQueueGuardKahluaContract {
    private static KahluaThread thread;
    private static KahluaTable environment;

    public static void main(String[] args) throws Exception {
        J2SEPlatform platform = new J2SEPlatform();
        environment = platform.newEnvironment();
        thread = new KahluaThread(platform, environment);
        thread.debugOwnerThread = Thread.currentThread();
        run(Path.of(args[0]));
        run(Path.of(args[1]));
        run(Path.of(args[2]));
    }

    private static void run(Path path) throws Exception {
        String source = Files.readString(path);
        LuaClosure chunk = LuaCompiler.loadstring(source, path.toString(), environment);
        thread.call(chunk, new Object[0]);
    }
}
