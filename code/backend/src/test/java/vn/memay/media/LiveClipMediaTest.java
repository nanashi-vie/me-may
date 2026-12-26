package vn.memay.media;

import java.io.ByteArrayInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;
import java.util.stream.Collectors;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.memay.common.AdminApiException;
import vn.memay.live.LiveService;
import vn.memay.media.ImageTypes.JobLease;
import vn.memay.media.ImageTypes.Manifest;
import vn.memay.media.ImageTypes.Variant;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import vn.memay.support.LiveClipFixture;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

@TestPropertySource(properties = { "memay.media.local.enabled=true", "memay.media.local.nginx-origin=http://localhost:59999" })
class LiveClipMediaTest extends CatalogueTestSupport {
    private static final int LIMIT = 30 * 1024 * 1024;

    @TempDir static Path root;
    @TempDir static Path fixtures;
    private static byte[] clip;

    @Value("${local.server.port}") int port;
    @Autowired ImageJobService worker;
    @Autowired HeroBannerMedia media;
    @Autowired LiveService live;
    @Autowired PlatformTransactionManager transactions;

    @DynamicPropertySource static void props(DynamicPropertyRegistry registry) {
        registry.add("memay.media.local.root", () -> {
            try {
                return root.toRealPath().toString();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        });
    }

    @BeforeAll static void recordClip() throws Exception {
        clip = LiveClipFixture.record(fixtures);
    }

    @BeforeEach void recipe() {
        jdbc.update("insert into image_recipe values('live-v1','fixture','{}') on conflict do nothing");
    }

    @Test void realWorkerMakesAClipThatReadsBack() throws Exception {
        // Padded with an empty box to twelve megabytes: over the photo limit, under the clip limit.
        var padding = ByteBuffer.allocate(12 * 1024 * 1024 - clip.length);
        padding.putInt(padding.capacity()).put("free".getBytes(StandardCharsets.US_ASCII));
        UUID id = register(UUID.randomUUID(), ByteBuffer.allocate(12 * 1024 * 1024).put(clip).put(padding.array()).array());
        assertThat(jdbc.queryForMap("select purpose,published_at is not null published,expires_at='infinity' kept from hero_banner_upload where media_id=?", id))
                .containsEntry("purpose", "LIVE").containsEntry("published", true).containsEntry("kept", true);
        list(id);
        refused(404, "live_clip_not_found", () -> media.liveContent(id, true));

        finish();
        assertThat(jdbc.queryForObject("select status from image_job where media_id=?", String.class, id)).isEqualTo("READY");
        var video = media.liveContent(id, true);
        assertThat(video.mime()).isEqualTo("video/mp4");
        assertThat(new String(video.body().getContentAsByteArray(), 4, 4, StandardCharsets.US_ASCII)).isEqualTo("ftyp");
        assertThat(video.etag()).matches("\"[a-f0-9]{64}\"");
        var poster = media.liveContent(id, false);
        assertThat(poster.mime()).isEqualTo("image/jpeg");
        assertThat(poster.body().getContentAsByteArray()).startsWith(0xff, 0xd8, 0xff);

        jdbc.update("delete from live_clip where media_id=?", id);
        refused(404, "live_clip_not_found", () -> media.liveContent(id, true));
        refused(404, "live_clip_not_found", () -> media.liveContent(id, false));
    }

    @Test void stagingDoesNotOpenATransaction() throws Exception {
        var duringRead = new ArrayList<Boolean>();
        media.stageLive(owner, new FilterInputStream(new ByteArrayInputStream(clip)) {
            @Override public int read(byte[] buffer) throws IOException {
                duringRead.add(TransactionSynchronizationManager.isActualTransactionActive());
                return super.read(buffer);
            }
        });
        assertThat(duringRead).isNotEmpty().containsOnly(false);
    }

    @Test void aStagedClipDoesNotHoldAnUploadSlot() {
        for (int i = 0; i < 9; i++) stage(new byte[] { 1 });
        for (int i = 0; i < 9; i++) refused(422, "invalid_image_input", () -> stage(new byte[0]));
        assertThat(stage(new byte[] { 1 }).key()).startsWith("banners/staging/");
    }

    @Test void onlyAnActiveOwnerAddsClips() throws Exception {
        var before = staging();
        refused(403, "forbidden", () -> media.stageLive(staff, new ByteArrayInputStream(clip)));
        var isolated = new HeroBannerMedia(root.toRealPath().toString(), jdbc, null, null, new MediaRecoveryMode("isolated"));
        refused(409, "restore_isolated", () -> isolated.stageLive(owner, new ByteArrayInputStream(clip)));
        assertThat(staging()).isEqualTo(before);

        jdbc.update("update admin_user set active=false where id=?", owner.getId());
        refused(403, "forbidden", () -> register(UUID.randomUUID(), clip));
        assertThat(staging()).isEqualTo(before);
    }

    @Test void rejectsOneByteOverThirtyMegabytesAndLeavesNoFile() throws Exception {
        var before = staging();
        refused(413, "live_clip_too_large", () -> stage(new byte[LIMIT + 1]));
        assertThat(staging()).isEqualTo(before);
        var largest = stage(new byte[LIMIT]);
        assertThat(root.resolve(largest.key())).hasSize(LIMIT);
    }

    @Test void aBrokenUploadLeavesNoFile() throws Exception {
        var before = staging();
        refused(422, "invalid_image_input", () -> media.stageLive(owner, new InputStream() {
            private int left = 20_000;

            @Override public int read() throws IOException {
                if (left-- <= 0) throw new IOException("connection reset");
                return 1;
            }
        }));
        assertThat(staging()).isEqualTo(before);
    }

    @Test void replaysTheSameKeyOnce() throws Exception {
        var key = UUID.randomUUID();
        UUID id = add(key, clip);
        var stored = staging();
        assertThat(add(key, clip)).isEqualTo(id);
        assertThat(jdbc.queryForObject("select count(*) from image_job where media_id=?", Integer.class, id)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from hero_banner_upload", Integer.class)).isEqualTo(1);
        refused(409, "request_key_reused", () -> add(key, new byte[] { 1, 2, 3 }));
        assertThat(staging()).isEqualTo(stored);

        retire(id);
        refused(409, "request_key_reused", () -> add(key, clip));
        assertThat(staging()).isEqualTo(stored);
    }

    @Test void aKeyIsNotSharedWithBannersOrCombos() throws Exception {
        jdbc.update("insert into image_recipe values('hero-v1','fixture','{}') on conflict do nothing");
        var key = UUID.randomUUID();
        media.upload(owner, key, new ByteArrayInputStream(clip), HeroBannerMedia.Purpose.COMBO);
        refused(409, "request_key_reused", () -> add(key, clip));
        var liveKey = UUID.randomUUID();
        add(liveKey, clip);
        refused(409, "request_key_reused", () -> media.upload(owner, liveKey, new ByteArrayInputStream(clip)));
    }

    @Test void missingRecipeAnswers503() throws Exception {
        jdbc.update("delete from image_recipe where version='live-v1'");
        var before = staging();
        refused(503, "live_recipe_unavailable", () -> add(UUID.randomUUID(), clip));
        assertThat(staging()).isEqualTo(before);
        assertThat(jdbc.queryForObject("select count(*) from hero_banner_upload", Integer.class)).isZero();
    }

    @Test void refusesAManifestThatIsNotALiveClip() throws Exception {
        UUID id = add(UUID.randomUUID(), clip);
        var lease = worker.claim().orElseThrow();
        var good = encode(lease);
        Path output = root.resolve("banners/staging/" + lease.token() + "/output");
        var video = good.variants().get(0);
        var poster = good.variants().get(1);
        byte[] picture = Files.readAllBytes(output.resolve("640.jpg"));

        // The files on disk match each manifest, so only the live clip rule can refuse it.
        Files.delete(output.resolve("640.jpg"));
        notPublishable(lease, good, List.of(video));
        Files.write(output.resolve("640.jpg"), picture);
        Files.write(output.resolve("800.jpg"), picture);
        var extra = new Variant("800", poster.key().replace("640.jpg", "800.jpg"), poster.mime(), 360, 640, poster.bytes(), poster.sha256());
        notPublishable(lease, good, List.of(video, poster, extra));
        Files.delete(output.resolve("800.jpg"));
        notPublishable(lease, good, List.of(resized(video, 640, 360), poster));
        notPublishable(lease, good, List.of(video, resized(poster, 720, 1280)));

        assertThat(root.resolve("banners").resolve(video.key())).doesNotExist();
        worker.complete(lease.jobId(), lease.token(), good);
        assertThat(media.liveContent(id, true).mime()).isEqualTo("video/mp4");
    }

    @Test void cleanupKeepsListedClipsAndDropsRetiredOnes() throws Exception {
        UUID kept = add(UUID.randomUUID(), clip);
        finish();
        UUID gone = add(UUID.randomUUID(), clip);
        finish();
        jdbc.update("update hero_banner_upload set expires_at=now()-interval '1 minute' where media_id=?", kept);
        retire(gone);
        String input = jdbc.queryForObject("select input_key from hero_banner_upload where media_id=?", String.class, gone);
        assertThat(root.resolve(input)).exists();

        media.cleanup();
        assertThat(jdbc.queryForList("select media_id from hero_banner_upload", UUID.class)).containsExactly(kept);
        assertThat(media.liveContent(kept, true).body().isFile()).isTrue();
        assertThat(root.resolve(input)).doesNotExist();
        assertThat(root.resolve("banners/derived/" + gone)).isEmptyDirectory();
        assertThat(jdbc.queryForObject("select count(*) from image_job where media_id=?", Integer.class, gone)).isZero();
    }

    @Test void aClipRetiredWhileProcessingDoesNotBlockTheQueue() throws Exception {
        UUID gone = add(UUID.randomUUID(), clip);
        UUID next = add(UUID.randomUUID(), clip);
        var lease = worker.claim().orElseThrow();
        assertThat(lease.mediaId()).isEqualTo(gone);
        var manifest = encode(lease);
        retire(gone);
        refused(409, "image_generation_conflict", () -> worker.complete(lease.jobId(), lease.token(), manifest));
        assertThat(root.resolve("banners/derived/" + gone)).doesNotExist();

        media.cleanup();
        assertThat(jdbc.queryForList("select media_id from hero_banner_upload", UUID.class)).contains(gone);
        finish();
        assertThat(media.liveContent(next, true).body().isFile()).isTrue();

        jdbc.update("update image_job set lease_until=now()-interval '1 second' where media_id=?", gone);
        media.cleanup();
        assertThat(jdbc.queryForList("select media_id from hero_banner_upload", UUID.class)).containsExactly(next);
        assertThat(worker.claim()).isEmpty();
    }

    /** complete() waits for the clip row while it still leaves the upload row free, which the deletion takes next. */
    @Test void deletingWhileTheWorkerReportsDoesNotDeadlock() throws Exception {
        UUID id = add(UUID.randomUUID(), clip);
        var lease = worker.claim().orElseThrow();
        var manifest = encode(lease);
        try (var pool = Executors.newSingleThreadExecutor()) {
            var report = new TransactionTemplate(transactions).execute(status -> {
                jdbc.queryForObject("select media_id from live_clip where media_id=? for update", UUID.class, id);
                var waiting = pool.submit(() -> worker.complete(lease.jobId(), lease.token(), manifest));
                awaitBlockedByThisTransaction();
                live.deleteClip(owner, id);
                return waiting;
            });
            assertThatThrownBy(() -> report.get(10, TimeUnit.SECONDS)).cause().isInstanceOfSatisfying(AdminApiException.class,
                    e -> assertThat(e.error).isEqualTo("image_generation_conflict"));
        }
        assertThat(jdbc.queryForObject("select count(*) from live_clip", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("select expires_at<=clock_timestamp() from hero_banner_upload where media_id=?", Boolean.class, id)).isTrue();
    }

    @Test void onlyAPublishedManifestWithSoundMarksTheClip() throws Exception {
        UUID id = add(UUID.randomUUID(), clip);
        var lease = worker.claim().orElseThrow();
        var good = encode(lease);
        var broken = new Manifest(good.mediaId(), good.generationId(), good.recipeVersion(), good.variants().subList(0, 1), null, null, true);
        refused(422, "image_output_not_publishable", () -> worker.complete(lease.jobId(), lease.token(), broken));
        assertThat(hasSound(id)).isFalse();

        // A worker from before the sound recipe does not send the flag.
        worker.complete(lease.jobId(), lease.token(), new Manifest(good.mediaId(), good.generationId(), good.recipeVersion(), good.variants()));
        assertThat(media.liveContent(id, true).mime()).isEqualTo("video/mp4");
        assertThat(hasSound(id)).isFalse();
    }

    @Test void bannerAndComboEndpointsNeverServeALiveClip() throws Exception {
        UUID id = add(UUID.randomUUID(), clip);
        finish();
        var api = new AdminHttpClient(port);
        api.login(owner.getEmail());
        var guest = new AdminHttpClient(port);
        for (String format : List.of("jpg", "webp"))
            assertThat(guest.download("/api/v1/hero-banners/" + id + "/content?size=800&format=" + format).statusCode()).isEqualTo(404);
        for (String path : List.of("hero-banners/uploads/" + id, "combos/uploads/" + id, "hero-banners/uploads/" + id + "/content",
                "combos/uploads/" + id + "/content", "combos/images/" + id + "/content"))
            assertThat(api.download("/api/v1/admin/" + path).statusCode()).as(path).isEqualTo(404);
        jdbc.update("insert into combo(code,name,status,request_id,created_by) values('CB-LIVE','Fixture','PUBLISHED',gen_random_uuid(),?)", owner.getId());
        assertThat(guest.download("/api/v1/combos/CB-LIVE/images/" + id + "/content?size=800&format=jpg").statusCode()).isEqualTo(404);

        var saved = api.send("PUT", "/api/v1/admin/hero-banners",
                json(Map.of("version", 0, "banners", List.of(Map.of("id", id, "alt", "X")))), true);
        assertThat(saved.statusCode()).isEqualTo(409);
        assertThat(saved.body()).contains("banner_not_available");
    }

    private HeroBannerMedia.StagedLive stage(byte[] bytes) {
        return media.stageLive(owner, new ByteArrayInputStream(bytes));
    }

    /** The order the live service uses: read the whole body, then open the transaction. */
    private UUID register(UUID requestKey, byte[] bytes) {
        var staged = stage(bytes);
        return new TransactionTemplate(transactions).execute(status -> {
            media.discardUnlessCommitted(staged);
            return media.registerLive(owner, requestKey, staged);
        });
    }

    private void list(UUID id) {
        jdbc.update("insert into live_clip(media_id) values(?) on conflict do nothing", id);
    }

    private UUID add(UUID requestKey, byte[] bytes) {
        UUID id = register(requestKey, bytes);
        list(id);
        return id;
    }

    private void retire(UUID id) {
        jdbc.update("delete from live_clip where media_id=?", id);
        media.retireLive(id);
    }

    private boolean hasSound(UUID id) {
        return jdbc.queryForObject("select has_sound from live_clip where media_id=?", Boolean.class, id);
    }

    private void awaitBlockedByThisTransaction() {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (!Boolean.TRUE.equals(jdbc.queryForObject(
                "select exists(select 1 from pg_locks where not granted and pg_backend_pid()=any(pg_blocking_pids(pid)))", Boolean.class))) {
            assertThat(System.nanoTime()).as("the other transaction waits for this one").isLessThan(deadline);
            LockSupport.parkNanos(TimeUnit.MILLISECONDS.toNanos(20));
        }
    }

    private void notPublishable(JobLease lease, Manifest good, List<Variant> variants) {
        var manifest = new Manifest(good.mediaId(), good.generationId(), good.recipeVersion(), variants);
        refused(422, "image_output_not_publishable", () -> worker.complete(lease.jobId(), lease.token(), manifest));
    }

    private static Variant resized(Variant v, int width, int height) {
        return new Variant(v.name(), v.key(), v.mime(), width, height, v.bytes(), v.sha256());
    }

    private static void refused(int status, String error, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(AdminApiException.class, e -> {
            assertThat(e.error).isEqualTo(error);
            assertThat(e.status).isEqualTo(status);
        });
    }

    private static Set<String> staging() throws IOException {
        Path folder = root.resolve("banners/staging");
        if (Files.notExists(folder)) return Set.of();
        try (var entries = Files.list(folder)) {
            return entries.map(entry -> entry.getFileName().toString()).collect(Collectors.toSet());
        }
    }

    private void finish() throws Exception {
        var lease = worker.claim().orElseThrow();
        worker.complete(lease.jobId(), lease.token(), encode(lease));
    }

    private static Manifest encode(JobLease lease) throws Exception {
        return LiveClipFixture.encode(root, lease, fixtures);
    }
}
