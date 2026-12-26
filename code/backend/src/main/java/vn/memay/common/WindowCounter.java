package vn.memay.common;

import java.time.Clock;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

/** Counts per key, in memory only. The window of a key starts with its first count. */
class WindowCounter {
    static final int MAX_KEYS = 10_000;

    private static final class Window {
        final long end;
        int used;

        Window(long end) {
            this.end = end;
        }
    }

    private final Clock clock;
    private final int limit;
    private final long length;
    private final Map<String, Window> windows = new HashMap<>();
    private long nextCleanup;

    /** A limit of 0 or less turns the counter off. */
    WindowCounter(Clock clock, int limit, Duration length) {
        this.clock = clock;
        this.limit = limit;
        this.length = length.toMillis();
    }

    /** Seconds until this key may go on, or 0 when it may now. */
    synchronized int wait(String key) {
        long now = clock.millis();
        Window window = windows.get(key);
        if (limit <= 0 || window == null || window.end <= now || window.used < limit) return 0;
        return (int) Math.ceilDiv(window.end - now, 1000L);
    }

    synchronized void add(String key) {
        if (limit <= 0) return;
        long now = clock.millis();
        Window window = windows.get(key);
        if (window == null || window.end <= now) {
            if (window == null && !room(now)) return;
            window = new Window(now + length);
            windows.put(key, window);
        }
        window.used++;
    }

    /** Counts this call and answers 0, or answers the seconds to wait. */
    synchronized int take(String key) {
        int wait = wait(key);
        if (wait == 0) add(key);
        return wait;
    }

    /** With too many callers to follow, new ones go uncounted: refusing them would close the shop for everyone. */
    private boolean room(long now) {
        if (windows.size() < MAX_KEYS) return true;
        if (now < nextCleanup) return false;
        nextCleanup = now + 1000;
        windows.values().removeIf(window -> window.end <= now);
        return windows.size() < MAX_KEYS;
    }
}
