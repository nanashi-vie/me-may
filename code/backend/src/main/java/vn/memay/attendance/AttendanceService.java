package vn.memay.attendance;

import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.time.*;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.common.AdminApiException;

@Service
class AttendanceService {
    enum Action { START, END }
    record Verify(@Positive long employeeId, @NotNull @Pattern(regexp = "[0-9]{6}") String pin) {}
    record Punch(@NotNull UUID token, @NotNull Action action, boolean acknowledgedOutsideSchedule) {}
    record Grant(UUID token, long employeeId, long pinRevision, Long lastId, Long lastVersion,
                 Action action, OffsetDateTime expiresAt) implements Serializable {}
    record Verified(UUID token, String fullName, LocalDate monday, LocalDate today, List<Boolean> days,
                    boolean outsideSchedule, AttendanceSession.Status status, OffsetDateTime serverTime,
                    OffsetDateTime startedAt, OffsetDateTime expiresAt) {}
    record Timesheet(@NotNull UUID token, @NotNull LocalDate monday) {}
    record Verification(Grant grant, Verified view) {}
    record Result(Action action, OffsetDateTime recordedAt, AttendanceSession.Status status) {}

    static final long GRANT_MINUTES = 5;

    private final JdbcTemplate jdbc;
    private final EmployeeService employees;
    private final TimesheetService timesheets;
    private final ScheduleService schedules;
    private final AttendanceTime time;

    AttendanceService(JdbcTemplate jdbc, EmployeeService employees, TimesheetService timesheets,
                      ScheduleService schedules, AttendanceTime time) {
        this.jdbc = jdbc;
        this.employees = employees;
        this.timesheets = timesheets;
        this.schedules = schedules;
        this.time = time;
    }

    @Transactional(noRollbackFor = AdminApiException.class)
    public Verification verify(Verify input) {
        var employee = activeEmployee(input.employeeId());
        long pinRevision = employees.checkPin(employee.id(), input.pin());

        var now = time.now();
        LocalDate day = AttendanceTime.day(now);
        int mask = schedules.mask(employee.id(), day);
        var last = latest(employee.id());
        var status = last == null ? AttendanceSession.Status.READY : last.status(now);
        boolean working = last != null && last.endedAt() == null;
        var grant = new Grant(UUID.randomUUID(), employee.id(), pinRevision,
                last == null ? null : last.id(), last == null ? null : last.version(),
                working ? Action.END : Action.START, now.plusMinutes(GRANT_MINUTES));
        var view = new Verified(grant.token(), employee.fullName(), AttendanceTime.monday(day), day,
                ScheduleService.days(mask), !ScheduleService.scheduled(mask, day), status, now,
                working ? last.startedAt() : null, grant.expiresAt());
        return new Verification(grant, view);
    }

    /** Checks the token and returns the grant slid to 5 minutes from now; every call with a live token extends it. */
    public Grant slide(Grant grant, UUID token) {
        if (grant == null || !grant.token().equals(token)) throw new AdminApiException(403, "punch_expired");
        activeEmployee(grant.employeeId());
        var now = time.now();
        if (!now.isBefore(grant.expiresAt()) || pinRevision(grant.employeeId()) != grant.pinRevision()) {
            throw new AdminApiException(403, "punch_expired");
        }
        return new Grant(grant.token(), grant.employeeId(), grant.pinRevision(), grant.lastId(), grant.lastVersion(),
                grant.action(), now.plusMinutes(GRANT_MINUTES));
    }

    /** The grant's own employee week, as the employee may see it. */
    public TimesheetService.WeekCard timesheet(Grant slid, LocalDate monday) {
        return timesheets.employeeCard(slid.employeeId(), monday);
    }

    @Transactional
    public Result punch(Grant grant, Punch input) {
        if (grant == null || !grant.token().equals(input.token())) {
            throw new AdminApiException(403, "punch_expired");
        }
        activeEmployee(grant.employeeId());
        var now = time.now();
        if (!now.isBefore(grant.expiresAt()) || pinRevision(grant.employeeId()) != grant.pinRevision()) {
            throw new AdminApiException(403, "punch_expired");
        }
        if (grant.action() != input.action()) throw new AdminApiException(409, "shift_changed");

        var receipt = jdbc.query("""
                select * from attendance_session where employee_id=? and (start_request=? or end_request=?)
                """, AttendanceSession::read, grant.employeeId(), grant.token(), grant.token());
        if (!receipt.isEmpty()) {
            var saved = receipt.getFirst();
            return new Result(input.action(), input.action() == Action.START ? saved.originalStartedAt() : saved.originalEndedAt(),
                    saved.status(now));
        }

        var last = latest(grant.employeeId());
        if (!java.util.Objects.equals(grant.lastId(), last == null ? null : last.id()) ||
                !java.util.Objects.equals(grant.lastVersion(), last == null ? null : last.version())) {
            throw new AdminApiException(409, "shift_changed");
        }
        LocalDate day = AttendanceTime.day(now);
        boolean outside = !ScheduleService.scheduled(schedules.mask(grant.employeeId(), day), day);
        if (outside && !input.acknowledgedOutsideSchedule()) {
            throw new AdminApiException(409, "outside_schedule");
        }
        if (input.action() == Action.START) {
            jdbc.update("""
                    insert into attendance_session(employee_id, started_at, original_started_at, is_out_of_schedule, start_request)
                    values (?, ?, ?, ?, ?)
                    """, grant.employeeId(), now, now, outside, grant.token());
            var status = AttendanceTime.needsReview(now, null, now)
                    ? AttendanceSession.Status.NEEDS_REVIEW : AttendanceSession.Status.WORKING;
            return new Result(input.action(), now, status);
        }
        if (last == null || last.endedAt() != null || now.isBefore(last.startedAt())) {
            throw new AdminApiException(409, "shift_changed");
        }
        jdbc.update("""
                update attendance_session set ended_at=?, original_ended_at=?, end_request=?,
                    version=version+1, updated_at=current_timestamp where id=?
                """, now, now, grant.token(), last.id());
        return new Result(input.action(), now, AttendanceSession.Status.COMPLETED);
    }

    private EmployeeService.Employee activeEmployee(long employeeId) {
        var employee = employees.get(employeeId, true);
        if (!employee.active()) throw new AdminApiException(409, "inactive_employee");
        return employee;
    }

    private long pinRevision(long employeeId) {
        return jdbc.queryForObject("select revision from employee_pin_credential where employee_id=?", Long.class, employeeId);
    }

    private AttendanceSession latest(long employeeId) {
        return jdbc.query("""
                select * from attendance_session where employee_id=? order by id desc limit 1
                """, AttendanceSession::read, employeeId).stream().findFirst().orElse(null);
    }
}
