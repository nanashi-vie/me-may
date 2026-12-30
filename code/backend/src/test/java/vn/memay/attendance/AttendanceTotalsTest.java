package vn.memay.attendance;

import java.time.OffsetDateTime;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AttendanceTotalsTest {
    @Test
    void subtractsTheTimesAsShownWithoutSeconds() {
        assertThat(minutes("2026-12-30T11:36:50+07:00", "2026-12-30T18:36:10+07:00")).isEqualTo(420);
        assertThat(minutes("2026-12-30T11:36:10+07:00", "2026-12-30T18:36:50+07:00")).isEqualTo(420);
        assertThat(minutes("2026-12-30T23:59:59+07:00", "2026-12-31T00:00:00+07:00")).isEqualTo(1);
        assertThat(AttendanceTotals.minutes(OffsetDateTime.parse("2026-12-30T11:36:50+07:00"), null)).isNull();
    }

    private static Long minutes(String startedAt, String endedAt) {
        return AttendanceTotals.minutes(OffsetDateTime.parse(startedAt), OffsetDateTime.parse(endedAt));
    }
}
