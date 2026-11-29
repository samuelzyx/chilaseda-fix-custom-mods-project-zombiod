package chilaseda.viewpointhalo;

/** Width-based centering for Viewpoint's native settings tab row. */
public final class ViewpointSettingsTabLayout {
    public static float centeredStartX(float startX, float availableWidth, float[] labelWidths, float spacing) {
        if (!Float.isFinite(startX)
                || !Float.isFinite(availableWidth)
                || availableWidth <= 0f
                || !Float.isFinite(spacing)
                || spacing < 0f
                || labelWidths == null
                || labelWidths.length < 2) {
            return startX;
        }

        float totalWidth = spacing * (labelWidths.length - 1);
        for (float labelWidth : labelWidths) {
            if (!Float.isFinite(labelWidth) || labelWidth < 0f) return startX;
            totalWidth += labelWidth;
        }
        if (totalWidth >= availableWidth) return startX;
        return startX + (availableWidth - totalWidth) / 2f;
    }

    private ViewpointSettingsTabLayout() { }
}
