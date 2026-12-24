package vn.memay.live;

import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.support.PgTestData;
import static org.assertj.core.api.Assertions.*;

class LiveMigrationTest {
    @Test void constraintsHoldAndDeletingAClipClearsTheState() {
        String schema = "live_" + UUID.randomUUID().toString().replace("-", "");
        var jdbc = PgTestData.jdbc(schema);
        try {
            Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")), System.getenv("DB_USER"), System.getenv("DB_PASSWORD"))
                    .schemas(schema).defaultSchema(schema).load().migrate();
            assertThat(jdbc.queryForMap("select id,starts_at,ends_at,clip_id from live_state"))
                    .containsEntry("id", 1).containsEntry("starts_at", null).containsEntry("ends_at", null).containsEntry("clip_id", null);
            for (var bad : new String[] {
                    "insert into live_state(id) values(2)",
                    "update live_state set starts_at=now()",
                    "update live_state set ends_at=now()",
                    "update live_state set starts_at=now(),ends_at=now()-interval '1 second'" })
                assertThatThrownBy(() -> jdbc.update(bad)).as(bad).isInstanceOf(DataIntegrityViolationException.class);

            UUID media = upload(jdbc);
            for (var purpose : new String[] { "BANNER", "COMBO", "LIVE" })
                jdbc.update("update hero_banner_upload set purpose=? where media_id=?", purpose, media);
            assertThatThrownBy(() -> jdbc.update("update hero_banner_upload set purpose='X' where media_id=?", media))
                    .isInstanceOf(DataIntegrityViolationException.class);
            for (var mime : new String[] { "image/jpeg", "image/webp", "video/mp4" })
                variant(jdbc, media, mime);
            assertThatThrownBy(() -> variant(jdbc, media, "video/webm")).isInstanceOf(DataIntegrityViolationException.class);

            assertThatThrownBy(() -> jdbc.update("insert into live_clip(media_id) values(?)", UUID.randomUUID()))
                    .isInstanceOf(DataIntegrityViolationException.class);
            jdbc.update("insert into live_clip(media_id) values(?)", media);
            jdbc.update("update live_state set starts_at=now(),ends_at=now()+interval '3 hours',clip_id=?", media);
            jdbc.update("delete from live_clip where media_id=?", media);
            var state = jdbc.queryForMap("select starts_at,clip_id from live_state");
            assertThat(state.get("starts_at")).isNotNull();
            assertThat(state).containsEntry("clip_id", null);
        } finally {
            PgTestData.jdbc().execute("drop schema if exists " + schema + " cascade");
        }
    }

    @Test void v59KeepsRunningStateAndDefaults() {
        String schema = "live_" + UUID.randomUUID().toString().replace("-", "");
        var jdbc = PgTestData.jdbc(schema);
        var flyway = Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")), System.getenv("DB_USER"), System.getenv("DB_PASSWORD"))
                .schemas(schema).defaultSchema(schema);
        try {
            flyway.target("58").load().migrate();
            UUID media = upload(jdbc);
            jdbc.update("insert into live_clip(media_id) values(?)", media);
            jdbc.update("update live_state set starts_at=now(),ends_at=now()+interval '3 hours',clip_id=?", media);
            var running = jdbc.queryForMap("select * from live_state");

            flyway.target("59").load().migrate();
            assertThat(jdbc.queryForMap("select * from live_state")).containsAllEntriesOf(running)
                    .containsEntry("tiktok_seen_at", null).containsEntry("tiktok_checked_at", null).containsEntry("tiktok_off_count", 0)
                    .containsEntry("extended", false).containsEntry("auto_stopped_at", null);
            assertThat(jdbc.queryForMap("select media_id,has_sound from live_clip")).containsEntry("media_id", media).containsEntry("has_sound", false);
            assertThatThrownBy(() -> jdbc.update("update live_state set tiktok_off_count=-1")).isInstanceOf(DataIntegrityViolationException.class);
        } finally {
            PgTestData.jdbc().execute("drop schema if exists " + schema + " cascade");
        }
    }

    private static UUID upload(JdbcTemplate jdbc) {
        UUID media = UUID.randomUUID();
        UUID generation = UUID.randomUUID();
        UUID job = UUID.randomUUID();
        String input = "banners/staging/" + UUID.randomUUID() + "/input";
        long owner = jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('live@example.test','fixture','OWNER') returning id", Long.class);
        jdbc.update("insert into image_recipe values('live-v1','fixture','{}')");
        jdbc.update("insert into image_asset(media_id) values(?)", media);
        jdbc.update("insert into image_generation(id,media_id,recipe_version) values(?,?,'live-v1')", generation, media);
        jdbc.update("insert into image_job(id,media_id,generation_id,kind,input_key,dedupe_key) values(?,?,?,'PROCESS',?,'live')", job, media, generation, input);
        jdbc.update("insert into hero_banner_upload(media_id,generation_id,job_id,owner_id,request_key,input_key,sha256) values(?,?,?,?,?,?,?)",
                media, generation, job, owner, UUID.randomUUID(), input, "0".repeat(64));
        return media;
    }

    private static void variant(JdbcTemplate jdbc, UUID media, String mime) {
        jdbc.update("insert into image_variant(generation_id,name,storage_key,mime,width,height,bytes,sha256)"
                + " select generation_id,'640',?,?,360,640,1,? from hero_banner_upload where media_id=?", mime, mime, "0".repeat(64), media);
    }
}
