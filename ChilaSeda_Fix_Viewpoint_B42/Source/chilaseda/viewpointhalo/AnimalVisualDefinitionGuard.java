package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.characters.animals.AnimalDefinitions;
import zombie.core.skinnedmodel.visual.AnimalVisual;

/** Skips an animal model-script lookup when B42 has no definition for that visual's type. */
@Patch(className = "zombie.core.skinnedmodel.visual.AnimalVisual", methodName = "getModelScript", warmUp = true)
public final class AnimalVisualDefinitionGuard {
    private static final boolean TRACE_ENABLED = true;
    private static final int MAX_TRACE_LINES = 16;
    private static int traceLines;
    private static boolean allowedTypeTraced;

    @Patch.OnEnter(skipOn = true)
    public static boolean skipMissingDefinition(@Patch.This AnimalVisual visual) {
        return shouldSkipModelScriptBridge(visual);
    }

    /** Public bridge used by the callback injected into zombie.core.skinnedmodel.visual. */
    public static boolean shouldSkipModelScriptBridge(AnimalVisual visual) {
        if (visual == null) return false;

        String animalType;
        AnimalDefinitions definition;
        try {
            animalType = visual.getAnimalType();
            definition = animalType == null || animalType.isBlank()
                    ? null : AnimalDefinitions.getDef(animalType);
        } catch (RuntimeException exception) {
            trace("event=lookup-failed type=" + safeType(visual) + " fallback=skip-model-script");
            return true;
        }

        if (shouldSkipDefinition(definition)) {
            trace("event=missing-definition type=" + clean(animalType) + " fallback=skip-model-script");
            return true;
        }
        traceAllowed(animalType);
        return false;
    }

    public static boolean shouldSkipDefinition(AnimalDefinitions definition) {
        return definition == null;
    }

    private static String safeType(AnimalVisual visual) {
        try {
            return clean(visual.getAnimalType());
        } catch (RuntimeException ignored) {
            return "unknown";
        }
    }

    private static String clean(String value) {
        if (value == null || value.isBlank()) return "unknown";
        return value.replaceAll("[^A-Za-z0-9_.-]", "_");
    }

    private static synchronized void trace(String detail) {
        if (!TRACE_ENABLED || traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        System.out.println("[ChilaSeda_AnimalVisualDefinitionGuard] " + detail);
    }

    private static synchronized void traceAllowed(String animalType) {
        if (allowedTypeTraced) return;
        allowedTypeTraced = true;
        trace("event=definition-found type=" + clean(animalType) + " result=run-original");
    }

    private AnimalVisualDefinitionGuard() { }
}
