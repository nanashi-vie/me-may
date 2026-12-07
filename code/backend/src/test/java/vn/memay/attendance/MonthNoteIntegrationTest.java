package vn.memay.attendance;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.PgTestData;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.profiles.active=test", "spring.datasource.url=${TEST_DB_URL}",
        "server.servlet.session.cookie.secure=false"
})
// Closes its context afterwards: the full suite is close to the local Postgres connection limit.
@org.springframework.test.annotation.DirtiesContext
class MonthNoteIntegrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    private static final String URL = "/api/v1/admin/attendance/month-notes/2026-12";
    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void setup() {
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo("me_may_test");
        PgTestData.clean(jdbc);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "owner@test.local", PgTestData.TEST_PASSWORD_HASH, "OWNER", true);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)", "staff@test.local", PgTestData.TEST_PASSWORD_HASH, "STAFF", true);
    }

    private static String body(String text, long version) {
        return AdminHttpClient.json(java.util.Map.of("text", text, "version", version));
    }

    @Test
    void ownerReadsSavesConflictsAndClears() throws Exception {
        var http = new AdminHttpClient(port);
        http.login("owner@test.local");
        var empty = AdminHttpClient.tree(http.send("GET", URL, null, false));
        assertThat(empty.path("month").asString()).isEqualTo("2026-12");
        assertThat(empty.path("text").asString()).isEmpty();
        assertThat(empty.path("version").asLong()).isZero();

        var saved = http.send("PUT", URL, body("Ghi chú", 0), true);
        assertThat(saved.statusCode()).isEqualTo(200);
        assertThat(AdminHttpClient.tree(saved).path("version").asLong()).isEqualTo(1);
        assertThat(jdbc.queryForObject("select updated_by from attendance_month_note", String.class)).isEqualTo("owner@test.local");

        var stale = http.send("PUT", URL, body("Khác", 0), true);
        assertThat(stale.statusCode()).isEqualTo(409);
        assertThat(stale.body()).contains("stale_note");

        assertThat(AdminHttpClient.tree(http.send("PUT", URL, body("Sửa", 1), true)).path("version").asLong()).isEqualTo(2);
        assertThat(http.send("PUT", URL, body("x".repeat(2001), 2), true).statusCode()).isEqualTo(400);

        var cleared = AdminHttpClient.tree(http.send("PUT", URL, body("  ", 2), true));
        assertThat(cleared.path("version").asLong()).isZero();
        assertThat(AdminHttpClient.tree(http.send("GET", URL, null, false)).path("version").asLong()).isZero();
    }

    @Test
    void migratedLongNoteStaysEditableButCannotGrow() throws Exception {
        jdbc.update("insert into attendance_month_note(month, note_text) values ('2026-12-01', ?)", "y".repeat(2500));
        var http = new AdminHttpClient(port);
        http.login("owner@test.local");
        assertThat(http.send("PUT", URL, body("y".repeat(2600), 1), true).statusCode()).isEqualTo(400);
        var ok = http.send("PUT", URL, body("y".repeat(2400), 1), true);
        assertThat(ok.statusCode()).isEqualTo(200);
        assertThat(AdminHttpClient.tree(ok).path("version").asLong()).isEqualTo(2);
        assertThat(http.send("PUT", URL, body("y".repeat(2500), 2), true).statusCode()).isEqualTo(400);
    }

    @Test
    void emptyMonthRejectsOverlongTextWith400() throws Exception {
        var http = new AdminHttpClient(port);
        http.login("owner@test.local");
        var response = http.send("PUT", URL, body("x".repeat(2001), 0), true);
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(response.body()).contains("text");
    }

    @Test
    void lengthsAreCountedInCodePoints() throws Exception {
        String legacy = "\uD83D\uDE00".repeat(100) + "z".repeat(2000);
        jdbc.update("insert into attendance_month_note(month, note_text) values ('2026-12-01', ?)", legacy);
        var http = new AdminHttpClient(port);
        http.login("owner@test.local");
        assertThat(http.send("PUT", URL, body(legacy, 1), true).statusCode()).isEqualTo(200);
        jdbc.update("delete from attendance_month_note");
        assertThat(http.send("PUT", URL, body("\uD83D\uDE00".repeat(2001), 0), true).statusCode()).isEqualTo(400);
        assertThat(http.send("PUT", URL, body("\uD83D\uDE00".repeat(2000), 0), true).statusCode()).isEqualTo(200);
    }

    @Test
    void staffIsForbidden() throws Exception {
        var http = new AdminHttpClient(port);
        http.login("staff@test.local");
        assertThat(http.send("GET", URL, null, false).statusCode()).isEqualTo(403);
        assertThat(http.send("PUT", URL, body("x", 0), true).statusCode()).isEqualTo(403);
    }
}
