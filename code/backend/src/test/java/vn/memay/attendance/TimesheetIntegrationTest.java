package vn.memay.attendance;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.PgTestData;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.profiles.active=test", "spring.datasource.url=${TEST_DB_URL}",
        "server.servlet.session.cookie.secure=false"
})
// Closes its context afterwards: the full suite is close to the local Postgres connection limit.
@org.springframework.test.annotation.DirtiesContext
class TimesheetIntegrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    private static final String BASE = "/api/v1/admin/attendance";
    /** Monday 07/12/2026 09:00 in Vietnam. */
    private static final Instant START = Instant.parse("2026-12-07T02:00:00Z");
    private static final AtomicReference<Instant> NOW = new AtomicReference<>(START);

    @org.springframework.boot.test.context.TestConfiguration
    static class FixedTime {
        @org.springframework.context.annotation.Bean @org.springframework.context.annotation.Primary
        java.time.Clock timesheetTestClock() {
            return new java.time.Clock() {
                @Override public java.time.ZoneId getZone() { return java.time.ZoneOffset.UTC; }
                @Override public java.time.Clock withZone(java.time.ZoneId zone) { return java.time.Clock.fixed(instant(), zone); }
                @Override public Instant instant() { return NOW.get(); }
            };
        }
    }

    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired TimesheetService timesheets;
    private AdminHttpClient owner;

    @BeforeEach
    void setup() throws Exception {
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo("me_may_test");
        NOW.set(START);
        for (String table : new String[]{"attendance_report_note", "attendance_period_note", "attendance_audit_log",
                "attendance_session", "employee_weekly_schedule", "attendance_week", "employee_pin_credential", "employee_profile"}) {
            jdbc.execute("delete from " + table);
        }
        PgTestData.clean(jdbc);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "owner@test.local", PgTestData.TEST_PASSWORD_HASH, "OWNER", true);
        owner = new AdminHttpClient(port);
        owner.login("owner@test.local");
        assertThat(owner.send("PUT", BASE + "/owner-pin", """
                {"password":"test-password-123","pin":"999999"}
                """, true).statusCode()).isEqualTo(204);
    }

    /** The other attendance tests delete every profile, which these rows would block. */
    @AfterEach
    void clearPay() {
        jdbc.execute("delete from employee_month_pay");
    }

    private void unlock() throws Exception {
        assertThat(owner.send("POST", BASE + "/owner-pin/unlock", """
                {"pin":"999999"}
                """, true).statusCode()).isEqualTo(204);
    }

    private long employee(String name, boolean active, boolean deleted) {
        return jdbc.queryForObject("""
                insert into employee_profile(full_name, display_name, active, deleted_at)
                values (?, ?, ?, case when ? then current_timestamp end) returning id
                """, Long.class, name, name, active, deleted);
    }

    private long shift(long employeeId, String start, String end) {
        var started = OffsetDateTime.parse(start + "+07:00");
        var ended = end == null ? null : OffsetDateTime.parse(end + "+07:00");
        return jdbc.queryForObject("""
                insert into attendance_session(employee_id, started_at, ended_at, original_started_at, original_ended_at,
                    is_out_of_schedule, start_request) values (?, ?, ?, ?, ?, true, ?) returning id
                """, Long.class, employeeId, started, ended, started, ended, UUID.randomUUID());
    }

    private JsonNode get(String path) throws Exception {
        var response = owner.send("GET", BASE + path, null, false);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return AdminHttpClient.tree(response);
    }

    @Test
    void weekCardSplitsMonthsCountsFinishedShiftsAndHidesEditsFromEmployees() throws Exception {
        long an = employee("An", true, false);
        long gone = employee("Bình", false, true);
        employee("Châu", false, false);
        long dung = employee("Dũng", true, false);
        jdbc.update("insert into attendance_week(week_start_date) values ('2026-11-30')");
        jdbc.update("insert into employee_weekly_schedule values (?, '2026-11-30', 3)", an);
        long first = shift(an, "2026-11-30T08:00:00", "2026-11-30T17:00:00");
        shift(an, "2026-12-01T22:00:00", "2026-12-02T01:30:00");
        shift(an, "2026-11-15T08:00:00", "2026-11-15T10:00:00");
        shift(an, "2026-12-05T09:00:00", "2026-12-05T10:00:00");
        shift(an, "2026-12-06T08:00:00", null);
        shift(gone, "2026-12-02T08:00:00", "2026-12-02T09:00:00");
        jdbc.update("""
                insert into attendance_audit_log(session_id, actor_email, old_started_at, old_ended_at,
                    new_started_at, new_ended_at, reason)
                select id, 'owner@test.local', started_at, ended_at, started_at, ended_at, 'Quên bấm' from attendance_session where id=?
                """, first);

        assertThat(owner.send("GET", BASE + "/timesheet/week/2026-11-30", null, false).statusCode()).isEqualTo(423);
        assertThat(owner.send("GET", BASE + "/timesheet/week/2026-11-30/employees/" + an, null, false).statusCode())
                .isEqualTo(423);
        unlock();
        for (String path : List.of("/timesheet/week/2026-12-01", "/timesheet/week/2026-12-01/employees/" + an)) {
            var invalid = owner.send("GET", BASE + path, null, false);
            assertThat(invalid.statusCode()).isEqualTo(400);
            assertThat(AdminHttpClient.tree(invalid).path("error").asString()).isEqualTo("invalid_week");
        }

        var card = get("/timesheet/week/2026-11-30/employees/" + an);
        assertThat(card.path("name").asString()).isEqualTo("An");
        assertThat(card.path("code").asString()).startsWith("EMP-");
        assertThat(card.path("today").asString()).isEqualTo("2026-12-07");
        assertThat(card.path("days")).hasSize(7);
        assertThat(card.path("days").get(0).path("registered").asBoolean()).isTrue();
        assertThat(card.path("days").get(1).path("registered").asBoolean()).isTrue();
        assertThat(card.path("days").get(2).path("registered").asBoolean()).isFalse();
        var tuesday = card.path("days").get(1).path("shifts");
        assertThat(tuesday).hasSize(1);
        assertThat(tuesday.get(0).path("minutes").asLong()).isEqualTo(210);
        assertThat(card.path("days").get(2).path("shifts")).isEmpty();
        var monday = card.path("days").get(0).path("shifts").get(0);
        assertThat(monday.path("edited").asBoolean()).isTrue();
        assertThat(monday.path("lastEdit").path("reason").asString()).isEqualTo("Quên bấm");
        assertThat(monday.path("lastEdit").path("actorEmail").asString()).isEqualTo("owner@test.local");
        assertThat(monday.path("outOfSchedule").asBoolean()).isTrue();
        assertThat(monday.path("version").asLong()).isZero();
        var open = card.path("days").get(6).path("shifts").get(0);
        assertThat(open.path("status").asString()).isEqualTo("NEEDS_REVIEW");
        assertThat(open.path("minutes").isNull()).isTrue();
        assertThat(card.path("week").path("days").asInt()).isEqualTo(3);
        assertThat(card.path("week").path("minutes").asLong()).isEqualTo(810);
        assertThat(card.path("week").path("reviewCount").asLong()).isEqualTo(1);
        var months = card.path("months");
        assertThat(months).hasSize(2);
        assertThat(months.get(0).path("month").asString()).isEqualTo("2026-11");
        assertThat(months.get(0).path("days").asInt()).isEqualTo(2);
        assertThat(months.get(0).path("minutes").asLong()).isEqualTo(660);
        assertThat(months.get(1).path("month").asString()).isEqualTo("2026-12");
        assertThat(months.get(1).path("days").asInt()).isEqualTo(2);
        assertThat(months.get(1).path("minutes").asLong()).isEqualTo(270);

        var single = get("/timesheet/week/2026-12-07/employees/" + an).path("months");
        assertThat(single).hasSize(1);
        assertThat(single.get(0).path("month").asString()).isEqualTo("2026-12");

        var employeeView = timesheets.employeeCard(an, LocalDate.of(2026, 11, 30));
        var plain = employeeView.days().getFirst().shifts().getFirst();
        assertThat(plain.edited()).isTrue();
        assertThat(plain.lastEdit()).isNull();
        assertThat(plain.outOfSchedule()).isNull();
        assertThat(plain.version()).isNull();
        assertThat(employeeView.week()).isEqualTo(new TimesheetService.Totals(3, 810, 1));

        assertThat(get("/timesheet/week/2026-11-30/employees/" + gone).path("name").asString()).isEqualTo("Bình (đã xóa)");
        assertThat(owner.send("GET", BASE + "/timesheet/week/2026-11-30/employees/999999", null, false).statusCode())
                .isEqualTo(404);

        var summary = get("/timesheet/week/2026-11-30");
        assertThat(summary.path("monday").asString()).isEqualTo("2026-11-30");
        var rows = summary.path("rows");
        assertThat(rows).hasSize(3);
        assertThat(rows.get(0).path("employeeId").asLong()).isEqualTo(an);
        assertThat(rows.get(0).path("registeredDays").asInt()).isEqualTo(2);
        assertThat(rows.get(0).path("workedDays").asInt()).isEqualTo(3);
        assertThat(rows.get(0).path("minutes").asLong()).isEqualTo(810);
        assertThat(rows.get(0).path("reviewCount").asLong()).isEqualTo(1);
        assertThat(rows.get(1).path("name").asString()).isEqualTo("Bình (đã xóa)");
        assertThat(rows.get(2).path("employeeId").asLong()).isEqualTo(dung);
        assertThat(rows.get(2).path("workedDays").asInt()).isZero();
    }

    @Test
    void countsTheMinutesShownOnTheCardAndInExcel() throws Exception {
        NOW.set(Instant.parse("2026-12-07T05:00:00Z"));
        long an = employee("An", true, false);
        shift(an, "2026-12-07T08:00:50", "2026-12-07T09:00:10");
        unlock();

        var card = get("/timesheet/week/2026-12-07/employees/" + an);
        assertThat(card.path("week").path("minutes").asLong()).isEqualTo(60);
        assertThat(card.path("months").get(0).path("minutes").asLong()).isEqualTo(60);
        assertThat(get("/timesheet/week/2026-12-07").path("rows").get(0).path("minutes").asLong()).isEqualTo(60);
        var file = owner.download(BASE + "/report.xlsx?from=2026-12-07&to=2026-12-07");
        try (var book = new XSSFWorkbook(new ByteArrayInputStream(file.body()))) {
            assertThat(book.getSheet("An").getRow(1).getCell(4).getNumericCellValue()).isEqualTo(60 / 1440.0);
        }
    }

    @Test
    void excelNamesFinishedShiftsWithoutARate() throws Exception {
        long an = employee("An", true, false);
        long binh = employee("Bình", true, false);
        long chau = employee("Châu", true, false);
        shift(an, "2026-12-07T07:00:00", "2026-12-07T08:00:00");
        shift(binh, "2026-12-07T07:00:00", "2026-12-07T08:00:00");
        shift(chau, "2026-12-07T08:00:00", null);
        jdbc.update("insert into employee_month_pay(employee_id, pay_month, hourly_rate_vnd) values (?, '2026-11-01', 25000)", an);
        unlock();

        String file = BASE + "/report.xlsx?from=2026-12-07&to=2026-12-07";
        var missing = owner.download(file);
        assertThat(missing.headers().firstValue("X-Missing-Rate")).contains(EmployeeService.code(binh));
        try (var book = new XSSFWorkbook(new ByteArrayInputStream(missing.body()))) {
            assertThat(book.getSheet("An").getRow(1).getCell(6).getNumericCellValue()).isEqualTo(25_000);
        }
        jdbc.update("insert into employee_month_pay(employee_id, pay_month, hourly_rate_vnd) values (?, '2026-12-01', 25000)", binh);
        assertThat(owner.download(file).headers().firstValue("X-Missing-Rate")).isEmpty();
    }

    @Test
    void excelCoversInclusiveRangeWithoutNotes() throws Exception {
        NOW.set(Instant.parse("2026-12-11T02:00:00Z"));
        long an = employee("An", true, false);
        long binh = employee("Bình", false, true);
        shift(binh, "2026-11-12T08:00:00", "2026-11-12T09:00:00");
        employee("Châu", false, true);
        shift(an, "2026-11-10T23:59:00", "2026-11-11T00:05:00");
        shift(an, "2026-11-11T00:10:00", "2026-11-11T02:10:00");
        shift(an, "2026-12-10T19:00:00", "2026-12-10T20:00:00");
        shift(an, "2026-12-11T00:30:00", "2026-12-11T01:30:00");
        jdbc.update("insert into attendance_report_note(period, period_start, note_text) values ('MONTH', '2026-12-01', 'Ghi chú chung cũ')");

        String range = "/report.xlsx?from=2026-11-11&to=2026-12-10";
        assertThat(owner.download(BASE + range).statusCode()).isEqualTo(423);
        unlock();
        var response = owner.download(BASE + range);
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("content-disposition").orElse(""))
                .contains("bang-cong_11-11-2026_10-12-2026.xlsx");
        try (var book = new XSSFWorkbook(new ByteArrayInputStream(response.body()))) {
            assertThat(book).extracting(org.apache.poi.ss.usermodel.Sheet::getSheetName).containsExactly("An", "Bình (đã xóa)");
            var anSheet = book.getSheet("An");
            assertThat(anSheet.getPhysicalNumberOfRows()).isEqualTo(33);
            assertThat(anSheet.getRow(1).getCell(1).getLocalDateTimeCellValue().toLocalDate()).isEqualTo(LocalDate.of(2026, 11, 11));
            assertThat(anSheet.getRow(30).getCell(1).getLocalDateTimeCellValue().toLocalDate()).isEqualTo(LocalDate.of(2026, 12, 10));
            assertThat(anSheet.getRow(31).getCell(1).getNumericCellValue()).isEqualTo(2);
            assertThat(anSheet.getRow(31).getCell(4).getNumericCellValue()).isCloseTo(3 / 24.0, within(1e-9));
            List<String> texts = new ArrayList<>();
            for (var sheet : book) for (var row : sheet) for (Cell cell : row) {
                if (cell.getCellType() == CellType.STRING) texts.add(cell.getStringCellValue());
            }
            assertThat(texts).noneMatch(text -> text.contains("Ghi chú"));
        }
        assertThat(owner.download(BASE + "/report.xlsx?from=2026-01-01&to=2027-01-02").statusCode()).isEqualTo(400);
        assertThat(owner.send("GET", BASE + "/report.xlsx?from=2026-12-10&to=2026-11-11", null, false).body())
                .contains("invalid_range");
        assertThat(owner.download(BASE + "/report.xlsx?from=2026-01-01&to=2026-12-31").statusCode()).isEqualTo(200);
    }
}
