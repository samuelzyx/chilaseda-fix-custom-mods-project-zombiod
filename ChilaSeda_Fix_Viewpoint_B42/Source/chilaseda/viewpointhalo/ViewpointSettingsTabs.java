package chilaseda.viewpointhalo;

import imgui.ImGui;
import imgui.ImVec2;
import me.zed_0xff.zombie_buddy.Patch;
import zombie.debug.DebugLog;

import java.lang.reflect.Method;

/** Translates visible tab labels while leaving page-and-index widget IDs intact. */
@Patch(className = "viewpoint.platform.Widgets", methodName = "pages", warmUp = true)
public final class ViewpointSettingsTabs {
    public static volatile boolean TRACE_ENABLED = false;
    private static final int MAX_TRACE_LINES = 24;
    private static int traceLines;
    private static final Method THEME_SCALE = themeScaleMethod();

    @Patch.OnEnter
    public static void translateVisibleTabs(@Patch.Argument(value = 1, readOnly = false) String[] labels) {
        if (labels == null) return;
        for (int i = 0; i < labels.length; i++) {
            labels[i] = ViewpointSettingsPageScope.translate(labels[i]);
        }
        centerVisibleTabs(labels);
    }

    static void centerVisibleTabs(String[] labels) {
        if (labels == null || labels.length < 2) return;
        if (THEME_SCALE == null) {
            trace("event=center result=fallback reason=theme-scale-unavailable");
            return;
        }
        try {
            float startX = ImGui.getCursorScreenPosX();
            float y = ImGui.getCursorScreenPosY();
            float available = ImGui.getContentRegionAvailX();
            float scale = ((Number) THEME_SCALE.invoke(null)).floatValue();
            if (!Float.isFinite(scale) || scale <= 0f) {
                trace("event=center result=fallback reason=invalid-theme-scale");
                return;
            }

            float[] widths = new float[labels.length];
            for (int i = 0; i < labels.length; i++) {
                ImVec2 size = ImGui.calcTextSize(labels[i]);
                if (size == null || !Float.isFinite(size.x) || size.x < 0f) {
                    trace("event=center result=fallback reason=invalid-label-width");
                    return;
                }
                widths[i] = size.x;
            }

            float centeredX = ViewpointSettingsTabLayout.centeredStartX(
                    startX, available, widths, 18f * scale);
            if (centeredX == startX) {
                trace("event=center result=fallback reason=labels-exceed-region");
                return;
            }
            ImGui.setCursorScreenPos(centeredX, y);
            trace("event=center result=applied count=" + labels.length
                    + " offset=" + (centeredX - startX));
        } catch (Throwable failure) {
            trace("event=center result=fallback reason=" + failure.getClass().getSimpleName());
        }
    }

    private static Method themeScaleMethod() {
        try {
            Method method = Class.forName("viewpoint.platform.Theme").getDeclaredMethod("scale");
            method.setAccessible(true);
            return method;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static void trace(String message) {
        if (!TRACE_ENABLED || traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        DebugLog.log("[ChilaSeda_ViewpointSettingsTabs] " + message);
    }

    private ViewpointSettingsTabs() { }
}
