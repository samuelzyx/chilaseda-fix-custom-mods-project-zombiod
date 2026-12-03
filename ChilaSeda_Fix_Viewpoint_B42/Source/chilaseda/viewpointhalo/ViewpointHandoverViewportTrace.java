package chilaseda.viewpointhalo;

/**
 * Binary-compatible no-op left in place while the temporary viewport trace is
 * disabled. No patch annotations means Viewpoint's render path is not hooked.
 */
public final class ViewpointHandoverViewportTrace {
    public static void beforeHandover() { }

    public static void afterHandover(Throwable failure) { }

    public static void runBeforeHandover() { }

    public static void runAfterHandover(Throwable failure) { }

    private ViewpointHandoverViewportTrace() { }
}
