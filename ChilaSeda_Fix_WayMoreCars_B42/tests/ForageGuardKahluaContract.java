import java.nio.file.Files;
import java.nio.file.Path;

import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class ForageGuardKahluaContract {
    public static void main(String[] args) throws Exception {
        Path luaPath = Path.of(args[0]);
        String guard = Files.readString(luaPath);
        String contract = """
                require = function(_) end
                forageSystem = {
                    processEntries = function(zone, entries)
                        local output = {}
                        for name, entry in pairs(entries) do
                            local d = entry.definition
                            local chance = d.zones[zone] * d.validMonths[5]
                                * (100 + d.rainChance + d.hasRainedChance + d.snowChance) / 100
                                * (100 + d.dayChance) / 100
                            output[name] = chance
                        end
                        return output
                    end
                }
                getGameTime = function() return { getMonth = function() return 4 end } end
                """ + guard + """
                local goodDef = { zones = { Forest = 2 }, validMonths = { [5] = 1 },
                    rainChance = 0, hasRainedChance = 0, snowChance = 0, dayChance = 0, nightChance = 0 }
                local goodEntry = { definition = goodDef }
                local normal = forageSystem.processEntries("Forest", { Good = goodEntry })
                assert(normal.Good == 2, "valid chance changed")
                assert(goodDef.zones.Forest == 2, "valid definition mutated")

                local badDef = { zones = { Forest = 2 }, validMonths = { [5] = 1 },
                    rainChance = 0, hasRainedChance = 0, snowChance = 0, dayChance = 0, nightChance = 0 }
                local badEntry = { definition = badDef }
                local recovered = forageSystem.processEntries("HydeCoSewer", { Bad = badEntry })
                assert(recovered.Bad == 0, "invalid zone chance did not safely become zero")
                assert(badDef.zones.HydeCoSewer == nil, "guard mutated shared definition")

                local malformed = forageSystem.processEntries("Forest", { Broken = { definition = nil } })
                assert(malformed.Broken == 0, "malformed definition was not isolated")
                CONTRACT_RESULT = true
                """;
        J2SEPlatform platform = new J2SEPlatform();
        KahluaTable environment = platform.newEnvironment();
        LuaClosure chunk = LuaCompiler.loadstring(contract, "WayMoreCarsForageGuard.contract.lua", environment);
        KahluaThread thread = new KahluaThread(platform, environment);
        thread.debugOwnerThread = Thread.currentThread();
        thread.call(chunk, new Object[0]);
        if (!Boolean.TRUE.equals(environment.rawget("CONTRACT_RESULT"))) {
            throw new AssertionError("WayMoreCars forage guard contract failed");
        }
        System.out.println("WayMoreCars forage guard Kahlua contract passed");
    }
}
