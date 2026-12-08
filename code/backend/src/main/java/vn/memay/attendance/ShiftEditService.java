package vn.memay.attendance;

import java.time.OffsetDateTime;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;

/** Owner correction of one shift's times; never adds, deletes or reopens a shift. */
@Service
class ShiftEditService {
    static final int MAX_REASON = 500;

    /** {@code endedAt} null keeps an open shift open. */
    record Edit(OffsetDateTime startedAt, OffsetDateTime endedAt, String reason, Long version) {}

    private final JdbcTemplate jdbc;
    private final TimesheetService timesheets;
    private final AttendanceTime time;

    ShiftEditService(JdbcTemplate jdbc, TimesheetService timesheets, AttendanceTime time) {
        this.jdbc = jdbc;
        this.timesheets = timesheets;
        this.time = time;
    }

    /**
     * Checks reason, then times, then overlap, then version. Bumping the version makes an employee's
     * verified punch grant on this shift fail with {@code shift_changed}.
     */
    @Transactional
    public TimesheetService.ShiftView edit(long id, Edit input, AdminUser actor) {
        String reason = input.reason() == null ? "" : input.reason().strip();
        if (reason.isEmpty()) throw new AdminApiException(400, "reason_required");
        if (reason.codePointCount(0, reason.length()) > MAX_REASON) {
            throw AdminApiException.field("reason", "Lý do tối đa 500 ký tự.");
        }
        if (input.startedAt() == null) throw AdminApiException.field("startedAt", "Nhập giờ vào.");
        if (input.version() == null) throw AdminApiException.field("version", "Giá trị bắt buộc hoặc không hợp lệ");

        long employeeId = jdbc.query("select employee_id from attendance_session where id=?",
                (rs, row) -> rs.getLong(1), id).stream().findFirst()
                .orElseThrow(() -> new AdminApiException(404, "not_found"));
        // Same lock order as a punch (profile, then session), so an edit and a punch cannot interleave.
        jdbc.query("select id from employee_profile where id=? for update", (rs, row) -> rs.getLong(1), employeeId);
        var session = jdbc.query("select * from attendance_session where id=? for update", AttendanceSession::read, id)
                .getFirst();

        var now = time.now();
        var start = input.startedAt();
        var end = input.endedAt();
        if (session.endedAt() != null && end == null) throw new AdminApiException(400, "cannot_reopen");
        if (start.isAfter(now) || end != null && (!end.isAfter(start) || end.isAfter(now))) {
            throw new AdminApiException(400, "invalid_shift_time");
        }
        // Other shifts run until their end, or until now while open; an open shift must stay the newest one.
        boolean overlap = Boolean.TRUE.equals(jdbc.queryForObject("""
                select exists(select 1 from attendance_session where employee_id=? and id<>? and
                    ((started_at<? and ?<coalesce(ended_at, ?)) or (cast(? as boolean) and started_at>=?)))
                """, Boolean.class, employeeId, id, end == null ? now : end, start, now, end == null, start));
        if (overlap) throw new AdminApiException(409, "shift_overlap");
        if (session.version() != input.version()) {
            throw new AdminApiException(409, "stale_shift", Map.of(), session.version());
        }

        jdbc.update("""
                update attendance_session set started_at=?, ended_at=?, version=version+1, updated_at=? where id=?
                """, start, end, now, id);
        jdbc.update("""
                insert into attendance_audit_log(session_id, actor_email, old_started_at, old_ended_at,
                    new_started_at, new_ended_at, reason, recorded_at) values (?, ?, ?, ?, ?, ?, ?, ?)
                """, id, actor.getEmail(), session.startedAt(), session.endedAt(), start, end, reason, now);
        return timesheets.shift(id);
    }
}
