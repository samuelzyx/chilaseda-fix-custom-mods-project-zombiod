package chilaseda.viewpointfixes;

public final class MeleeShootableTargetContract {
    public static void main(String[] args) {
        require(MeleeShootableTargetPatch.shouldAllowMeleeTarget(true, false),
                "vanilla shootable targets must remain eligible");
        require(MeleeShootableTargetPatch.shouldAllowMeleeTarget(false, true),
                "the active living melee target must bypass temporary unshootable state");
        require(!MeleeShootableTargetPatch.shouldAllowMeleeTarget(false, false),
                "unselected targets must retain vanilla rejection");
        System.out.println("Forest melee shootable-target contract passed");
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }
}
