import java.nio.file.Files;
import java.nio.file.Path;

import se.krka.kahlua.j2se.J2SEPlatform;
import se.krka.kahlua.luaj.compiler.LuaCompiler;
import se.krka.kahlua.vm.KahluaTable;
import se.krka.kahlua.vm.KahluaThread;
import se.krka.kahlua.vm.LuaClosure;

public final class AnomalousStormHudVisibilityKahluaContract {
    private static final String PRELUDE = """
            require = function() end
            local startup = {}
            Events = { OnGameStart = { Add = function(callback) startup[#startup + 1] = callback end } }
            ISUIElement = {}
            function ISUIElement:derive(name) return setmetatable({}, { __index = self }) end
            function ISUIElement:initialise() end
            function ISUIElement:backMost() end
            function ISUIElement:new(x, y, width, height)
                return setmetatable({ width = width, height = height, visible = true }, { __index = self })
            end
            function ISUIElement:setVisible(visible) self.visible = visible end
            function ISUIElement:isVisible() return self.visible end
            function ISUIElement:removeFromUIManager() self.removed = true end
            function ISUIElement:setWidth(width) self.width = width end
            function ISUIElement:setHeight(height) self.height = height end
            function ISUIElement:drawRect() end
            UIElement = { new = function() return {} end }
            getCore = function() return { getScreenWidth = function() return 1920 end,
                getScreenHeight = function() return 1080 end } end
            local originalCalls = 0
            ISUIHandler = { allUIVisible = true, setVisibleAllUI = function(visible)
                originalCalls = originalCalls + 1
                ISUIHandler.allUIVisible = visible
                local overlay = ChilaSeda_AnomalousStorm_Rect.instance
                if overlay then overlay:setVisible(visible) end
            end }
            """;

    private static final String ASSERTIONS = """
            for _, callback in ipairs(startup) do callback() end
            local overlay = ChilaSeda_AnomalousStorm_Rect:new(0.3, 1, 0, 0)
            overlay:initialise()
            assert(ISUIHandler.chilaSedaStormVisibilityHook == true, "HUD visibility hook was not installed")
            ISUIHandler.setVisibleAllUI(false)
            assert(ISUIHandler.allUIVisible == false, "HUD hide state was not preserved")
            assert(overlay:isVisible() == true, "red storm overlay must remain visible while HUD is hidden")
            ISUIHandler.setVisibleAllUI(true)
            assert(overlay:isVisible() == true, "overlay should remain visible when HUD is restored")
            overlay:setAlpha(0)
            assert(ChilaSeda_AnomalousStorm_Rect.instance == nil, "finished storm overlay should be removed")
            ISUIHandler.setVisibleAllUI(false)
            assert(originalCalls == 3, "wrapped UI handler must delegate every toggle once")
            print("Anomalous storm HUD visibility contract assertions passed")
            """;

    public static void main(String[] args) throws Exception {
        String lua = Files.readString(Path.of(args[0]));
        J2SEPlatform platform = new J2SEPlatform();
        KahluaTable environment = platform.newEnvironment();
        LuaClosure chunk = LuaCompiler.loadstring(PRELUDE + "\n" + lua + "\n" + ASSERTIONS,
                "AnomalousStormHudVisibility.contract.lua", environment);
        KahluaThread thread = new KahluaThread(platform, environment);
        thread.debugOwnerThread = Thread.currentThread();
        thread.call(chunk, new Object[0]);
        System.out.println("Anomalous storm HUD visibility Kahlua contract passed");
    }
}
