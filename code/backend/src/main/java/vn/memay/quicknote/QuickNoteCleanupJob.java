package vn.memay.quicknote;

import java.time.Clock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Reads already skip overdue notes; this only removes the rows. */
@Component
public class QuickNoteCleanupJob {
    private final QuickNoteService notes;
    private final Clock clock;

    public QuickNoteCleanupJob(QuickNoteService notes, Clock clock) {
        this.notes = notes;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${memay.quick-notes.cleanup-delay-ms:600000}",
            initialDelayString = "${memay.quick-notes.cleanup-delay-ms:600000}")
    public void runOnce() {
        notes.purge(clock.instant());
    }
}
