package chilaseda.viewpointhalo;

import me.zed_0xff.zombie_buddy.Patch;
import zombie.core.physics.CarController;

/** Reduces keyboard-only vehicle steering input in first-person/Viewpoint play. */
@Patch(className = "zombie.core.physics.CarController", methodName = "updateControls", warmUp = true)
public final class VehicleKeyboardSteeringSensitivity {
    private static final float KEYBOARD_STEERING_SCALE = 0.5f;
    private static final boolean TRACE_ENABLED = true;
    private static final int MAX_TRACE_LINES = 16;
    private static volatile int traceLines;
    private static int lastTracedDirection;

    @Patch.OnExit
    public static void scaleKeyboardSteering(@Patch.This CarController controller) {
        applyKeyboardSteering(controller);
    }

    /** Called by the injected CarController bytecode through this public bridge. */
    public static void applyKeyboardSteering(CarController controller) {
        if (controller == null || controller.vehicleObject == null
                || controller.clientControls == null) return;

        boolean keyboard = controller.vehicleObject.isKeyboardControlled();
        int joypad = controller.vehicleObject.getJoypad();
        if (!keyboard || joypad >= 0) {
            lastTracedDirection = 0;
            return;
        }

        float before = controller.clientControls.steering;
        float after = scaleKeyboardInput(before, keyboard, joypad);
        controller.clientControls.steering = after;
        int direction = before < 0.0f ? -1 : before > 0.0f ? 1 : 0;
        if (direction == 0) {
            lastTracedDirection = 0;
        } else if (direction != lastTracedDirection) {
            lastTracedDirection = direction;
            trace("result=scaled source=keyboard before=" + before + " after=" + after);
        }
    }

    public static float scaleKeyboardInput(float steering, boolean keyboard, int joypad) {
        return keyboard && joypad < 0 ? steering * KEYBOARD_STEERING_SCALE : steering;
    }

    private static synchronized void trace(String message) {
        if (!TRACE_ENABLED || traceLines >= MAX_TRACE_LINES) return;
        traceLines++;
        System.out.println("[ChilaSeda_ViewpointVehicleSteering] " + message);
    }

    private VehicleKeyboardSteeringSensitivity() { }
}
