package vn.memay.attendance;

import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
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

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.profiles.active=test", "spring.datasource.url=${TEST_DB_URL}",
        "server.servlet.session.cookie.secure=false"
})
// Closes its context afterwards: the full suite is close to the local Postgres connection limit.
@org.springframework.test.annotation.DirtiesContext
class EmployeePayIntegrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    private static final String BASE = "/api/v1/admin/attendance";

    @org.springframework.boot.test.context.TestConfiguration
    static class FixedTime {
        /** Wednesday 30/12/2026 09:00 in Vietnam, inside the pay month 2027-01. */
        @org.springframework.context.annotation.Bean @org.springframework.context.annotation.Primary
        java.time.Clock payTestClock() {
            return java.time.Clock.fixed(Instant.parse("2026-12-30T02:00:00Z"), java.time.ZoneOffset.UTC);
        }
    }

    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired EmployeePayService pays;
    @Autowired AttendanceReportService reports;
    private AdminHttpClient owner;
    private long an;

    @BeforeEach
    void setup() throws Exception {
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo("me_may_test");
        clearPay();
        for (String table : new String[]{"attendance_audit_log", "attendance_session", "employee_weekly_schedule",
                "attendance_week", "employee_pin_credential", "employee_profile"}) {
            jdbc.execute("delete from " + table);
        }
        PgTestData.clean(jdbc);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "owner@test.local", PgTestData.TEST_PASSWORD_HASH, "OWNER", true);
        owner = new AdminHttpClient(port);
        owner.login("owner@test.local");
        assertThat(owner.send("PUT", BASE + "/owner-pin", """
                {"password":"test-password-123","pin":"999999"}
                """, true).statusCode()).isEqualTo(204);
        an = employee("An", true, false);
    }

    /** The other attendance tests delete every profile, which these rows would block. */
    @AfterEach
    void clearPay() {
        jdbc.execute("delete from employee_month_bonus");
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

    private HttpResponse<String> put(String month, long employeeId, String rate, String bonuses, long version) throws Exception {
        return owner.send("PUT", BASE + "/pay/" + month + "/employees/" + employeeId,
                "{\"hourlyRateVnd\":" + rate + ",\"bonuses\":" + bonuses + ",\"version\":" + version + "}", true);
    }

    private static String bonus(String label, long amount) {
        return "{\"label\":" + AdminHttpClient.json(label) + ",\"amountVnd\":" + amount + "}";
    }

    private static final String TWO_BONUSES = "[" + bonus("Xăng xe", 100_000) + "," + bonus("Chuyên cần", 100_000) + "]";

    private void saved(String month, String rate, String bonuses, long version) throws Exception {
        var response = put(month, an, rate, bonuses, version);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
    }

    private JsonNode row(String month) throws Exception {
        var response = owner.send("GET", BASE + "/pay/" + month, null, false);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return AdminHttpClient.tree(response).path("rows").get(0);
    }

    private static void refused(HttpResponse<String> response, int status, String error) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(AdminHttpClient.tree(response).path("error").asString()).isEqualTo(error);
    }

    @Test
    void needsTheOwnerUnlock() throws Exception {
        refused(owner.send("GET", BASE + "/pay/2026-12", null, false), 423, "owner_locked");
        refused(put("2026-12", an, "25000", "[]", 0), 423, "owner_locked");
        assertThat(jdbc.queryForObject("select count(*) from employee_month_pay", Integer.class)).isZero();
    }

    @Test
    void carriesTheRateForwardButNotTheBonuses() throws Exception {
        unlock();
        saved("2026-12", "25000", TWO_BONUSES, 0);

        var own = row("2026-12");
        assertThat(own.path("hourlyRateVnd").asLong()).isEqualTo(25_000);
        assertThat(own.path("rateFrom").isNull()).isTrue();
        assertThat(own.path("version").asLong()).isEqualTo(1);
        assertThat(own.path("bonuses")).extracting(bonus -> bonus.path("label").asString()).containsExactly("Xăng xe", "Chuyên cần");
        assertThat(own.path("bonuses")).extracting(bonus -> bonus.path("amountVnd").asLong()).containsExactly(100_000L, 100_000L);

        var next = row("2027-01");
        assertThat(next.path("hourlyRateVnd").asLong()).isEqualTo(25_000);
        assertThat(next.path("rateFrom").asString()).isEqualTo("2026-12");
        assertThat(next.path("bonuses").size()).isZero();
        assertThat(next.path("version").asLong()).isZero();

        var earlier = row("2026-11");
        assertThat(earlier.path("hourlyRateVnd").isNull()).isTrue();
        assertThat(earlier.path("rateFrom").isNull()).isTrue();
    }

    @Test
    void listsTheSameEmployeesAsTheExcelFile() throws Exception {
        long gone = employee("Bình", false, true);
        employee("Châu", false, true);
        jdbc.update("""
                insert into attendance_session(employee_id, started_at, ended_at, original_started_at, original_ended_at,
                    is_out_of_schedule, start_request)
                select ?, t, t + interval '1 hour', t, t + interval '1 hour', true, gen_random_uuid()
                from (select timestamptz '2026-12-10 08:00:00+07' t) start
                """, gone);
        unlock();
        var december = AdminHttpClient.tree(owner.send("GET", BASE + "/pay/2026-12", null, false));
        assertThat(december.path("from").asString()).isEqualTo("2026-11-11");
        assertThat(december.path("to").asString()).isEqualTo("2026-12-10");
        assertThat(december.path("rows")).extracting(row -> row.path("name").asString()).containsExactly("An", "Bình (đã xóa)");
        var january = AdminHttpClient.tree(owner.send("GET", BASE + "/pay/2027-01", null, false));
        assertThat(january.path("rows")).extracting(row -> row.path("name").asString()).containsExactly("An");

        // Pay of someone who has left can still be settled.
        assertThat(put("2026-12", gone, "20000", "[]", 0).statusCode()).isEqualTo(200);
    }

    @Test
    void keepsSomeoneWhoLeftWithOnlyABonusToPay() throws Exception {
        unlock();
        saved("2027-01", "25000", "[" + bonus("Tết", 500_000) + "]", 0);
        jdbc.update("update employee_profile set active=false where id=?", an);

        assertThat(row("2027-01").path("bonuses").get(0).path("amountVnd").asLong()).isEqualTo(500_000);
        assertThat(reported("2026-12-11", "2027-01-10")).containsExactly("An");
        assertThat(reported("2026-11-11", "2027-01-31")).containsExactly("An");
        // No whole pay month, no bonus in the file: nothing to list An for.
        assertThat(reported("2026-12-01", "2026-12-31")).isEmpty();
        assertThat(reported("2026-12-28", "2027-01-03")).as("the week page").isEmpty();
        assertThat(reported("2026-11-11", "2026-12-10")).as("another pay month").isEmpty();
    }

    private List<String> reported(String from, String to) {
        return reports.report(LocalDate.parse(from), LocalDate.parse(to)).summary().stream()
                .map(AttendanceReportService.Summary::name).toList();
    }

    @Test
    void keepsAnOldMonthWhenALaterOneChanges() throws Exception {
        unlock();
        saved("2026-12", "25000", "[]", 0);
        saved("2027-01", "30000", "[]", 0);

        var pay = pays.pay(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 12, 31));
        assertThat(pay.rate(an, LocalDate.of(2026, 12, 10))).isEqualTo(25_000);
        assertThat(pay.rate(an, LocalDate.of(2026, 12, 11))).isEqualTo(30_000);
        assertThat(pay.rate(an, LocalDate.of(2026, 11, 10))).as("a later rate never reaches back").isNull();
        assertThat(pay.rate(an + 1, LocalDate.of(2026, 12, 10))).isNull();
    }

    @Test
    void refusesAnOldVersion() throws Exception {
        unlock();
        saved("2026-12", "25000", TWO_BONUSES, 0);

        var late = put("2026-12", an, "99000", "[]", 0);
        refused(late, 409, "version_conflict");
        assertThat(AdminHttpClient.tree(late).path("currentVersion").asLong()).isEqualTo(1);
        assertThat(row("2026-12").path("hourlyRateVnd").asLong()).isEqualTo(25_000);
        assertThat(row("2026-12").path("bonuses").size()).isEqualTo(2);

        saved("2026-12", "26000", "[]", 1);
        assertThat(row("2026-12").path("hourlyRateVnd").asLong()).isEqualTo(26_000);
        assertThat(row("2026-12").path("bonuses").size()).isZero();
        assertThat(row("2026-12").path("version").asLong()).isEqualTo(2);
        refused(put("2026-11", an, "26000", "[]", 4), 409, "version_conflict");
    }

    @Test
    void validatesInput() throws Exception {
        unlock();
        for (String rate : List.of("0", "-1", "null", "10000001")) {
            refused(put("2026-12", an, rate, "[]", 0), 400, "validation_error");
        }
        String many = IntStream.range(0, 21).mapToObj(i -> bonus("Khoản " + i, 1)).collect(Collectors.joining(",", "[", "]"));
        for (String bonuses : List.of("null", "[null]", "[" + bonus("\u3000", 1) + "]", "[" + bonus("\u00a0 \u202f\u2007", 1) + "]", "[" + bonus("Xăng xe", 0) + "]",
                "[" + bonus("Xăng xe", 1_000_000_001) + "]", "[" + bonus("x".repeat(101), 1) + "]", many)) {
            refused(put("2026-12", an, "25000", bonuses, 0), 400, "validation_error");
        }
        refused(put("2026-12", an + 999, "25000", "[]", 0), 404, "not_found");
        refused(put("1899-05", an, "25000", "[]", 0), 400, "invalid_range");
        assertThat(jdbc.queryForObject("select count(*) from employee_month_pay", Integer.class)).isZero();

        saved("2026-12", "10000000", "[" + bonus(" \u00a0Xăng xe\u00a0 ", 1_000_000_000) + "]", 0);
        assertThat(row("2026-12").path("bonuses").get(0).path("label").asString()).isEqualTo("Xăng xe");
    }

    @Test
    void countsOnlyWholePayMonthsForBonuses() throws Exception {
        unlock();
        saved("2026-12", "25000", TWO_BONUSES, 0);
        saved("2027-01", "25000", "[" + bonus("Tết", 500_000) + "]", 0);

        var calendarMonth = pays.pay(LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31));
        assertThat(calendarMonth.months()).isEmpty();
        assertThat(calendarMonth.bonuses()).isEmpty();
        var two = pays.pay(LocalDate.of(2026, 11, 11), LocalDate.of(2027, 1, 10));
        assertThat(two.months()).containsExactly(YearMonth.of(2026, 12), YearMonth.of(2027, 1));
        assertThat(two.bonuses().get(an)).containsExactly(
                new EmployeePayService.BonusLine(YearMonth.of(2026, 12), "Xăng xe", 100_000),
                new EmployeePayService.BonusLine(YearMonth.of(2026, 12), "Chuyên cần", 100_000),
                new EmployeePayService.BonusLine(YearMonth.of(2027, 1), "Tết", 500_000));
        assertThat(pays.pay(LocalDate.of(2026, 11, 12), LocalDate.of(2027, 1, 10)).months()).containsExactly(YearMonth.of(2027, 1));
    }

    @Test
    void recordsWhatChanged() throws Exception {
        unlock();
        saved("2026-12", "25000", "[]", 0);
        saved("2026-12", "26000", "[" + bonus("Xăng xe", 100_000) + "]", 1);

        var event = jdbc.queryForMap("""
                select target_type, target_id, before_data::text as b, after_data::text as a, aggregate_version
                from audit_event where action='SAVE_PAY' order by id desc limit 1
                """);
        assertThat(event.get("target_type")).isEqualTo("EMPLOYEE");
        assertThat(event.get("target_id")).isEqualTo(an);
        assertThat(event.get("aggregate_version")).isEqualTo(2L);
        assertThat((String) event.get("b")).contains("25000").doesNotContain("26000");
        assertThat((String) event.get("a")).contains("2026-12", "26000", "Xăng xe", "100000");
    }
}
