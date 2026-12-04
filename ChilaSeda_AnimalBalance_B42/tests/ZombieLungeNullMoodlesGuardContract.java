package chilaseda.animalbalance;

public final class ZombieLungeNullMoodlesGuardContract {
    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    public static void main(String[] args) {
        check(ZombieLungeNullMoodlesGuard.shouldSkip(false),
                "receiver without Moodles must skip the vanilla lunge callback");
        check(!ZombieLungeNullMoodlesGuard.shouldSkip(true),
                "receiver with Moodles must retain the vanilla lunge callback");
        System.out.println("Zombie lunge null-Moodles contract passed");
    }
}
