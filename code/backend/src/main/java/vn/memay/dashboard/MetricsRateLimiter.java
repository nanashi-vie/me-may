package vn.memay.dashboard;

import org.springframework.stereotype.Component;
import java.time.Clock;
import java.util.HashMap;
import java.util.Map;

/** Fixed one-minute window, in memory only; keys are never logged or stored. */
@Component
public class MetricsRateLimiter {
    static final int LIMIT = 60;
    static final int MAX_KEYS = 10_000;
    private final Clock clock;
    private final Map<String, Integer> counts = new HashMap<>();
    private long minute = -1;

    public MetricsRateLimiter(Clock clock) {
        this.clock = clock;
    }

    public synchronized boolean allow(String clientKey) {
        long now = clock.millis() / 60_000;
        if (now != minute) {
            counts.clear();
            minute = now;
        }
        Integer used = counts.get(clientKey);
        if (used == null && counts.size() >= MAX_KEYS) return false;
        if (used != null && used >= LIMIT) return false;
        counts.put(clientKey, used == null ? 1 : used + 1);
        return true;
    }
}
