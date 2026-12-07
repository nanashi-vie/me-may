package vn.memay.attendance;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.common.AdminApiException;

/** Monday–Sunday timesheet views; a shift belongs to the Vietnam day it starts on. */
@Service
class TimesheetService {
    record LastEdit(String reason, String actorEmail, OffsetDateTime recordedAt) {}
    /** {@code outOfSchedule}, {@code lastEdit} and {@code version} are owner-only and null in the employee view. */
    record ShiftView(long id, OffsetDateTime startedAt, OffsetDateTime endedAt, Long minutes,
                     AttendanceSession.Status status, Boolean outOfSchedule, boolean edited, LastEdit lastEdit, Long version) {}
    record DayView(LocalDate date, boolean registered, List<ShiftView> shifts) {}
    record Totals(int days, long minutes, long reviewCount) {}
    record MonthTotal(String month, int days, long minutes) {}
    /** {@code months}: each calendar month the week touches, totalled over that whole month. */
    record WeekCard(long employeeId, String code, String name, LocalDate monday, LocalDate today, List<DayView> days,
                    Totals week, List<MonthTotal> months) {}
    record Row(long employeeId, String code, String name, int registeredDays, int workedDays, long minutes, long reviewCount) {}
    record WeekSummary(LocalDate monday, LocalDate today, List<Row> rows) {}

    private static final String SELECT = """
            select s.*, a.reason, a.actor_email, a.recorded_at as edited_at from attendance_session s
            left join lateral (select reason, actor_email, recorded_at from attendance_audit_log l
                where l.session_id=s.id order by l.id desc limit 1) a on true
            """;

    private final JdbcTemplate jdbc;
    private final ScheduleService schedules;
    private final AttendanceReportService reports;
    private final AttendanceTime time;

    TimesheetService(JdbcTemplate jdbc, ScheduleService schedules, AttendanceReportService reports, AttendanceTime time) {
        this.jdbc = jdbc;
        this.schedules = schedules;
        this.reports = reports;
        this.time = time;
    }

    /** Same rows and definitions as the Excel summary, for one week, ordered by employee code. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public WeekSummary weekSummary(LocalDate monday) {
        ScheduleService.validateMonday(monday);
        var report = reports.report(monday, monday.plusDays(6));
        var rows = report.summary().stream()
                .map(line -> new Row(line.employeeId(), line.code(), line.name(), line.registeredDays(),
                        line.workedDays(), line.minutes(), line.reviewCount()))
                .toList();
        return new WeekSummary(monday, AttendanceTime.day(report.serverTime()), rows);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public WeekCard ownerCard(long employeeId, LocalDate monday) {
        ScheduleService.validateMonday(monday);
        String name = jdbc.query("""
                select full_name || case when deleted_at is null then '' else ' (đã xóa)' end from employee_profile where id=?
                """, (rs, row) -> rs.getString(1), employeeId).stream().findFirst()
                .orElseThrow(() -> new AdminApiException(404, "not_found"));
        var now = time.now();
        var shifts = shifts(employeeId, monday, monday.plusDays(7), now);
        int mask = schedules.mask(employeeId, monday);
        List<DayView> days = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            var date = monday.plusDays(i);
            days.add(new DayView(date, ScheduleService.scheduled(mask, date),
                    shifts.stream().filter(shift -> day(shift).equals(date)).toList()));
        }
        List<MonthTotal> months = new ArrayList<>();
        for (var month : new LinkedHashSet<>(List.of(YearMonth.from(monday), YearMonth.from(monday.plusDays(6))))) {
            var totals = totals(shifts(employeeId, month.atDay(1), month.plusMonths(1).atDay(1), now));
            months.add(new MonthTotal(month.toString(), totals.days(), totals.minutes()));
        }
        return new WeekCard(employeeId, EmployeeService.code(employeeId), name, monday, AttendanceTime.day(now), days,
                totals(shifts), months);
    }

    /** The owner card without the schedule flag, edit details and versions. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public WeekCard employeeCard(long employeeId, LocalDate monday) {
        var card = ownerCard(employeeId, monday);
        var days = card.days().stream().map(day -> new DayView(day.date(), day.registered(), day.shifts().stream()
                .map(shift -> new ShiftView(shift.id(), shift.startedAt(), shift.endedAt(), shift.minutes(),
                        shift.status(), null, shift.edited(), null, null))
                .toList())).toList();
        return new WeekCard(card.employeeId(), card.code(), card.name(), card.monday(), card.today(), days,
                card.week(), card.months());
    }

    ShiftView shift(long id) {
        var now = time.now();
        return jdbc.query(SELECT + "where s.id=?", (rs, row) -> map(rs, row, now), id).stream().findFirst()
                .orElseThrow(() -> new AdminApiException(404, "not_found"));
    }

    private List<ShiftView> shifts(long employeeId, LocalDate from, LocalDate until, OffsetDateTime now) {
        return jdbc.query(SELECT + "where s.employee_id=? and s.started_at>=? and s.started_at<? order by s.started_at, s.id",
                (rs, row) -> map(rs, row, now), employeeId, from.atStartOfDay(AttendanceTime.ZONE).toOffsetDateTime(),
                until.atStartOfDay(AttendanceTime.ZONE).toOffsetDateTime());
    }

    /** Days and minutes count finished shifts only. */
    private static Totals totals(List<ShiftView> shifts) {
        int days = (int) shifts.stream().filter(shift -> shift.minutes() != null).map(TimesheetService::day).distinct().count();
        long minutes = shifts.stream().map(ShiftView::minutes).filter(Objects::nonNull).mapToLong(Long::longValue).sum();
        long review = shifts.stream().filter(shift -> shift.status() == AttendanceSession.Status.NEEDS_REVIEW).count();
        return new Totals(days, minutes, review);
    }

    private static LocalDate day(ShiftView shift) {
        return shift.startedAt().toLocalDate();
    }

    private static ShiftView map(ResultSet rs, int row, OffsetDateTime now) throws SQLException {
        var session = AttendanceSession.read(rs, row);
        var start = vietnam(session.startedAt());
        var end = session.endedAt() == null ? null : vietnam(session.endedAt());
        String reason = rs.getString("reason");
        var lastEdit = reason == null ? null : new LastEdit(reason, rs.getString("actor_email"),
                vietnam(rs.getObject("edited_at", OffsetDateTime.class)));
        return new ShiftView(session.id(), start, end, end == null ? null : Duration.between(start, end).toMinutes(),
                session.status(now), session.outOfSchedule(), lastEdit != null, lastEdit, session.version());
    }

    private static OffsetDateTime vietnam(OffsetDateTime time) {
        return time.atZoneSameInstant(AttendanceTime.ZONE).toOffsetDateTime();
    }
}
