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
class OwnerPinIntegrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    private static final String PIN = "/api/v1/admin/attendance/owner-pin";
    private static final Instant START = Instant.parse("2026-12-07T02:00:00Z");
    private static final AtomicReference<Instant> NOW = new AtomicReference<>(START);

    @org.springframework.boot.test.context.TestConfiguration
    static class FixedTime {
        @org.springframework.context.annotation.Bean @org.springframework.context.annotation.Primary
        java.time.Clock ownerPinTestClock() {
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
    void setup() {
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo("me_may_test");
        NOW.set(START);
        PgTestData.clean(jdbc);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "owner@test.local", PgTestData.TEST_PASSWORD_HASH, "OWNER", true);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "staff@test.local", PgTestData.TEST_PASSWORD_HASH, "STAFF", true);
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
        return send(client, method, PIN + path, body == null ? null : "application/json", body,
                method.equals("GET") ? null : csrf(client));
    }

    private HttpResponse<String> setPin(HttpClient client, String password, String pin) throws Exception {
        return api(client, "PUT", "", """
                {"password":"%s","pin":"%s"}
                """.formatted(password, pin));
    }

    private HttpResponse<String> unlock(HttpClient client, String pin) throws Exception {
        return api(client, "POST", "/unlock", """
                {"pin":"%s"}
                """.formatted(pin));
    }

    private HttpResponse<String> check(HttpClient client) throws Exception {
        return api(client, "GET", "/check", null);
    }

    private void minutes(long minutes, long seconds) {
        NOW.set(NOW.get().plusSeconds(minutes * 60 + seconds));
    }

    private static void assertError(HttpResponse<String> response, int status, String error) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(JsonPath.<String>read(response.body(), "$.error")).isEqualTo(error);
    }

    @Test
    void missingPinReportsNotSet() throws Exception {
        var owner = owner();
        var status = api(owner, "GET", "", null);
        assertThat(status.statusCode()).isEqualTo(200);
        assertThat(JsonPath.<Boolean>read(status.body(), "$.set")).isFalse();
        assertThat(JsonPath.<Boolean>read(status.body(), "$.unlocked")).isFalse();
        assertError(check(owner), 423, "owner_pin_missing");
        assertError(unlock(owner, "123456"), 423, "owner_pin_missing");

        var staff = client(new CookieManager(null, CookiePolicy.ACCEPT_ALL));
        login(staff, "staff@test.local");
        assertThat(api(staff, "GET", "", null).statusCode()).isEqualTo(403);
    }

    @Test
    void setRequiresAccountPassword() throws Exception {
        var owner = owner();
        assertThat(setPin(owner, "test-password-123", "12345").statusCode()).isEqualTo(400);
        for (int i = 0; i < 4; i++) assertError(setPin(owner, "wrong-password", "123456"), 422, "incorrect_password");
        assertError(setPin(owner, "wrong-password", "123456"), 429, "password_locked");
        assertError(setPin(owner, "test-password-123", "123456"), 429, "password_locked");
        assertThat(JsonPath.<Boolean>read(api(owner, "GET", "", null).body(), "$.set")).isFalse();

        minutes(5, 0);
        var saved = setPin(owner, "test-password-123", "123456");
        assertThat(saved.statusCode()).isEqualTo(204);
        assertThat(JsonPath.<Boolean>read(api(owner, "GET", "", null).body(), "$.set")).isTrue();
        var row = jdbc.queryForMap("select pin_hash, failures, password_failures, password_blocked_until, revision from owner_pin_credential");
        assertThat(new BCryptPasswordEncoder().matches("123456", (String) row.get("pin_hash"))).isTrue();
        assertThat(row.get("failures")).isEqualTo(0);
        assertThat(row.get("password_failures")).isEqualTo(0);
        assertThat(row.get("password_blocked_until")).isNull();
        assertThat(row.get("revision")).isEqualTo(1L);
        var audit = jdbc.queryForMap("select target_type, action, before_data::text as b, after_data::text as a from audit_event");
        assertThat(audit.get("target_type")).isEqualTo("OWNER_PIN");
        assertThat(audit.get("action")).isEqualTo("SET");
        assertThat(audit.get("b") + "" + audit.get("a")).doesNotContain("123456", "$2");
    }

    @Test
    void passwordLongerThanBcryptLimitIsRejectedAsInvalid() throws Exception {
        var owner = owner();
        var tooLong = setPin(owner, "ă".repeat(37), "123456");
        assertError(tooLong, 400, "validation_error");
        assertThat(JsonPath.<java.util.List<?>>read(tooLong.body(), "$.fieldErrors.password")).isNotEmpty();
        assertThat(jdbc.queryForObject("select count(*) from owner_pin_credential where password_failures > 0", Integer.class)).isZero();
        assertError(setPin(owner, "a".repeat(72), "123456"), 422, "incorrect_password");
    }

    @Test
    void aNewLoginInTheSameBrowserIsLockedAgain() throws Exception {
        var owner = owner();
        assertThat(setPin(owner, "test-password-123", "123456").statusCode()).isEqualTo(204);
        assertThat(unlock(owner, "123456").statusCode()).isEqualTo(204);
        login(owner, "owner@test.local");
        assertThat(JsonPath.<Boolean>read(api(owner, "GET", "", null).body(), "$.unlocked")).isFalse();
    }

    @Test
    void unlockExpiresAfterFiveIdleMinutesAndSlides() throws Exception {
        var owner = owner();
        assertThat(setPin(owner, "test-password-123", "123456").statusCode()).isEqualTo(204);
        assertError(check(owner), 423, "owner_locked");
        assertThat(unlock(owner, "123456").statusCode()).isEqualTo(204);
        assertThat(JsonPath.<Boolean>read(api(owner, "GET", "", null).body(), "$.unlocked")).isTrue();
        minutes(4, 0);
        assertThat(check(owner).statusCode()).isEqualTo(204);
        minutes(4, 0);
        assertThat(check(owner).statusCode()).isEqualTo(204);
        minutes(5, 1);
        assertError(check(owner), 423, "owner_locked");
        assertThat(JsonPath.<Boolean>read(api(owner, "GET", "", null).body(), "$.unlocked")).isFalse();
    }

    @Test
    void lockFromOtherClientSharingCookieRelocks() throws Exception {
        var cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        var a = client(cookies);
        login(a, "owner@test.local");
        var b = client(cookies);
        assertThat(setPin(a, "test-password-123", "123456").statusCode()).isEqualTo(204);
        assertThat(unlock(a, "123456").statusCode()).isEqualTo(204);
        assertThat(check(b).statusCode()).isEqualTo(204);
        assertThat(api(a, "POST", "/lock", null).statusCode()).isEqualTo(204);
        assertError(check(b), 423, "owner_locked");
    }

    @Test
    void changingPinInvalidatesUnlock() throws Exception {
        var first = owner();
        var second = owner();
        assertThat(setPin(first, "test-password-123", "123456").statusCode()).isEqualTo(204);
        assertThat(unlock(first, "123456").statusCode()).isEqualTo(204);
        assertThat(unlock(second, "123456").statusCode()).isEqualTo(204);

        assertThat(setPin(second, "test-password-123", "654321").statusCode()).isEqualTo(204);
        assertError(check(first), 423, "owner_locked");
        assertError(check(second), 423, "owner_locked");
        assertError(unlock(first, "123456"), 422, "incorrect_pin");
        assertThat(unlock(first, "654321").statusCode()).isEqualTo(204);
        assertThat(check(first).statusCode()).isEqualTo(204);
    }

    @Test
    void wrongPinFiveTimesLocks() throws Exception {
        var owner = owner();
        assertThat(setPin(owner, "test-password-123", "123456").statusCode()).isEqualTo(204);
        for (int i = 0; i < 4; i++) assertError(unlock(owner, "999999"), 422, "incorrect_pin");
        assertError(unlock(owner, "999999"), 429, "pin_locked");
        assertError(unlock(owner, "123456"), 429, "pin_locked");
        assertThat(jdbc.queryForObject("select password_failures from owner_pin_credential", Integer.class)).isZero();
        minutes(5, 0);
        assertThat(unlock(owner, "123456").statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForObject("select failures from owner_pin_credential", Integer.class)).isZero();

        for (int i = 0; i < 5; i++) unlock(owner, "999999");
        assertError(unlock(owner, "123456"), 429, "pin_locked");
        assertThat(setPin(owner, "test-password-123", "123456").statusCode()).isEqualTo(204);
        assertThat(unlock(owner, "123456").statusCode()).isEqualTo(204);
    }

    @Test
    void beaconLockAcceptsFormCsrf() throws Exception {
        var owner = owner();
        assertThat(setPin(owner, "test-password-123", "123456").statusCode()).isEqualTo(204);
        assertThat(unlock(owner, "123456").statusCode()).isEqualTo(204);
        String form = "application/x-www-form-urlencoded;charset=UTF-8";
        assertThat(send(owner, "POST", PIN + "/lock", form, "", null).statusCode()).isEqualTo(403);
        assertThat(check(owner).statusCode()).isEqualTo(204);

        String body = "_csrf=" + URLEncoder.encode(csrf(owner), StandardCharsets.UTF_8);
        assertThat(send(owner, "POST", PIN + "/lock", form, body, null).statusCode()).isEqualTo(204);
        assertError(check(owner), 423, "owner_locked");
    }
}
