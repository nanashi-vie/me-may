package vn.memay.attendance;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;

/** The one definition of worked days, minutes and review count shared by the week card, week summary and Excel. */
final class AttendanceTotals {
    private AttendanceTotals() {}

    /** A shift as counted: its Vietnam start day, minutes once finished (null while open) and status. */
    interface Counted {
        LocalDate day();
        Long minutes();
        AttendanceSession.Status status();
    }

    /** Joins each session {@code s} to its latest audit row as {@code a(reason, actor_email, recorded_at)}. */
    static final String LAST_EDIT_JOIN = """
            left join lateral (select reason, actor_email, recorded_at from attendance_audit_log l
                where l.session_id=s.id order by l.id desc limit 1) a on true
            """;

    /** The difference of the two times as shown, so seconds go before the subtraction; null while the shift is open. */
    static Long minutes(OffsetDateTime startedAt, OffsetDateTime endedAt) {
        return endedAt == null ? null : ChronoUnit.MINUTES.between(
                startedAt.truncatedTo(ChronoUnit.MINUTES), endedAt.truncatedTo(ChronoUnit.MINUTES));
    }

    /** Days and minutes count finished shifts only; review counts shifts needing review. */
    static TimesheetService.Totals of(List<? extends Counted> shifts) {
        int days = (int) shifts.stream().filter(shift -> shift.minutes() != null).map(Counted::day).distinct().count();
        long minutes = shifts.stream().map(Counted::minutes).filter(Objects::nonNull).mapToLong(Long::longValue).sum();
        long review = shifts.stream().filter(shift -> shift.status() == AttendanceSession.Status.NEEDS_REVIEW).count();
        return new TimesheetService.Totals(days, minutes, review);
    }
}
