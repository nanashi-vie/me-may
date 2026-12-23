package vn.memay.quicknote;

import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import vn.memay.support.PgTestData;
import static org.assertj.core.api.Assertions.*;

class QuickNoteMigrationTest {
    private static final String INSERT = "insert into quick_note(note_text,customer_id,mention_label,expires_at,content_updated_at,created_at,updated_at,version)"
            + " values(?,?,?,now()+interval '1 day',now(),now(),now(),?) returning id";

    @Test void constraintsHoldAndNotesOutliveTheirCustomer() {
        String schema = "quick_note_" + UUID.randomUUID().toString().replace("-", "");
        var jdbc = PgTestData.jdbc(schema);
        try {
            Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")), System.getenv("DB_USER"), System.getenv("DB_PASSWORD"))
                    .schemas(schema).defaultSchema(schema).load().migrate();
            for (var bad : new Object[][] { { "   ", 0L }, { "x".repeat(201), 0L }, { "ok", -1L } })
                assertThatThrownBy(() -> jdbc.queryForObject(INSERT, Long.class, bad[0], null, null, bad[1]))
                        .isInstanceOf(DataIntegrityViolationException.class);
            long customer = jdbc.queryForObject("insert into customer(full_name) values('Leo') returning id", Long.class);
            long note = jdbc.queryForObject(INSERT, Long.class, "@Leo hẹn", customer, "Leo", 0L);
            jdbc.update("delete from customer where id=?", customer);
            assertThat(jdbc.queryForMap("select note_text,customer_id,mention_label from quick_note where id=?", note))
                    .containsEntry("note_text", "@Leo hẹn").containsEntry("customer_id", null).containsEntry("mention_label", "Leo");
        } finally {
            PgTestData.jdbc().execute("drop schema if exists " + schema + " cascade");
        }
    }
}
