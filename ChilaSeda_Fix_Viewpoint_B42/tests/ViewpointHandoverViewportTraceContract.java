package viewpoint.render;

import chilaseda.viewpointhalo.ViewpointHandoverViewportTrace;
import java.io.ByteArrayOutputStream;
import java.io.PrintStream;

public final class ViewpointHandoverViewportTraceContract {
    public static void main(String[] args) throws Exception {
        PrintStream original = System.out;
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try (PrintStream capture = new PrintStream(output, true)) {
            System.setOut(capture);
            ViewpointHandoverViewportTrace.beforeHandover();
            ViewpointHandoverViewportTrace.afterHandover(null);
            ViewpointHandoverViewportTrace.runBeforeHandover();
            ViewpointHandoverViewportTrace.runAfterHandover(null);
        } finally {
            System.setOut(original);
        }
        if (output.size() != 0) throw new AssertionError("disabled trace must not log");
        System.out.println("Viewpoint viewport trace is disabled");
    }

    private ViewpointHandoverViewportTraceContract() { }
}
