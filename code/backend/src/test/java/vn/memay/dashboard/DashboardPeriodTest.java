package vn.memay.dashboard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import vn.memay.common.AdminApiException;

class DashboardPeriodTest {

    private static LocalDate d(String s) {
        return LocalDate.parse(s);
    }

    @Test
    void monthToDateComparesSameDaysLastMonth() {
        var p = DashboardPeriod.resolve(d("2026-12-01"), d("2026-12-03"), d("2026-12-03"));
        assertThat(p.previousFrom()).isEqualTo(d("2026-11-01"));
        assertThat(p.previousTo()).isEqualTo(d("2026-11-03"));
    }

    @Test
    void monthToDateClampsShortPreviousMonth() {
        var p = DashboardPeriod.resolve(d("2027-03-01"), d("2027-03-31"), d("2027-03-31"));
        assertThat(p.previousFrom()).isEqualTo(d("2027-02-01"));
        assertThat(p.previousTo()).isEqualTo(d("2027-02-28"));
    }

    @Test
    void fullPreviousMonthComparesWholeMonthBefore() {
        var p = DashboardPeriod.resolve(d("2026-11-01"), d("2026-11-30"), d("2026-12-03"));
        assertThat(p.previousFrom()).isEqualTo(d("2026-10-01"));
        assertThat(p.previousTo()).isEqualTo(d("2026-10-31"));
    }

    @Test
    void customRangeComparesEqualLengthBefore() {
        var p = DashboardPeriod.resolve(d("2026-11-24"), d("2026-11-30"), d("2026-12-03"));
        assertThat(p.previousFrom()).isEqualTo(d("2026-11-17"));
        assertThat(p.previousTo()).isEqualTo(d("2026-11-23"));
    }

    @Test
    void weeklyOnlyAbove92Days() {
        var from = d("2026-01-01");
        var today = d("2026-12-03");
        assertThat(DashboardPeriod.resolve(from, from.plusDays(91), today).weekly()).isFalse();
        assertThat(DashboardPeriod.resolve(from, from.plusDays(92), today).weekly()).isTrue();
    }

    @Test
    void rejectsFutureReversedAndTooLong() {
        var today = d("2026-12-03");
        assertRange(d("2026-12-01"), d("2026-12-04"), today);
        assertRange(d("2026-12-02"), d("2026-12-01"), today);
        assertRange(d("2025-11-01"), d("2026-11-02"), today);
        assertRange(null, today, today);
        assertRange(today, null, today);
    }

    private static void assertRange(LocalDate from, LocalDate to, LocalDate today) {
        assertThatThrownBy(() -> DashboardPeriod.resolve(from, to, today))
                .isInstanceOf(AdminApiException.class)
                .hasMessageContaining("range");
    }
}
