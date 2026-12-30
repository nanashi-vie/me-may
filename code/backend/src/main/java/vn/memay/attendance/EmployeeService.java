package vn.memay.attendance;

import jakarta.validation.constraints.*;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;

@Service
class EmployeeService {
    record Employee(long id, String code, String fullName, String displayName, String phone,
                    LocalDate startedOn, boolean active, boolean deleted, long version, OffsetDateTime openShiftStartedAt) {
        /** The name on timesheets, which keep people who have left. */
        String reportName() {
            return deleted ? fullName + " (đã xóa)" : fullName;
        }
    }
    record Create(@NotBlank @Size(max = 160) String fullName, @Size(max = 100) String displayName,
                  @Size(max = 32) String phone, LocalDate startedOn, @NotNull @Pattern(regexp = "[0-9]{6}") String pin) {}
    record Edit(@NotBlank @Size(max = 160) String fullName, @Size(max = 100) String displayName,
                @Size(max = 32) String phone, LocalDate startedOn, @NotNull Boolean active, @NotNull Long version,
                @NotNull @Pattern(regexp = "[0-9]{6}") String ownerPin) {}
    record Delete(@NotNull @Pattern(regexp = "[0-9]{6}") String ownerPin) {}
    /** New PIN plus exactly one proof: the employee's current PIN or the owner PIN. */
    record Pin(@NotNull @Pattern(regexp = "[0-9]{6}") String pin, @Pattern(regexp = "[0-9]{6}") String oldPin,
               @Pattern(regexp = "[0-9]{6}") String ownerPin) {}
    private record Credential(String hash, long revision, int failures, OffsetDateTime blockedUntil) {}
    private static final int PIN_LIMIT = 5;
    /** Profile plus the start of its open shift; the partial unique index allows at most one per employee. */
    private static final String SELECT = """
            select p.*, s.started_at as open_shift_started_at from employee_profile p
            left join attendance_session s on s.employee_id = p.id and s.ended_at is null
            """;

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final AttendanceTime time;
    private final AuditService audit;
    private final OwnerPinService ownerPins;

    EmployeeService(JdbcTemplate jdbc, PasswordEncoder passwords, AttendanceTime time, AuditService audit,
                    OwnerPinService ownerPins) {
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.time = time;
        this.audit = audit;
        this.ownerPins = ownerPins;
    }

    /** Every profile, deleted ones included, so reports keep their history. */
    List<Employee> list() {
        return jdbc.query(SELECT + "order by p.id", EmployeeService::map);
    }

    Employee get(long id, boolean lock) {
        return jdbc.query(SELECT + "where p.id = ? and p.deleted_at is null" + (lock ? " for update of p" : ""),
                EmployeeService::map, id).stream().findFirst()
                .orElseThrow(() -> new AdminApiException(404, "not_found"));
    }

    @Transactional
    public Employee create(Create input) {
        long id = jdbc.queryForObject("""
                insert into employee_profile(full_name, display_name, phone, started_on)
                values (?, coalesce(?, left(?, 100)), ?, ?) returning id
                """, Long.class, input.fullName().strip(), optionalText(input.displayName()), input.fullName().strip(),
                optionalText(input.phone()), input.startedOn());
        jdbc.update("insert into employee_pin_credential(employee_id, pin_hash) values (?, ?)",
                id, passwords.encode(input.pin()));
        return get(id, false);
    }

    /** Wrong-PIN counters must commit even though the action is rejected. */
    @Transactional(noRollbackFor = AdminApiException.class)
    public Employee edit(long id, Edit input, AdminUser actor) {
        ownerPins.checkPin(actor, input.ownerPin());
        var current = get(id, true);
        if (current.version() != input.version()) throw AdminApiException.conflict(current.version());
        jdbc.update("""
                update employee_profile set full_name=?, display_name=coalesce(?, display_name), phone=?, started_on=?, active=?, version=version+1
                where id=?
                """, input.fullName().strip(), optionalText(input.displayName()), optionalText(input.phone()), input.startedOn(),
                input.active(), id);
        return get(id, false);
    }

    /** noRollbackFor contract: no AdminApiException may be thrown after a business write. */
    @Transactional(noRollbackFor = AdminApiException.class)
    public void reset(long id, Pin input, AdminUser actor) {
        if ((input.oldPin() == null) == (input.ownerPin() == null)) throw new AdminApiException(400, "pin_proof_required");
        // Lock order: owner PIN before the profile (as edit/delete); employee PIN after the profile (as punch verify).
        if (input.ownerPin() != null) {
            ownerPins.checkPin(actor, input.ownerPin());
            get(id, true);
        } else {
            get(id, true);
            checkPin(id, input.oldPin());
        }
        jdbc.update("""
                update employee_pin_credential set pin_hash=?, revision=revision+1, changed_at=current_timestamp,
                failures=0, blocked_until=null where employee_id=?
                """, passwords.encode(input.pin()), id);
    }

    /**
     * Soft delete: hidden everywhere but past reports; PIN, admin link and schedules after this week go.
     * noRollbackFor contract: no AdminApiException may be thrown after a business write.
     */
    @Transactional(noRollbackFor = AdminApiException.class)
    public void delete(long id, Delete input, AdminUser actor) {
        ownerPins.checkPin(actor, input.ownerPin());
        var current = get(id, true);
        // Separate statement after the row lock: the joined openShiftStartedAt comes from the snapshot taken
        // before waiting for the lock and can miss a START that committed meanwhile.
        if (Boolean.TRUE.equals(jdbc.queryForObject(
                "select exists(select 1 from attendance_session where employee_id=? and ended_at is null)", Boolean.class, id))) {
            throw new AdminApiException(409, "open_shift");
        }
        var now = time.now();
        jdbc.update("update employee_profile set active=false, deleted_at=?, admin_user_id=null, version=version+1 where id=?",
                now, id);
        jdbc.update("delete from employee_pin_credential where employee_id=?", id);
        jdbc.update("delete from employee_weekly_schedule where employee_id=? and week_start_date>?",
                id, AttendanceTime.monday(AttendanceTime.day(now)));
        audit.record(actor, "EMPLOYEE", id, "DELETE",
                java.util.Map.of("name", current.fullName(), "active", current.active()),
                java.util.Map.of("name", current.fullName(), "active", false, "deletedAt", now.toInstant().toString()),
                current.version() + 1);
    }

    /**
     * Checks an employee's PIN against its own counter (5 wrong → 5-minute block) and returns the PIN revision.
     * Runs in the caller's transaction, which must not roll back on {@link AdminApiException}.
     */
    long checkPin(long employeeId, String pin) {
        var credential = jdbc.queryForObject("""
                select pin_hash, revision, failures, blocked_until from employee_pin_credential where employee_id=?
                """, (rs, row) -> new Credential(rs.getString(1), rs.getLong(2), rs.getInt(3),
                rs.getObject(4, OffsetDateTime.class)), employeeId);
        var now = time.now();
        boolean wasBlocked = credential.blockedUntil() != null;
        if (wasBlocked && now.isBefore(credential.blockedUntil())) {
            throw new AdminApiException(429, "pin_locked");
        }
        if (!passwords.matches(pin, credential.hash())) {
            int failures = (wasBlocked ? 0 : credential.failures()) + 1;
            boolean blocked = failures >= PIN_LIMIT;
            jdbc.update("update employee_pin_credential set failures=?, blocked_until=? where employee_id=?",
                    failures, blocked ? now.plusMinutes(5) : null, employeeId);
            throw new AdminApiException(blocked ? 429 : 422, blocked ? "pin_locked" : "incorrect_pin");
        }
        if (credential.failures() > 0) {
            jdbc.update("update employee_pin_credential set failures=0, blocked_until=null where employee_id=?", employeeId);
        }
        return credential.revision();
    }

    static String code(long id) {
        return String.format(java.util.Locale.ROOT, "EMP-%03d", id);
    }

    private static String optionalText(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static Employee map(ResultSet rs, int row) throws SQLException {
        long id = rs.getLong("id");
        return new Employee(id, code(id), rs.getString("full_name"), rs.getString("display_name"),
                rs.getString("phone"), rs.getObject("started_on", LocalDate.class),
                rs.getBoolean("active"), rs.getObject("deleted_at") != null, rs.getLong("version"),
                rs.getObject("open_shift_started_at", OffsetDateTime.class));
    }
}
