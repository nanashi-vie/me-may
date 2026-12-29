package vn.memay.media;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import vn.memay.auth.AdminUser;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import static org.assertj.core.api.Assertions.assertThat;
import static vn.memay.support.AdminHttpClient.*;

@TestPropertySource(properties = { "memay.media.local.enabled=true", "memay.media.local.nginx-origin=http://localhost:59999" })
class HomeFeedbackMediaTest extends CatalogueTestSupport {
    private static final String ADMIN = "/api/v1/admin/home-feedback";
    @TempDir static Path root;

    @DynamicPropertySource static void props(DynamicPropertyRegistry registry) {
        registry.add("memay.media.local.root", () -> {
            try {
                return root.toRealPath().toString();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        });
    }

    @Value("${local.server.port}") int port;
    @Autowired ImageJobService worker;
    @Autowired HeroBannerMedia media;

    @BeforeEach void recipe() {
        jdbc.update("insert into image_recipe values('hero-v1','fixture','{}') on conflict do nothing");
    }

    private AdminHttpClient api(String email) throws Exception {
        var client = new AdminHttpClient(port);
        client.login(email);
        return client;
    }

    private HttpResponse<String> upload(AdminHttpClient client, String path, UUID key) throws Exception {
        return client.multipart(path + "/uploads", "feedback.jpg", ImageValidatorTest.image("jpeg"), Map.of("requestKey", key.toString()), true);
    }

    /** Uploads a photo and lets the real worker finish it. */
    private UUID ready(AdminHttpClient client) throws Exception {
        var response = upload(client, ADMIN, UUID.randomUUID());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(202);
        finish();
        return UUID.fromString(tree(response).path("id").asString());
    }

    private static Map<String, Object> item(UUID id, boolean visible) {
        return Map.of("id", id, "alt", "Feedback", "visible", visible);
    }

    private void save(AdminHttpClient client, int version, List<?> items) throws Exception {
        var response = client.send("PUT", ADMIN, json(Map.of("version", version, "items", items)), true);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
    }

    @Test void isPrivateUntilSavedAndOnlyWhileVisible() throws Exception {
        var admin = api(owner.getEmail());
        var uploaded = upload(admin, ADMIN, UUID.randomUUID());
        assertThat(uploaded.statusCode()).as(uploaded.body()).isEqualTo(202);
        UUID id = UUID.fromString(tree(uploaded).path("id").asString());
        String preview = ADMIN + "/uploads/" + id + "/content";
        assertThat(tree(uploaded).path("previewUrl").asString()).isEqualTo(preview);
        finish();
        assertThat(tree(admin.send("GET", ADMIN + "/uploads/" + id, null, false)).path("status").asString()).isEqualTo("READY");
        var shown = admin.download(preview);
        assertThat(shown.statusCode()).isEqualTo(200);
        assertThat(shown.headers().firstValue("Cache-Control")).hasValue("no-store");

        var visitor = new AdminHttpClient(port);
        String photo = "/api/v1/home-feedback/" + id + "/content?size=800&format=jpg";
        assertThat(visitor.download(photo).statusCode()).isEqualTo(404);
        save(admin, 0, List.of(item(id, true)));
        var ok = visitor.download(photo);
        assertThat(ok.statusCode()).isEqualTo(200);
        assertThat(ok.body()).isNotEmpty();
        assertThat(ok.headers().firstValue("Content-Type")).hasValue("image/jpeg");
        assertThat(ok.headers().firstValue("Cache-Control")).hasValue("public, max-age=86400, immutable");
        var again = visitor.download(photo, "If-None-Match", ok.headers().firstValue("ETag").orElseThrow());
        assertThat(again.statusCode()).isEqualTo(304);
        assertThat(again.headers().firstValue("Cache-Control")).hasValue("public, max-age=86400, immutable");
        assertThat(visitor.download(photo.replace("size=800", "size=1600").replace("jpg", "webp")).statusCode()).isEqualTo(200);
        // 3200 exists on disk, but no page asks for it.
        assertThat(visitor.download(photo.replace("size=800", "size=3200")).statusCode()).isEqualTo(400);
        assertThat(visitor.download(photo.replace("jpg", "gif")).statusCode()).isEqualTo(400);
        assertThat(visitor.download("/api/v1/hero-banners/" + id + "/content?size=800&format=jpg").statusCode()).isEqualTo(404);

        save(admin, 1, List.of(item(id, false)));
        var hidden = visitor.download(photo);
        assertThat(hidden.statusCode()).isEqualTo(404);
        assertThat(hidden.headers().firstValue("Cache-Control")).hasValue("no-store");
        save(admin, 2, List.of(item(id, true)));
        assertThat(visitor.download(photo).statusCode()).isEqualTo(200);
        save(admin, 3, List.of());
        assertThat(visitor.download(photo).statusCode()).isEqualTo(404);
    }

    @Test void cleanupKeepsListedPhotosAndDeletesRemovedFiles() throws Exception {
        var admin = api(owner.getEmail());
        UUID a = ready(admin), b = ready(admin);
        save(admin, 0, List.of(item(a, true), item(b, false)));
        jdbc.update("update hero_banner_upload set expires_at=now()-interval '1 minute'");
        media.cleanup();
        assertThat(jdbc.queryForList("select media_id from hero_banner_upload", UUID.class)).containsExactlyInAnyOrder(a, b);

        Path original = root.resolve(jdbc.queryForObject("select input_key from hero_banner_upload where media_id=?", String.class, a));
        assertThat(original).exists();
        jdbc.update("update hero_banner_upload set expires_at='infinity'");
        save(admin, 1, List.of(item(b, false)));
        media.cleanup();
        assertThat(jdbc.queryForList("select media_id from hero_banner_upload", UUID.class)).containsExactly(b);
        assertThat(original).doesNotExist();
        try (var files = Files.walk(root)) {
            assertThat(files.map(Path::toString).filter(path -> path.contains(a.toString()) && path.endsWith(".webp"))).isEmpty();
        }
    }

    @Test void anotherOwnerSeesThePreviewOnceSaved() throws Exception {
        var admin = api(owner.getEmail());
        UUID id = ready(admin);
        var other = users.save(new AdminUser("other@feedback.test", owner.getPasswordHash(), AdminUser.Role.OWNER));
        var second = api(other.getEmail());
        assertThat(second.download(ADMIN + "/uploads/" + id + "/content").statusCode()).isEqualTo(403);
        save(admin, 0, List.of(item(id, false)));
        assertThat(second.download(ADMIN + "/uploads/" + id + "/content").statusCode()).isEqualTo(200);
    }

    @Test void staffCannotUploadOrLook() throws Exception {
        UUID id = ready(api(owner.getEmail()));
        var worker = api(staff.getEmail());
        assertThat(upload(worker, ADMIN, UUID.randomUUID()).statusCode()).isEqualTo(403);
        assertThat(worker.send("GET", ADMIN + "/uploads/" + id, null, false).statusCode()).isEqualTo(403);
        assertThat(worker.download(ADMIN + "/uploads/" + id + "/content").statusCode()).isEqualTo(403);
        assertThat(new AdminHttpClient(port).download(ADMIN + "/uploads/" + id + "/content").statusCode()).isEqualTo(401);
    }

    @Test void feedbackAndBannersDoNotMix() throws Exception {
        var admin = api(owner.getEmail());
        UUID id = ready(admin);
        var banner = admin.send("PUT", "/api/v1/admin/hero-banners",
                json(Map.of("version", 0, "banners", List.of(Map.of("id", id, "alt", "X")))), true);
        assertThat(banner.statusCode()).isEqualTo(409);
        assertThat(banner.body()).contains("banner_not_available");

        UUID key = UUID.randomUUID();
        assertThat(upload(admin, ADMIN, key).statusCode()).isEqualTo(202);
        var reused = upload(admin, "/api/v1/admin/hero-banners", key);
        assertThat(reused.statusCode()).isEqualTo(409);
        assertThat(reused.body()).contains("request_key_reused");
    }

    /** Twenty photos, found unmasked, picked again: that must not close the page for a day. */
    @Test void aFullListCanBeUploadedThreeTimes() throws Exception {
        var admin = api(owner.getEmail());
        for (int i = 1; i <= 60; i++) {
            var response = upload(admin, ADMIN, UUID.randomUUID());
            assertThat(response.statusCode()).as("photo %d: %s", i, response.body()).isEqualTo(202);
        }
        var refused = upload(admin, ADMIN, UUID.randomUUID());
        assertThat(refused.statusCode()).isEqualTo(429);
        assertThat(refused.body()).contains("banner_draft_limit");
    }

    private void finish() throws Exception {
        var lease = worker.claim().orElseThrow();
        String script = "import {runJob} from './src/index.mjs'; const j=JSON.parse(process.argv[2]);"
                + " await runJob({complete:async(_,m)=>process.stdout.write(JSON.stringify(m)),fail:async(_,c)=>{throw Error(c)}},process.argv[1],j);";
        Path out = Files.createTempFile(root, "w-out-", ".log");
        Path err = Files.createTempFile(root, "w-err-", ".log");
        var process = new ProcessBuilder("node", "--input-type=module", "-e", script, root.toRealPath().toString(), json(lease))
                .directory(Path.of("../image-worker").toFile()).redirectOutput(out.toFile()).redirectError(err.toFile()).start();
        assertThat(process.waitFor(210, TimeUnit.SECONDS)).isTrue();
        assertThat(process.exitValue()).as(Files.readString(err)).isZero();
        worker.complete(lease.jobId(), lease.token(), JSON.readValue(Files.readString(out), ImageTypes.Manifest.class));
        Files.deleteIfExists(out);
        Files.deleteIfExists(err);
    }
}
