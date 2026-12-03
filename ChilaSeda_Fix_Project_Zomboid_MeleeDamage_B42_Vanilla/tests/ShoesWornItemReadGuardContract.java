package chilaseda.pzfix.meleedamage;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;

import zombie.inventory.types.Clothing;
import zombie.inventory.types.ComboItem;
import zombie.scripting.objects.ItemBodyLocation;

public final class ShoesWornItemReadGuardContract {
    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    public static void main(String[] args) {
        check(ShoesWornItemReadGuard.isInvalidFootwearRead(ItemBodyLocation.SHOES, ComboItem.class),
                "ComboItem in Shoes must use the Vanilla no-shoes fallback");
        check(!ShoesWornItemReadGuard.isInvalidFootwearRead(ItemBodyLocation.SHOES, Clothing.class),
                "valid Clothing footwear must pass through unchanged");
        check(!ShoesWornItemReadGuard.isInvalidFootwearRead(ItemBodyLocation.HAT, ComboItem.class),
                "non-Shoes worn items must pass through unchanged");
        check(!ShoesWornItemReadGuard.isInvalidFootwearRead(ItemBodyLocation.SHOES, null),
                "an empty Shoes slot must remain empty");

        ShoesWornItemReadGuard.setTraceEnabled(true);
        ByteArrayOutputStream captured = new ByteArrayOutputStream();
        PrintStream originalOut = System.out;
        try {
            System.setOut(new PrintStream(captured));
            for (int i = 0; i < 40; i++) {
                ShoesWornItemReadGuard.traceInvalidFootwearRead(ComboItem.class);
            }
        } finally {
            System.setOut(originalOut);
            ShoesWornItemReadGuard.setTraceEnabled(false);
        }
        String trace = captured.toString();
        check(trace.contains("[ChilaSeda_MeleeDamageGuard] event=invalid-worn-item"),
                "invalid footwear must emit the bounded diagnostic marker");
        long lines = trace.lines().filter(line -> line.contains("event=invalid-worn-item")).count();
        check(lines == 32, "trace must stop at 32 lines, got " + lines);

        System.out.println("Shoes worn-item read guard contract passed");
    }
}
