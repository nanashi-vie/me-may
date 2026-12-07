package vn.memay.attendance;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.profiles.active=test", "spring.datasource.url=${TEST_DB_URL}",
        "server.servlet.session.cookie.secure=false"
})
class PunchSessionIntegrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> vn.memay.support.PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    private static final Instant OPENING = Instant.parse("2026-11-09T01:30:00Z");
    private static final AtomicReference<Instant> NOW = new AtomicReference<>(OPENING);
    private static final String API = "/api/v1/admin/attendance";

    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;
    private HttpClient client;

    @org.springframework.boot.test.context.TestConfiguration
    static class FixedTime {
        @org.springframework.context.annotation.Bean @org.springframework.context.annotation.Primary
        java.time.Clock attendanceTestClock() {
            return new java.time.Clock() {
                @Override public java.time.ZoneId getZone() { return java.time.ZoneOffset.UTC; }
                @Override public java.time.Clock withZone(java.time.ZoneId zone) { return java.time.Clock.fixed(instant(), zone); }
                @Override public Instant instant() { return NOW.get(); }
            };
        }
    }

    @BeforeEach
    void setup() throws Exception {
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo("me_may_test");
        NOW.set(OPENING);
        for (String table : new String[]{"attendance_month_note", "owner_pin_credential", "attendance_report_note", "attendance_period_note", "attendance_audit_log", "attendance_session", "employee_weekly_schedule",
                "attendance_week", "employee_pin_credential", "employee_profile"}) {
            if (Boolean.TRUE.equals(jdbc.queryForObject("select to_regclass(?) is not null", Boolean.class, table))) {
                jdbc.execute("delete from " + table);
            }
        }
        vn.memay.support.PgTestData.clean(jdbc);
        var hash = vn.memay.support.PgTestData.TEST_PASSWORD_HASH;
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "owner@test.local", hash, "OWNER", true);
        client = HttpClient.newBuilder().cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL)).build();
        assertThat(send("POST", "/api/v1/auth/login", "application/x-www-form-urlencoded",
                "username=owner@test.local&password=test-password-123", csrf()).statusCode()).isEqualTo(200);
    }

    private HttpResponse<String> send(String method, String path, String type, String body, String csrf) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (csrf != null) builder.header("X-CSRF-TOKEN", csrf);
        if (type != null) builder.header("Content-Type", type);
        builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private String csrf() throws Exception {
        return JsonPath.read(send("GET", "/api/v1/auth/csrf", null, null, null).body(), "$.token");
    }

    private HttpResponse<String> post(String path, String json) throws Exception {
        return send("POST", API + path, "application/json", json, csrf());
    }

    private int employee(String name, String pin) throws Exception {
        var response = post("/employees", """
                {"fullName":"%s","pin":"%s"}
                """.formatted(name, pin));
        assertThat(response.statusCode()).isEqualTo(201);
        return JsonPath.read(response.body(), "$.id");
    }

    private String token(int id, String pin) throws Exception {
        var response = post("/punch/verify", """
                {"employeeId":%d,"pin":"%s"}
                """.formatted(id, pin));
        assertThat(response.statusCode()).isEqualTo(200);
        return JsonPath.read(response.body(), "$.token");
    }

    private HttpResponse<String> punch(String token, boolean acknowledged) throws Exception {
        return post("/punch", """
                {"token":"%s","action":"START","acknowledgedOutsideSchedule":%s}
                """.formatted(token, acknowledged));
    }

    private HttpResponse<String> timesheet(String token, String monday) throws Exception {
        return post("/punch/timesheet", """
                {"token":"%s","monday":"%s"}
                """.formatted(token, monday));
    }

    private void advance(long seconds) { NOW.set(NOW.get().plusSeconds(seconds)); }

    @Test void grantLivesFiveMinutes() throws Exception {
        int id = employee("Nguyễn An", "012345");
        String token = token(id, "012345");
        advance(4 * 60 + 59);
        assertThat(punch(token, true).statusCode()).isEqualTo(200);

        String late = token(id, "012345");
        advance(5 * 60 + 1);
        assertThat(punch(late, true).statusCode()).isEqualTo(403);
    }

    @Test void verifyReportsFiveMinuteExpiry() throws Exception {
        int id = employee("Nguyễn An", "012345");
        var response = post("/punch/verify", """
                {"employeeId":%d,"pin":"012345"}
                """.formatted(id));
        assertThat(java.time.OffsetDateTime.parse(JsonPath.read(response.body(), "$.expiresAt")).toInstant())
                .isEqualTo(OPENING.plusSeconds(300));
    }

    @Test void timesheetSlidesTheGrant() throws Exception {
        int id = employee("Nguyễn An", "012345");
        String token = token(id, "012345");
        advance(4 * 60);
        var card = timesheet(token, "2026-11-09");
        assertThat(card.statusCode()).isEqualTo(200);
        assertThat(JsonPath.<Integer>read(card.body(), "$.employeeId")).isEqualTo(id);
        advance(4 * 60);
        assertThat(timesheet(token, "2026-11-09").statusCode()).isEqualTo(200);
        advance(4 * 60 + 59);
        assertThat(punch(token, true).statusCode()).isEqualTo(200);
    }

    @Test void rejectedPunchStillSlidesButExpiryDoesNot() throws Exception {
        int id = employee("Nguyễn An", "012345");
        String token = token(id, "012345");
        advance(4 * 60);
        assertThat(punch(token, false).statusCode()).isEqualTo(409);
        advance(4 * 60);
        assertThat(punch(token, true).statusCode()).isEqualTo(200);

        String expired = token(id, "012345");
        advance(5 * 60);
        assertThat(timesheet(expired, "2026-11-09").statusCode()).isEqualTo(403);
        assertThat(timesheet(expired, "2026-11-09").body()).contains("punch_expired");
    }

    @Test void timesheetRejectsWrongTokenNonMondayAndNeverCrossesEmployees() throws Exception {
        int a = employee("Nguyễn An", "012345");
        int b = employee("Trần Bình", "654321");
        String tokenA = token(a, "012345");
        assertThat(timesheet(java.util.UUID.randomUUID().toString(), "2026-11-09").statusCode()).isEqualTo(403);
        assertThat(timesheet(tokenA, "2026-11-10").statusCode()).isEqualTo(400);
        var card = timesheet(tokenA, "2026-11-09");
        assertThat(JsonPath.<Integer>read(card.body(), "$.employeeId")).isEqualTo(a).isNotEqualTo(b);
        assertThat(card.body()).doesNotContain("Trần Bình");
        // The body has no employee id, so a second verify replaces the grant and the old token stops working.
        String tokenB = token(b, "654321");
        assertThat(timesheet(tokenA, "2026-11-09").statusCode()).isEqualTo(403);
        assertThat(JsonPath.<Integer>read(timesheet(tokenB, "2026-11-09").body(), "$.employeeId")).isEqualTo(b);
    }

    @Test void keptGrantCannotRecordANewPunchAfterASuccessfulOne() throws Exception {
        int id = employee("Nguyễn An", "012345");
        String token = token(id, "012345");
        assertThat(punch(token, true).statusCode()).isEqualTo(200);
        var end = post("/punch", """
                {"token":"%s","action":"END","acknowledgedOutsideSchedule":true}
                """.formatted(token));
        assertThat(end.statusCode()).isEqualTo(409);
        assertThat(end.body()).contains("shift_changed");
        assertThat(jdbc.queryForObject("select count(*) from attendance_session where employee_id=? and ended_at is not null",
                Integer.class, id)).isZero();
    }

    @Test void employeeCardHidesOwnerOnlyEditDetails() throws Exception {
        int id = employee("Nguyễn An", "012345");
        assertThat(send("PUT", API + "/owner-pin", "application/json", """
                {"password":"test-password-123","pin":"999999"}
                """, csrf()).statusCode()).isEqualTo(204);
        assertThat(post("/owner-pin/unlock", """
                {"pin":"999999"}
                """).statusCode()).isEqualTo(204);
        var started = java.time.OffsetDateTime.parse("2026-11-09T06:00:00+07:00");
        long shift = jdbc.queryForObject("""
                insert into attendance_session(employee_id, started_at, ended_at, original_started_at, original_ended_at,
                    is_out_of_schedule, start_request) values (?, ?, ?, ?, ?, true, ?) returning id
                """, Long.class, id, started, started.plusHours(1), started, started.plusHours(1), java.util.UUID.randomUUID());
        var edit = send("PUT", API + "/shifts/" + shift, "application/json", """
                {"startedAt":"2026-11-09T06:00:00+07:00","endedAt":"2026-11-09T07:30:00+07:00","reason":"quen bam gio","version":0}
                """, csrf());
        assertThat(edit.statusCode()).as(edit.body()).isEqualTo(200);

        String card = timesheet(token(id, "012345"), "2026-11-09").body();
        assertThat(JsonPath.<Boolean>read(card, "$.days[0].shifts[0].edited")).isTrue();
        assertThat(JsonPath.<Object>read(card, "$.days[0].shifts[0].lastEdit")).isNull();
        assertThat(JsonPath.<Object>read(card, "$.days[0].shifts[0].outOfSchedule")).isNull();
        assertThat(JsonPath.<Object>read(card, "$.days[0].shifts[0].version")).isNull();
        assertThat(card).doesNotContain("quen bam gio");
    }

    @Test void exitDropsTheGrantAndAcceptsFormCsrf() throws Exception {
        int id = employee("Nguyễn An", "012345");
        String token = token(id, "012345");
        String form = "application/x-www-form-urlencoded;charset=UTF-8";
        assertThat(send("POST", API + "/punch/exit", form, "", null).statusCode()).isEqualTo(403);
        assertThat(timesheet(token, "2026-11-09").statusCode()).isEqualTo(200);
        String body = "_csrf=" + URLEncoder.encode(csrf(), StandardCharsets.UTF_8);
        assertThat(send("POST", API + "/punch/exit", form, body, null).statusCode()).isEqualTo(204);
        assertThat(punch(token, true).statusCode()).isEqualTo(403);
        assertThat(timesheet(token, "2026-11-09").statusCode()).isEqualTo(403);
    }

    @Test void successfulPunchKeepsTheGrantSoRetriesAreIdempotent() throws Exception {
        int id = employee("Nguyễn An", "012345");
        String token = token(id, "012345");
        assertThat(punch(token, true).statusCode()).isEqualTo(200);
        assertThat(punch(token, true).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select count(*) from attendance_session where employee_id=?", Integer.class, id))
                .isEqualTo(1);
        assertThat(timesheet(token, "2026-11-09").statusCode()).isEqualTo(200);
    }
}
