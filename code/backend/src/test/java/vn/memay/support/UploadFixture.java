package vn.memay.support;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/** A row of the shared photo pipeline with its two WebP sizes, without files or a worker. */
public final class UploadFixture {
    private UploadFixture() {}

    public static UUID insert(JdbcTemplate jdbc, long owner, String state, String purpose, int width, int height) {
        UUID media = UUID.randomUUID();
        UUID generation = UUID.randomUUID();
        UUID job = UUID.randomUUID();
        String input = "banners/staging/" + UUID.randomUUID() + "/input";
        jdbc.update("insert into image_recipe(version,worker_digest,configuration) values('v1','test','{}') on conflict do nothing");
        jdbc.update("insert into image_asset(media_id) values(?)", media);
        jdbc.update("insert into image_generation(id,media_id,recipe_version) values(?,?,'v1')", generation, media);
        jdbc.update("insert into image_job(id,media_id,generation_id,kind,status,input_key,dedupe_key) values(?,?,?,'PROCESS',?,?,?)",
                job, media, generation, state, input, job.toString());
        jdbc.update("insert into hero_banner_upload(media_id,generation_id,job_id,owner_id,request_key,input_key,sha256,purpose) values(?,?,?,?,?,?,?,?)",
                media, generation, job, owner, UUID.randomUUID(), input, "0".repeat(64), purpose);
        variant(jdbc, generation, "1600", width, height);
        double scale = Math.min(1, 800d / Math.max(width, height));
        variant(jdbc, generation, "800", (int) Math.round(width * scale), (int) Math.round(height * scale));
        return media;
    }

    private static void variant(JdbcTemplate jdbc, UUID generation, String name, int width, int height) {
        jdbc.update("insert into image_variant(generation_id,name,storage_key,mime,width,height,bytes,sha256) values(?,?,?,'image/webp',?,?,1,?)",
                generation, name, generation + "/" + name + ".webp", width, height, "0".repeat(64));
    }
}
