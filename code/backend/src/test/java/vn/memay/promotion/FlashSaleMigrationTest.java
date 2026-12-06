package vn.memay.promotion;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.profiles.active=test", "spring.datasource.url=${TEST_DB_URL}",
        "server.servlet.session.cookie.secure=false"
})
class FlashSaleMigrationTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> vn.memay.support.PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    @Autowired JdbcTemplate jdbc;
    private long adminId;

    @BeforeEach
    void setup() {
        assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo("me_may_test");
        vn.memay.support.PgTestData.clean(jdbc);
        adminId = jdbc.queryForObject("""
                INSERT INTO admin_user(email, password_hash, role) VALUES ('flash-migration@example.test', 'x', 'OWNER')
                RETURNING id""", Long.class);
    }

    @Test
    void oldSingletonTablesAreGone() {
        assertThat(jdbc.queryForObject("SELECT to_regclass('flash_sale') IS NULL", Boolean.class)).isTrue();
        assertThat(jdbc.queryForObject("SELECT to_regclass('flash_sale_item') IS NULL", Boolean.class)).isTrue();
    }

    @Test
    void overlappingCampaignsAreRejectedByTheDatabase() {
        insert("A", "2026-12-10T10:00:00Z", "2026-12-10T20:00:00Z");
        assertThatThrownBy(() -> insert("B", "2026-12-10T19:00:00Z", "2026-12-10T21:00:00Z"))
                .isInstanceOf(DataIntegrityViolationException.class);
        insert("C", "2026-12-10T20:00:00Z", "2026-12-10T22:00:00Z");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM flash_sale_campaign", Integer.class)).isEqualTo(2);
    }

    private void insert(String name, String start, String end) {
        jdbc.update("""
                INSERT INTO flash_sale_campaign(name, starts_at, ends_at, created_by)
                VALUES (?, ?::timestamptz, ?::timestamptz, ?)""", name, start, end, adminId);
    }
}
