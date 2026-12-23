package vn.memay.quicknote;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import vn.memay.common.AdminApiException;
import vn.memay.support.CatalogueTestSupport;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.quicknote.QuickNoteDtos.*;

@Import(QuickNoteExpiryTest.FixedClock.class)
class QuickNoteExpiryTest extends CatalogueTestSupport {
    private static final Instant NOW = Instant.parse("2026-12-22T05:00:00Z");
    @TestConfiguration static class FixedClock {
        @Bean @Primary Clock quickNoteClock() { return Clock.fixed(NOW, ZoneOffset.UTC); }
    }
    @Autowired QuickNoteService notes;
    @Autowired QuickNoteCleanupJob job;

    private long note(Duration left, Duration doneAgo) {
        return jdbc.queryForObject("insert into quick_note(note_text,expires_at,done_at,content_updated_at,created_at,updated_at) values('x',?,?,?,?,?) returning id",
                Long.class, Timestamp.from(NOW.plus(left)), doneAgo == null ? null : Timestamp.from(NOW.minus(doneAgo)),
                Timestamp.from(NOW), Timestamp.from(NOW), Timestamp.from(NOW));
    }

    @Test void aNoteEndsAtItsDeadlineBeforeAnyCleanup() {
        long over = note(Duration.ZERO, null), live = note(Duration.ofSeconds(1), null);
        assertThat(notes.list().serverTime()).isEqualTo(NOW);
        assertThat(notes.list().items()).extracting(Note::id).containsExactly(Long.toString(live));
        assertThatThrownBy(() -> notes.update(over, new UpdateRequest(0L, "y", null, 24), owner))
                .isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.status).isEqualTo(404));
        assertThatThrownBy(() -> notes.done(over, new DoneRequest(0L, true), owner))
                .isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.status).isEqualTo(404));
    }

    @Test void cleanupRemovesOverdueAndLongFinishedNotes() {
        note(Duration.ZERO, null);
        note(Duration.ofHours(1), Duration.ofMinutes(10));
        long undoable = note(Duration.ofHours(1), Duration.ofMinutes(9)), live = note(Duration.ofHours(1), null);
        job.runOnce();
        assertThat(jdbc.queryForList("select id from quick_note order by id", Long.class)).containsExactly(undoable, live);
        assertThat(notes.purge(NOW.plus(Duration.ofHours(1)))).isEqualTo(2);
    }

    @Test void theDeadlineIsCountedFromTheServerClock() {
        assertThat(notes.create(new CreateRequest("x", null, 12), owner).expiresAt()).isEqualTo(NOW.plus(Duration.ofHours(12)));
    }
}
