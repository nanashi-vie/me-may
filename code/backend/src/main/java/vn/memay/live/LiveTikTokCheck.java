package vn.memay.live;

import jakarta.annotation.PreDestroy;
import java.time.Instant;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Asks TikTok about the running session when it is time. LiveService decides what an answer does to the session. */
@Component
class LiveTikTokCheck {
    private static final Logger log = LoggerFactory.getLogger(LiveTikTokCheck.class);

    private final TikTokLive tiktok;
    private final LiveService live;
    private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();
    private final AtomicBoolean running = new AtomicBoolean();
    /** The session of the last question, and until when it is not asked about again. Only run() uses these, one run at a time. */
    private Instant session;
    private Instant quietUntil;

    LiveTikTokCheck(TikTokLive tiktok, LiveService live) {
        this.tiktok = tiktok;
        this.live = live;
    }

    /** The scheduler has one thread for all jobs, one of them every second: nothing here may wait for the network or the database. */
    @Scheduled(fixedDelay = 15_000)
    void tick() {
        if (!tiktok.enabled() || executor.isShutdown() || !running.compareAndSet(false, true)) return;
        executor.execute(() -> {
            try {
                run();
            } catch (RuntimeException e) {
                log.warn("The TikTok check failed and will run again: {}", e.getClass().getSimpleName());
            } finally {
                running.set(false);
            }
        });
    }

    /** Clear answers and their times are in the database, so a restart keeps to them; only a pause after no answer is kept here. */
    void run() {
        var due = live.dueCheck().orElse(null);
        if (due == null) return;
        if (!due.session().equals(session)) {
            session = due.session();
            quietUntil = Instant.MIN;
        }
        if (due.now().isBefore(quietUntil)) return;
        switch (tiktok.ask()) {
            case LIVE -> live.recordTikTok(session, true);
            case ENDED -> live.recordTikTok(session, false);
            case UNKNOWN -> {
                quietUntil = due.now().plus(LiveService.TIKTOK_EVERY);
                log.warn("TikTok gave no clear answer, asking again in {} minutes", LiveService.TIKTOK_EVERY.toMinutes());
            }
            case REFUSED -> {
                quietUntil = Instant.MAX;
                log.warn("TikTok refused to answer, not asking again in this live session");
            }
        }
    }

    @PreDestroy void stop() {
        executor.shutdownNow();
    }
}
