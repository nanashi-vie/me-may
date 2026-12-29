package vn.memay.catalogue;

import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import vn.memay.support.PgTestData;
import vn.memay.support.UploadFixture;
import static org.assertj.core.api.Assertions.*;

class HomeFeedbackMigrationTest {
    @Test void v61AddsFeedbackAndKeepsExistingUploads() {
        String schema = "feedback_" + UUID.randomUUID().toString().replace("-", "");
        var jdbc = PgTestData.jdbc(schema);
        var flyway = Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")), System.getenv("DB_USER"), System.getenv("DB_PASSWORD"))
                .schemas(schema).defaultSchema(schema);
        try {
            flyway.target("60").load().migrate();
            long owner = jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('feedback@example.test','fixture','OWNER') returning id", Long.class);
            UUID banner = UploadFixture.insert(jdbc, owner, "READY", "BANNER", 3200, 1173);
            var before = jdbc.queryForMap("select * from hero_banner_upload where media_id=?", banner);

            flyway.target("61").load().migrate();
            assertThat(jdbc.queryForMap("select * from hero_banner_upload where media_id=?", banner)).isEqualTo(before);
            assertThat(jdbc.queryForMap("select * from home_feedback_config")).containsEntry("id", 1).containsEntry("version", 0L);

            UUID photo = UploadFixture.insert(jdbc, owner, "READY", "FEEDBACK", 1200, 1600);
            for (var purpose : new String[] { "BANNER", "COMBO", "LIVE", "FEEDBACK" })
                jdbc.update("update hero_banner_upload set purpose=? where media_id=?", purpose, photo);
            assertThatThrownBy(() -> jdbc.update("update hero_banner_upload set purpose='X' where media_id=?", photo))
                    .isInstanceOf(DataIntegrityViolationException.class);

            String insert = "insert into home_feedback_item(position,media_id,alt,visible) values(?,?,?,true)";
            assertThatThrownBy(() -> jdbc.update(insert, 20, photo, "A")).isInstanceOf(DataIntegrityViolationException.class);
            assertThatThrownBy(() -> jdbc.update(insert, 0, photo, "  ")).isInstanceOf(DataIntegrityViolationException.class);
            jdbc.update(insert, 19, photo, "A");
            assertThatThrownBy(() -> jdbc.update(insert, 0, photo, "A")).isInstanceOf(DataIntegrityViolationException.class);
            assertThatThrownBy(() -> jdbc.update("insert into home_feedback_config(id) values(2)")).isInstanceOf(DataIntegrityViolationException.class);
        } finally {
            PgTestData.jdbc().execute("drop schema if exists " + schema + " cascade");
        }
    }
}
