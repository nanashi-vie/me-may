package vn.memay.attendance;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import vn.memay.support.PgTestData;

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
// Closes its context afterwards: the full suite is close to the local Postgres connection limit.
@org.springframework.test.annotation.DirtiesContext
class EmployeeProtectionIntegrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    private static final String BASE = "/api/v1/admin/attendance";
    private static final Instant START = Instant.parse("2026-12-07T02:00:00Z");
    private static final AtomicReference<Instant> NOW = new AtomicReference<>(START);

    @org.springframework.boot.test.context.TestConfiguration
    static class FixedTime {
        @org.springframework.context.annotation.Bean @org.springframework.context.annotation.Primary
        java.time.Clock employeeProtectionTestClock() {
            return new java.time.Clock() {
                @Override public java.time.ZoneId getZone() { return java.time.ZoneOffset.UTC; }
                @Override public java.time.Clock withZone(java.time.ZoneId zone) { return java.time.Clock.fixed(instant(), zone); }
                @Override public Instant instant() { return NOW.get(); }
            };
        }
    }

    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void setup() throws Exception {
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo("me_may_test");
        NOW.set(START);
        for (String table : new String[]{"attendance_report_note", "attendance_period_note", "attendance_audit_log",
                "attendance_session", "employee_weekly_schedule", "attendance_week", "employee_pin_credential", "employee_profile"}) {
            if (Boolean.TRUE.equals(jdbc.queryForObject("select to_regclass(?) is not null", Boolean.class, table))) {
                jdbc.execute("delete from " + table);
            }
        }
        PgTestData.clean(jdbc);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "owner@test.local", PgTestData.TEST_PASSWORD_HASH, "OWNER", true);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "staff@test.local", PgTestData.TEST_PASSWORD_HASH, "STAFF", true);
        ownerWithPinAndEmployee();
    }

    private HttpClient client(CookieManager cookies) {
        return HttpClient.newBuilder().cookieHandler(cookies).build();
    }

    private HttpClient owner() throws Exception {
        var client = client(new CookieManager(null, CookiePolicy.ACCEPT_ALL));
        login(client, "owner@test.local");
        return client;
    }

    private void login(HttpClient client, String email) throws Exception {
        var response = send(client, "POST", "/api/v1/auth/login", "application/x-www-form-urlencoded",
                "username=" + URLEncoder.encode(email, StandardCharsets.UTF_8) + "&password=test-password-123", csrf(client));
        assertThat(response.statusCode()).isEqualTo(200);
    }

    private String csrf(HttpClient client) throws Exception {
        return JsonPath.read(send(client, "GET", "/api/v1/auth/csrf", null, null, null).body(), "$.token");
    }

    private HttpResponse<String> send(HttpClient client, String method, String path, String type, String body, String token)
            throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (token != null) builder.header("X-CSRF-TOKEN", token);
        if (type != null) builder.header("Content-Type", type);
        builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> api(HttpClient client, String method, String path, String body) throws Exception {
        return send(client, method, BASE + path, body == null ? null : "application/json", body,
                method.equals("GET") ? null : csrf(client));
    }

    private HttpClient owner;
    private long employeeId;

    private void ownerWithPinAndEmployee() throws Exception {
        owner = owner();
        assertThat(api(owner, "PUT", "/owner-pin", """
                {"password":"test-password-123","pin":"999999"}
                """).statusCode()).isEqualTo(204);
        employeeId = createEmployee("Nguyễn An", "012345");
    }

    private long createEmployee(String name, String pin) throws Exception {
        var response = api(owner, "POST", "/employees", """
                {"fullName":"%s","pin":"%s"}
                """.formatted(name, pin));
        assertThat(response.statusCode()).isEqualTo(201);
        return ((Number) JsonPath.read(response.body(), "$.id")).longValue();
    }

    private HttpResponse<String> edit(String ownerPin, String name) throws Exception {
        String pin = ownerPin == null ? "" : ",\"ownerPin\":\"" + ownerPin + "\"";
        long version = jdbc.queryForObject("select version from employee_profile where id=?", Long.class, employeeId);
        return api(owner, "PUT", "/employees/" + employeeId, """
                {"fullName":"%s","active":true,"version":%d%s}
                """.formatted(name, version, pin));
    }

    private HttpResponse<String> delete(String body) throws Exception {
        return api(owner, "DELETE", "/employees/" + employeeId, body);
    }

    private HttpResponse<String> reset(String body) throws Exception {
        return api(owner, "PUT", "/employees/" + employeeId + "/pin", body);
    }

    private HttpResponse<String> unlock(String pin) throws Exception {
        return api(owner, "POST", "/owner-pin/unlock", """
                {"pin":"%s"}
                """.formatted(pin));
    }

    private String name() {
        return jdbc.queryForObject("select full_name from employee_profile where id=?", String.class, employeeId);
    }

    private boolean employeePinIs(String pin) {
        return new BCryptPasswordEncoder().matches(pin,
                jdbc.queryForObject("select pin_hash from employee_pin_credential where employee_id=?", String.class, employeeId));
    }

    private int employeeFailures() {
        return jdbc.queryForObject("select failures from employee_pin_credential where employee_id=?", Integer.class, employeeId);
    }

    private static void assertError(HttpResponse<String> response, int status, String error) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(JsonPath.<String>read(response.body(), "$.error")).isEqualTo(error);
    }

    @Test
    void editNeedsCorrectOwnerPin() throws Exception {
        assertError(edit(null, "Trần Bình"), 400, "validation_error");
        assertThat(api(owner, "PUT", "/employees/" + employeeId, """
                {"fullName":"Trần Bình","active":true,"version":0,"ownerPin":"12345"}
                """).statusCode()).isEqualTo(400);
        assertError(edit("111111", "Trần Bình"), 422, "incorrect_pin");
        assertThat(name()).isEqualTo("Nguyễn An");

        var saved = edit("999999", "Trần Bình");
        assertThat(saved.statusCode()).isEqualTo(200);
        assertThat(JsonPath.<String>read(saved.body(), "$.fullName")).isEqualTo("Trần Bình");
        assertThat(saved.body()).doesNotContain("999999");
        assertThat(jdbc.queryForObject("select failures from owner_pin_credential", Integer.class)).isZero();
    }

    @Test
    void deleteNeedsCorrectOwnerPin() throws Exception {
        assertThat(delete(null).statusCode()).isEqualTo(400);
        assertError(delete("{}"), 400, "validation_error");
        assertError(delete("""
                {"ownerPin":"111111"}
                """), 422, "incorrect_pin");
        assertThat(jdbc.queryForObject("select deleted_at is null from employee_profile where id=?", Boolean.class, employeeId)).isTrue();
        assertThat(delete("""
                {"ownerPin":"999999"}
                """).statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForObject("select deleted_at is null from employee_profile where id=?", Boolean.class, employeeId)).isFalse();
    }

    @Test
    void wrongOwnerPinsInProfileActionsCommitAndShareTheUnlockCounter() throws Exception {
        for (int i = 0; i < 4; i++) assertError(edit("111111", "Trần Bình"), 422, "incorrect_pin");
        assertThat(jdbc.queryForObject("select failures from owner_pin_credential", Integer.class)).isEqualTo(4);
        assertError(edit("111111", "Trần Bình"), 429, "pin_locked");
        assertError(edit("999999", "Trần Bình"), 429, "pin_locked");
        assertError(delete("""
                {"ownerPin":"999999"}
                """), 429, "pin_locked");
        assertError(unlock("999999"), 429, "pin_locked");
        assertThat(name()).isEqualTo("Nguyễn An");

        NOW.set(NOW.get().plusSeconds(300));
        for (int i = 0; i < 4; i++) assertError(unlock("111111"), 422, "incorrect_pin");
        assertError(reset("""
                {"pin":"654321","ownerPin":"111111"}
                """), 429, "pin_locked");
        assertError(edit("999999", "Trần Bình"), 429, "pin_locked");
        assertThat(employeePinIs("012345")).isTrue();
    }

    @Test
    void resetNeedsExactlyOneProof() throws Exception {
        assertError(reset("""
                {"pin":"654321"}
                """), 400, "pin_proof_required");
        assertError(reset("""
                {"pin":"654321","oldPin":"012345","ownerPin":"999999"}
                """), 400, "pin_proof_required");
        assertError(reset("""
                {"pin":"654321","oldPin":"0123"}
                """), 400, "validation_error");
        assertThat(employeePinIs("012345")).isTrue();
    }

    @Test
    void resetWithOldPinUsesTheEmployeeCounter() throws Exception {
        assertError(reset("""
                {"pin":"654321","oldPin":"111111"}
                """), 422, "incorrect_pin");
        assertThat(employeeFailures()).isEqualTo(1);
        assertThat(reset("""
                {"pin":"654321","oldPin":"012345"}
                """).statusCode()).isEqualTo(204);
        assertThat(employeePinIs("654321")).isTrue();
        assertThat(employeeFailures()).isZero();

        for (int i = 0; i < 4; i++) {
            assertError(reset("""
                    {"pin":"222222","oldPin":"111111"}
                    """), 422, "incorrect_pin");
        }
        assertError(reset("""
                {"pin":"222222","oldPin":"111111"}
                """), 429, "pin_locked");
        assertError(reset("""
                {"pin":"222222","oldPin":"654321"}
                """), 429, "pin_locked");
        assertError(api(owner, "POST", "/punch/verify", """
                {"employeeId":%d,"pin":"654321"}
                """.formatted(employeeId)), 429, "pin_locked");
        assertThat(jdbc.queryForObject("select failures from owner_pin_credential", Integer.class)).isZero();
        assertThat(employeePinIs("654321")).isTrue();
    }

    @Test
    void resetWithOwnerPinReplacesForgottenPinAndClearsTheBlock() throws Exception {
        for (int i = 0; i < 5; i++) {
            api(owner, "POST", "/punch/verify", """
                    {"employeeId":%d,"pin":"111111"}
                    """.formatted(employeeId));
        }
        assertError(reset("""
                {"pin":"654321","ownerPin":"111111"}
                """), 422, "incorrect_pin");
        assertThat(employeePinIs("012345")).isTrue();
        assertThat(reset("""
                {"pin":"654321","ownerPin":"999999"}
                """).statusCode()).isEqualTo(204);
        assertThat(employeePinIs("654321")).isTrue();
        assertThat(employeeFailures()).isZero();
        assertThat(api(owner, "POST", "/punch/verify", """
                {"employeeId":%d,"pin":"654321"}
                """.formatted(employeeId)).statusCode()).isEqualTo(200);
    }

    @Test
    void listShowsWhenAnOpenShiftStarted() throws Exception {
        long idle = createEmployee("Lê Chi", "024680");
        var verified = api(owner, "POST", "/punch/verify", """
                {"employeeId":%d,"pin":"012345"}
                """.formatted(employeeId));
        assertThat(verified.statusCode()).isEqualTo(200);
        assertThat(api(owner, "POST", "/punch", """
                {"token":"%s","action":"START","acknowledgedOutsideSchedule":true}
                """.formatted(JsonPath.<String>read(verified.body(), "$.token"))).statusCode()).isEqualTo(200);

        var list = api(owner, "GET", "/employees", null).body();
        String working = JsonPath.<java.util.List<String>>read(list,
                "$[?(@.id==" + employeeId + ")].openShiftStartedAt").getFirst();
        assertThat(java.time.OffsetDateTime.parse(working).toInstant()).isEqualTo(START);
        assertThat(JsonPath.<java.util.List<Object>>read(list, "$[?(@.id==" + idle + ")].openShiftStartedAt"))
                .containsExactly((Object) null);
    }
}
