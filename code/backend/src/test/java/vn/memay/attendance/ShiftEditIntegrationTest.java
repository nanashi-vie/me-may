package vn.memay.attendance;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.PgTestData;

import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.profiles.active=test", "spring.datasource.url=${TEST_DB_URL}",
        "server.servlet.session.cookie.secure=false"
})
// Closes its context afterwards: the full suite is close to the local Postgres connection limit.
@org.springframework.test.annotation.DirtiesContext
class ShiftEditIntegrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    private static final String BASE = "/api/v1/admin/attendance";
    /** Monday 07/12/2026 08:00 in Vietnam. */
    private static final Instant START = Instant.parse("2026-12-07T01:00:00Z");
    private static final AtomicReference<Instant> NOW = new AtomicReference<>(START);

    @org.springframework.boot.test.context.TestConfiguration
    static class FixedTime {
        @org.springframework.context.annotation.Bean @org.springframework.context.annotation.Primary
        java.time.Clock shiftEditTestClock() {
            return new java.time.Clock() {
                @Override public java.time.ZoneId getZone() { return java.time.ZoneOffset.UTC; }
                @Override public java.time.Clock withZone(java.time.ZoneId zone) { return java.time.Clock.fixed(instant(), zone); }
                @Override public Instant instant() { return NOW.get(); }
            };
        }
    }

    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;
    private AdminHttpClient owner;
    private long employeeId;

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
        var created = owner.send("POST", BASE + "/employees", """
                {"fullName":"Nguyễn An","pin":"012345"}
                """, true);
        assertThat(created.statusCode()).isEqualTo(201);
        employeeId = AdminHttpClient.tree(created).path("id").asLong();
    }

    private void unlock() throws Exception {
        assertThat(owner.send("POST", BASE + "/owner-pin/unlock", """
                {"pin":"999999"}
                """, true).statusCode()).isEqualTo(204);
    }

    private String verify() throws Exception {
        var response = owner.send("POST", BASE + "/punch/verify", """
                {"employeeId":%d,"pin":"012345"}
                """.formatted(employeeId), true);
        assertThat(response.statusCode()).isEqualTo(200);
        return AdminHttpClient.tree(response).path("token").asString();
    }

    private HttpResponse<String> punch(String token, String action) throws Exception {
        return owner.send("POST", BASE + "/punch", """
                {"token":"%s","action":"%s","acknowledgedOutsideSchedule":true}
                """.formatted(token, action), true);
    }

    private long shift(String start, String end) {
        var started = OffsetDateTime.parse(start + "+07:00");
        var ended = end == null ? null : OffsetDateTime.parse(end + "+07:00");
        return jdbc.queryForObject("""
                insert into attendance_session(employee_id, started_at, ended_at, original_started_at, original_ended_at,
                    is_out_of_schedule, start_request) values (?, ?, ?, ?, ?, false, ?) returning id
                """, Long.class, employeeId, started, ended, started, ended, UUID.randomUUID());
    }

    private HttpResponse<String> edit(long id, String start, String end, String reason, long version) throws Exception {
        String body = AdminHttpClient.json(new java.util.HashMap<String, Object>() {{
            put("startedAt", start + "+07:00");
            put("endedAt", end == null ? null : end + "+07:00");
            put("reason", reason);
            put("version", version);
        }});
        return owner.send("PUT", BASE + "/shifts/" + id, body, true);
    }

    private static void assertError(HttpResponse<String> response, int status, String error) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(response.body()).contains(error);
    }

    private long version(long id) {
        return jdbc.queryForObject("select version from attendance_session where id=?", Long.class, id);
    }

    @Test
    void closesOpenShiftAuditsItAndInvalidatesTheGrant() throws Exception {
        assertThat(punch(verify(), "START").statusCode()).isEqualTo(200);
        long id = jdbc.queryForObject("select id from attendance_session where employee_id=?", Long.class, employeeId);
        NOW.set(Instant.parse("2026-12-07T02:00:00Z"));
        String grant = verify();

        assertError(edit(id, "2026-12-07T08:00:00", "2026-12-07T08:45:00", "Quên bấm", version(id)), 423, "owner_locked");
        unlock();
        long before = version(id);
        var closed = edit(id, "2026-12-07T08:00:00", "2026-12-07T08:45:00", "  Quên bấm  ", before);
        assertThat(closed.statusCode()).as(closed.body()).isEqualTo(200);
        var view = AdminHttpClient.tree(closed);
        assertThat(view.path("status").asString()).isEqualTo("COMPLETED");
        assertThat(view.path("minutes").asLong()).isEqualTo(45);
        assertThat(view.path("edited").asBoolean()).isTrue();
        assertThat(view.path("lastEdit").path("reason").asString()).isEqualTo("Quên bấm");
        assertThat(view.path("version").asLong()).isEqualTo(before + 1);
        assertThat(version(id)).isEqualTo(before + 1);

        assertError(punch(grant, "END"), 409, "shift_changed");

        var audit = jdbc.queryForMap("select * from attendance_audit_log where session_id=?", id);
        assertThat(audit.get("actor_email")).isEqualTo("owner@test.local");
        assertThat(audit.get("reason")).isEqualTo("Quên bấm");
        assertThat(audit.get("old_ended_at")).isNull();
        assertThat(((java.sql.Timestamp) audit.get("new_ended_at")).toInstant()).isEqualTo(Instant.parse("2026-12-07T01:45:00Z"));
        assertThat(((java.sql.Timestamp) audit.get("old_started_at")).toInstant()).isEqualTo(START);
        assertThat(((java.sql.Timestamp) audit.get("recorded_at")).toInstant()).isEqualTo(NOW.get());
        assertThat(jdbc.queryForObject("select original_ended_at from attendance_session where id=?", Object.class, id)).isNull();

        var moved = edit(id, "2026-12-07T07:55:00", "2026-12-07T08:50:00", "Sửa giờ", before + 1);
        assertThat(moved.statusCode()).as(moved.body()).isEqualTo(200);
        assertThat(AdminHttpClient.tree(moved).path("minutes").asLong()).isEqualTo(55);
        assertThat(jdbc.queryForObject("select count(*) from attendance_audit_log where session_id=?", Integer.class, id)).isEqualTo(2);
        assertError(edit(id, "2026-12-07T07:55:00", "2026-12-07T08:50:00", "Sửa giờ", before + 1), 409, "stale_shift");
    }

    @Test
    void rejectsInvalidEditsInOrder() throws Exception {
        unlock();
        long earlier = shift("2026-12-06T10:00:00", "2026-12-06T12:00:00");
        long id = shift("2026-12-06T14:00:00", "2026-12-06T16:00:00");
        long v = version(id);

        assertError(edit(id, "2026-12-06T17:00:00", "2026-12-06T16:00:00", "  ", v + 9), 400, "reason_required");
        assertError(edit(id, "2026-12-06T16:00:00", "2026-12-06T16:00:00", "x", v + 9), 400, "invalid_shift_time");
        assertError(edit(id, "2026-12-06T17:00:00", "2026-12-06T16:00:00", "x", v), 400, "invalid_shift_time");
        assertError(edit(id, "2026-12-07T07:00:00", "2026-12-07T08:00:01", "x", v), 400, "invalid_shift_time");
        assertError(edit(id, "2026-12-06T14:00:00", null, "x", v), 400, "cannot_reopen");
        assertError(edit(id, "2026-12-06T11:00:00", "2026-12-06T16:00:00", "x", v + 9), 409, "shift_overlap");
        assertError(edit(earlier, "2026-12-06T10:00:00", "2026-12-06T14:30:00", "x", version(earlier)), 409, "shift_overlap");
        assertError(edit(id, "2026-12-06T12:00:00", "2026-12-06T16:00:00", "x", v + 9), 409, "stale_shift");
        assertError(edit(id, "2026-12-06T12:00:00", "2026-12-06T16:00:00", "x".repeat(501), v), 400, "reason");
        assertThat(edit(id, "2026-12-06T12:00:00", "2026-12-06T16:00:00", "x".repeat(500), v).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select count(*) from attendance_audit_log", Integer.class)).isEqualTo(1);
        assertError(owner.send("PUT", BASE + "/shifts/999999", """
                {"startedAt":"2026-12-06T12:00:00+07:00","endedAt":"2026-12-06T13:00:00+07:00","reason":"x","version":0}
                """, true), 404, "not_found");
    }

    @Test
    void openShiftMustStayLatestAndCannotOverlapNewerOnes() throws Exception {
        unlock();
        long older = shift("2026-12-06T10:00:00", "2026-12-06T12:00:00");
        long open = shift("2026-12-07T07:00:00", null);
        assertError(edit(open, "2026-12-06T11:00:00", null, "x", version(open)), 409, "shift_overlap");
        assertError(edit(older, "2026-12-06T10:00:00", "2026-12-07T07:30:00", "x", version(older)), 409, "shift_overlap");
        assertError(edit(open, "2026-12-07T08:30:00", null, "x", version(open)), 400, "invalid_shift_time");
        var moved = edit(open, "2026-12-07T06:30:00", null, "Vào sớm", version(open));
        assertThat(moved.statusCode()).as(moved.body()).isEqualTo(200);
        assertThat(AdminHttpClient.tree(moved).path("status").asString()).isEqualTo("WORKING");
    }

    @Test
    void crossMidnightEditStaysOnStartDay() throws Exception {
        unlock();
        long id = shift("2026-12-05T20:00:00", "2026-12-05T23:00:00");
        var edited = edit(id, "2026-12-05T20:00:00", "2026-12-06T01:00:00", "Ra muộn", version(id));
        assertThat(edited.statusCode()).as(edited.body()).isEqualTo(200);
        var card = AdminHttpClient.tree(owner.send("GET", BASE + "/timesheet/week/2026-11-30/employees/" + employeeId, null, false));
        var saturday = card.path("days").get(5);
        assertThat(saturday.path("date").asString()).isEqualTo("2026-12-05");
        assertThat(saturday.path("shifts").get(0).path("minutes").asLong()).isEqualTo(300);
        assertThat(card.path("days").get(6).path("shifts")).isEmpty();
    }
}
