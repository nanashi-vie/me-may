package vn.memay.attendance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;

/** Hourly rate and bonuses per employee and pay month. A month never saved uses the latest earlier rate, looked up when read. */
@Service
class EmployeePayService {
    record Bonus(@NotBlank @Size(max = 100) String label, @NotNull @Min(1) @Max(1_000_000_000) Long amountVnd) {}
    /** {@code rateFrom}: the pay month (yyyy-MM) the rate is carried from; null for the month's own rate or none. */
    record Row(long employeeId, String code, String name, Long hourlyRateVnd, String rateFrom, List<Bonus> bonuses,
               long version) {}
    record Month(String month, LocalDate from, LocalDate to, List<Row> rows) {}
    record Save(@NotNull @Min(1) @Max(10_000_000) Long hourlyRateVnd,
                @NotNull @Size(max = 20) List<@NotNull @Valid Bonus> bonuses, long version) {}
    record BonusLine(YearMonth month, String label, long amountVnd) {}

    /** For the Excel file: every rate up to its last pay month, and bonuses of the pay months lying whole in the range. */
    record Pay(Map<Long, NavigableMap<YearMonth, Long>> rates, Map<Long, List<BonusLine>> bonuses, List<YearMonth> months) {
        static final Pay NONE = new Pay(Map.of(), Map.of(), List.of());

        /** The rate of the pay month {@code day} falls in, or null when none was entered up to then. */
        Long rate(long employeeId, LocalDate day) {
            var known = rates.get(employeeId);
            var entry = known == null ? null : known.floorEntry(PayMonths.of(day));
            return entry == null ? null : entry.getValue();
        }

        /** Codes of the employees with a finished shift that no rate covers. */
        List<String> missing(AttendanceReportService.Report report) {
            var unpaid = new HashSet<Long>();
            for (var shift : report.shifts()) {
                if (shift.minutes() != null && rate(shift.employeeId(), shift.day()) == null) unpaid.add(shift.employeeId());
            }
            return report.summary().stream().filter(employee -> unpaid.contains(employee.employeeId()))
                    .map(AttendanceReportService.Summary::code).toList();
        }
    }
    private record Stored(YearMonth month, long rate, long version) {}
    /** Also no-break spaces, which {@code strip()} keeps. */
    private static final Pattern EDGE_SPACE = Pattern.compile("^[\\s\\p{Z}]+|[\\s\\p{Z}]+$");

    private final JdbcTemplate jdbc;
    private final EmployeeService employees;
    private final AttendanceReportService reports;
    private final AuditService audit;

    EmployeePayService(JdbcTemplate jdbc, EmployeeService employees, AttendanceReportService reports, AuditService audit) {
        this.jdbc = jdbc;
        this.employees = employees;
        this.reports = reports;
        this.audit = audit;
    }

    /** The same employees as the sheets of that pay month's Excel file. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Month get(YearMonth month) {
        var report = reports.report(PayMonths.from(month), PayMonths.to(month));
        Map<Long, Stored> stored = new HashMap<>();
        jdbc.query("""
                select distinct on (employee_id) employee_id, pay_month, hourly_rate_vnd, version from employee_month_pay
                where pay_month<=? order by employee_id, pay_month desc
                """, rs -> {
            stored.put(rs.getLong(1), new Stored(YearMonth.from(rs.getObject(2, LocalDate.class)), rs.getLong(3), rs.getLong(4)));
        }, month.atDay(1));
        Map<Long, List<Bonus>> bonuses = new HashMap<>();
        jdbc.query("select employee_id, label, amount_vnd from employee_month_bonus where pay_month=? order by employee_id, position",
                rs -> {
                    bonuses.computeIfAbsent(rs.getLong(1), id -> new ArrayList<>()).add(new Bonus(rs.getString(2), rs.getLong(3)));
                }, month.atDay(1));
        var rows = report.summary().stream().map(employee -> {
            var pay = stored.get(employee.employeeId());
            boolean own = pay != null && pay.month().equals(month);
            return new Row(employee.employeeId(), employee.code(), employee.name(), pay == null ? null : pay.rate(),
                    pay == null || own ? null : pay.month().toString(),
                    bonuses.getOrDefault(employee.employeeId(), List.of()), own ? pay.version() : 0);
        }).toList();
        return new Month(month.toString(), report.from(), report.to(), rows);
    }

    /** Replaces the month's rate and bonuses; {@code version} 0 means the month was never saved. */
    @Transactional
    public Row save(YearMonth month, long employeeId, Save input, AdminUser actor) {
        if (PayMonths.from(month).getYear() < 1900 || PayMonths.to(month).getYear() > 9998) {
            throw new AdminApiException(400, "invalid_range");
        }
        var bonuses = input.bonuses().stream().map(bonus -> new Bonus(EDGE_SPACE.matcher(bonus.label()).replaceAll(""), bonus.amountVnd())).toList();
        if (bonuses.stream().anyMatch(bonus -> bonus.label().isEmpty())) {
            throw AdminApiException.field("bonuses", "Nhập tên khoản thưởng");
        }
        var employee = employees.list().stream().filter(profile -> profile.id() == employeeId).findFirst()
                .orElseThrow(() -> new AdminApiException(404, "not_found"));
        var key = month.atDay(1);
        var before = stored(employeeId, key);
        if ((before == null ? 0 : before.version()) != input.version()) {
            throw AdminApiException.conflict(before == null ? 0 : before.version());
        }
        var earlier = jdbc.query("select label, amount_vnd from employee_month_bonus where employee_id=? and pay_month=? order by position",
                (rs, row) -> new Bonus(rs.getString(1), rs.getLong(2)), employeeId, key);
        long rate = input.hourlyRateVnd();
        if (before != null) {
            jdbc.update("""
                    update employee_month_pay set hourly_rate_vnd=?, version=version+1, updated_at=now(), updated_by=?
                    where employee_id=? and pay_month=?""", rate, actor.getEmail(), employeeId, key);
        } else if (jdbc.update("""
                insert into employee_month_pay(employee_id, pay_month, hourly_rate_vnd, updated_by) values (?,?,?,?)
                on conflict do nothing""", employeeId, key, rate, actor.getEmail()) == 0) {
            throw AdminApiException.conflict(stored(employeeId, key).version());
        }
        jdbc.update("delete from employee_month_bonus where employee_id=? and pay_month=?", employeeId, key);
        for (int position = 0; position < bonuses.size(); position++) {
            var bonus = bonuses.get(position);
            jdbc.update("insert into employee_month_bonus(employee_id, pay_month, position, label, amount_vnd) values (?,?,?,?,?)",
                    employeeId, key, position, bonus.label(), bonus.amountVnd());
        }
        long version = input.version() + 1;
        // The month goes only into "after": the audit log drops fields that are equal on both sides.
        audit.record(actor, "EMPLOYEE", employeeId, "SAVE_PAY",
                before == null ? Map.of() : Map.of("hourlyRateVnd", before.rate(), "bonuses", earlier),
                Map.of("payMonth", month.toString(), "hourlyRateVnd", rate, "bonuses", bonuses), version);
        return new Row(employeeId, employee.code(), employee.reportName(), rate, null, bonuses, version);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Pay pay(LocalDate from, LocalDate to) {
        Map<Long, NavigableMap<YearMonth, Long>> rates = new HashMap<>();
        jdbc.query("select employee_id, pay_month, hourly_rate_vnd from employee_month_pay where pay_month<=?", rs -> {
            rates.computeIfAbsent(rs.getLong(1), id -> new TreeMap<>())
                    .put(YearMonth.from(rs.getObject(2, LocalDate.class)), rs.getLong(3));
        }, PayMonths.of(to).atDay(1));
        var months = PayMonths.whole(from, to);
        Map<Long, List<BonusLine>> bonuses = new HashMap<>();
        if (!months.isEmpty()) {
            jdbc.query("""
                    select employee_id, pay_month, label, amount_vnd from employee_month_bonus
                    where pay_month between ? and ? order by employee_id, pay_month, position
                    """, rs -> {
                bonuses.computeIfAbsent(rs.getLong(1), id -> new ArrayList<>()).add(new BonusLine(
                        YearMonth.from(rs.getObject(2, LocalDate.class)), rs.getString(3), rs.getLong(4)));
            }, months.getFirst().atDay(1), months.getLast().atDay(1));
        }
        return new Pay(rates, bonuses, months);
    }

    private Stored stored(long employeeId, LocalDate key) {
        return jdbc.query("""
                select hourly_rate_vnd, version from employee_month_pay where employee_id=? and pay_month=? for update
                """, (rs, row) -> new Stored(YearMonth.from(key), rs.getLong(1), rs.getLong(2)), employeeId, key)
                .stream().findFirst().orElse(null);
    }
}
