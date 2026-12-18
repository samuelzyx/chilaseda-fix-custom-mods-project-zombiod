import java.nio.file.Files;
import java.nio.file.Path;

import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class FridgeCompartmentKahluaContract {
    public static void main(String[] args) throws Exception {
        Path luaPath = Path.of(args[0]);
        J2SEPlatform platform = new J2SEPlatform();
        KahluaTable environment = platform.newEnvironment();
        LuaClosure chunk = LuaCompiler.loadstring(Files.readString(luaPath), luaPath.toString(), environment);
        KahluaThread thread = new KahluaThread(platform, environment);
        thread.debugOwnerThread = Thread.currentThread();
        thread.call(chunk, new Object[0]);
        Object passed = environment.rawget("ChilaFridgeContractPassed");
        if (!Boolean.TRUE.equals(passed)) {
            Object detail = environment.rawget("ChilaFridgeContractError");
            throw new AssertionError("Fridge compartment Kahlua contract failed: " + detail);
        }
        System.out.println("Fridge compartment menu Kahlua contract passed");
    }
}
