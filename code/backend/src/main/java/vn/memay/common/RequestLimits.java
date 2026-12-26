package vn.memay.common;

import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

/** How often one address may call. In memory of this one instance: a restart starts from zero. */
@Component
public class RequestLimits {
    private static final Logger log = LoggerFactory.getLogger(RequestLimits.class);
    private static final int PASSWORD_CHECKS = 2;
    private static final int WAITING_LOGINS = 20;

    private final Clock clock;
    private final WindowCounter login;
    private final WindowCounter api;
    private final WindowCounter media;
    private final Semaphore passwordChecks = new Semaphore(PASSWORD_CHECKS, true);
    private final Map<String, Long> reported = new ConcurrentHashMap<>();

    public RequestLimits(Clock clock, @Value("${memay.limits.login-failures:10}") int loginFailures,
            @Value("${memay.limits.public-per-minute:300}") int publicPerMinute,
            @Value("${memay.limits.media-per-minute:1500}") int mediaPerMinute) {
        this.clock = clock;
        login = new WindowCounter(clock, loginFailures, Duration.ofMinutes(15));
        api = new WindowCounter(clock, publicPerMinute, Duration.ofMinutes(1));
        media = new WindowCounter(clock, mediaPerMinute, Duration.ofMinutes(1));
    }

    int takeApi(String address) {
        return api.take(address);
    }

    int takeMedia(String address) {
        return media.take(address);
    }

    public int loginWait(String address) {
        return login.wait(address);
    }

    public void loginFailed(String address) {
        login.add(address);
    }

    /** BCrypt is slow on purpose, so only a few may run at once. Every true needs one {@link #endPasswordCheck()}. */
    public boolean beginPasswordCheck() {
        if (passwordChecks.getQueueLength() >= WAITING_LOGINS) return false;
        try {
            return passwordChecks.tryAcquire(2, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    public void endPasswordCheck() {
        passwordChecks.release();
    }

    /** Answers 429. The log gets one line a minute for each kind, without the address. */
    public void refuse(HttpServletResponse response, String error, int seconds) throws IOException {
        long minute = clock.millis() / 60_000;
        if (!Long.valueOf(minute).equals(reported.put(error, minute))) log.warn("Request limit reached: {}", error);
        response.setStatus(429);
        response.setHeader("Retry-After", Integer.toString(seconds));
        response.setHeader("Cache-Control", "no-store");
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"" + error + "\"}");
    }
}
