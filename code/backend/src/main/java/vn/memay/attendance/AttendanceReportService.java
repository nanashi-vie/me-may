package vn.memay.attendance;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.common.AdminApiException;

/** Per-employee totals and shift rows for a date range; shared by the Excel export and the weekly summary. */
@Service
class AttendanceReportService {
    static final int MAX_DAYS = 366;

    record Shift(long employeeId, LocalDate day, OffsetDateTime startedAt,
                 OffsetDateTime endedAt, Long minutes, AttendanceSession.Status status, boolean outOfSchedule,
                 String lastReason) implements AttendanceTotals.Counted {}
    record Summary(long employeeId, String code, String name, int registeredDays, int workedDays, long minutes,
                   long reviewCount) {}
    record Report(OffsetDateTime serverTime, LocalDate from, LocalDate to, List<Summary> summary, List<Shift> shifts) {}

    private final JdbcTemplate jdbc;
    private final EmployeeService employees;
    private final AttendanceTime time;

    AttendanceReportService(JdbcTemplate jdbc, EmployeeService employees, AttendanceTime time) {
        this.jdbc = jdbc;
        this.employees = employees;
        this.time = time;
    }

    /**
     * Shifts belong to the Vietnam day they start on. Rows: every active employee, plus inactive or deleted ones
     * with a schedule or a shift in the range, or a bonus of a pay month lying whole in it. Days and minutes count
     * finished shifts only.
     */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Report report(LocalDate from, LocalDate to) {
        if (from == null || to == null || from.isAfter(to) || from.getYear() < 1900 || to.getYear() > 9998 ||
                ChronoUnit.DAYS.between(from, to) + 1 > MAX_DAYS) {
            throw new AdminApiException(400, "invalid_range");
        }
        var now = time.now();
        LocalDate until = to.plusDays(1);
        List<Shift> shifts = jdbc.query("""
                select s.*, a.reason
                from attendance_session s
                """ + AttendanceTotals.LAST_EDIT_JOIN + """
                where s.started_at>=? and s.started_at<?
                order by s.started_at, s.id
                """, (rs, row) -> {
            var session = AttendanceSession.read(rs, row);
            var start = session.startedAt().atZoneSameInstant(AttendanceTime.ZONE).toOffsetDateTime();
            var end = session.endedAt() == null ? null : session.endedAt()
                    .atZoneSameInstant(AttendanceTime.ZONE).toOffsetDateTime();
            return new Shift(session.employeeId(), start.toLocalDate(),
                    start, end, AttendanceTotals.minutes(start, end), session.status(now),
                    session.outOfSchedule(), rs.getString("reason"));
        }, from.atStartOfDay(AttendanceTime.ZONE).toOffsetDateTime(), until.atStartOfDay(AttendanceTime.ZONE).toOffsetDateTime());
        var byEmployee = shifts.stream().collect(Collectors.groupingBy(Shift::employeeId));
        Map<Long, Integer> planned = registeredDays(from, until);
        Set<Long> owedBonus = bonusEmployees(from, to);
        List<Summary> summary = new ArrayList<>();
        for (var employee : employees.list()) {
            var sessions = byEmployee.getOrDefault(employee.id(), List.of());
            int registered = planned.getOrDefault(employee.id(), 0);
            if (sessions.isEmpty() && !employee.active() && registered == 0 && !owedBonus.contains(employee.id())) continue;
            var totals = AttendanceTotals.of(sessions);
            summary.add(new Summary(employee.id(), employee.code(), employee.reportName(),
                    registered, totals.days(), totals.minutes(), totals.reviewCount()));
        }
        return new Report(now, from, to, summary, shifts);
    }

    private Set<Long> bonusEmployees(LocalDate from, LocalDate to) {
        var months = PayMonths.whole(from, to);
        if (months.isEmpty()) return Set.of();
        return new HashSet<>(jdbc.queryForList(
                "select distinct employee_id from employee_month_bonus where pay_month between ? and ?", Long.class,
                months.getFirst().atDay(1), months.getLast().atDay(1)));
    }

    private Map<Long, Integer> registeredDays(LocalDate from, LocalDate until) {
        return jdbc.query("""
                select employee_id, week_start_date, day_mask from employee_weekly_schedule
                where week_start_date>=? and week_start_date<?
                """, rs -> {
            Map<Long, Integer> result = new HashMap<>();
            while (rs.next()) {
                LocalDate monday = rs.getObject("week_start_date", LocalDate.class);
                int mask = rs.getInt("day_mask");
                for (int i = 0; i < 7; i++) {
                    var day = monday.plusDays(i);
                    if ((mask & (1 << i)) != 0 && !day.isBefore(from) && day.isBefore(until)) {
                        result.merge(rs.getLong("employee_id"), 1, Integer::sum);
                    }
                }
            }
            return result;
        }, AttendanceTime.monday(from), until);
    }
}
