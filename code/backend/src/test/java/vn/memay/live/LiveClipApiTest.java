package vn.memay.live;

import java.io.IOException;
import java.io.PipedInputStream;
import java.io.PipedOutputStream;
import java.io.UncheckedIOException;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.BooleanNode;
import vn.memay.media.ImageJobService;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import vn.memay.support.LiveClipFixture;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

@TestPropertySource(properties = { "memay.media.local.enabled=true", "memay.media.local.nginx-origin=http://localhost:59999" })
class LiveClipApiTest extends CatalogueTestSupport {
    private static final String ADMIN = "/api/v1/admin/live";

    @TempDir static Path root;
    @TempDir static Path fixtures;
    private static byte[] clip;
    private static byte[] clipWithSound;

    @Value("${local.server.port}") int port;
    @Autowired ImageJobService worker;
    private AdminHttpClient api;
    private AdminHttpClient guest;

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
        clipWithSound = LiveClipFixture.record(fixtures, true);
    }

    @BeforeEach void login() throws Exception {
        jdbc.update("insert into image_recipe values('live-v1','fixture','{}') on conflict do nothing");
        api = client();
        guest = new AdminHttpClient(port);
    }

    @Test void anUploadedClipWaitsForTheWorkerThenShows() throws Exception {
        var added = add(UUID.randomUUID());
        assertThat(added.statusCode()).as(added.body()).isEqualTo(202);
        var waiting = tree(added).path("clips").get(0);
        assertThat(waiting.path("status").asString()).isEqualTo("PROCESSING");
        assertThat(waiting.path("video").isNull()).isTrue();
        String id = waiting.path("id").asString();
        assertThat(guest.download(shown(id, "video")).statusCode()).isEqualTo(404);

        encode();
        var ready = tree(api.send("GET", ADMIN, null, false)).path("clips").get(0);
        assertThat(ready.path("status").asString()).isEqualTo("READY");
        assertThat(api.download(ready.path("video").asString()).headers().firstValue("content-type")).contains("video/mp4");
        assertThat(api.download(ready.path("poster").asString()).headers().firstValue("content-type")).contains("image/jpeg");
    }

    /** The public answer is about the clip on screen, not about any other ready clip. */
    @Test void aClipWithSoundSaysSo() throws Exception {
        String silent = readyClip();
        assertThat(api.send("POST", ADMIN + "/start", null, true).statusCode()).isEqualTo(200);
        assertThat(add(api, UUID.randomUUID(), clipWithSound).statusCode()).isEqualTo(202);
        encode();

        var clips = tree(api.send("GET", ADMIN, null, false)).path("clips");
        assertThat(clips).hasSize(2);
        assertThat(clips.get(0).path("sound")).isEqualTo(BooleanNode.FALSE);
        assertThat(clips.get(1).path("sound")).isEqualTo(BooleanNode.TRUE);
        String loud = clips.get(1).path("id").asString();
        assertThat(onScreen().path("src").asString()).isEqualTo(shown(silent, "video"));
        assertThat(onScreen().path("sound")).isEqualTo(BooleanNode.FALSE);

        assertThat(api.send("DELETE", ADMIN + "/clips/" + silent, null, true).statusCode()).isEqualTo(200);
        assertThat(onScreen().path("src").asString()).isEqualTo(shown(loud, "video"));
        assertThat(onScreen().path("sound")).isEqualTo(BooleanNode.TRUE);
        assertThat(tree(api.send("GET", ADMIN, null, false)).path("clips").get(0).path("sound")).isEqualTo(BooleanNode.TRUE);
    }

    @Test void sixthClipIsRefused() throws Exception {
        var before = staging();
        for (int i = 0; i < 4; i++) assertThat(add(UUID.randomUUID()).statusCode()).isEqualTo(202);
        var go = new CountDownLatch(1);
        var clients = List.of(api, client());
        try (var pool = Executors.newFixedThreadPool(2)) {
            var uploads = clients.stream().map(client -> pool.submit(() -> {
                go.await();
                return add(client, UUID.randomUUID()).statusCode();
            })).toList();
            go.countDown();
            assertThat(List.of(uploads.get(0).get(20, TimeUnit.SECONDS), uploads.get(1).get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(202, 409);
        }
        var stored = staging();
        assertThat(stored).hasSize(before.size() + 5);

        var sixth = add(UUID.randomUUID());
        assertThat(sixth.statusCode()).isEqualTo(409);
        assertThat(tree(sixth).path("error").asString()).isEqualTo("live_clip_limit");
        assertThat(staging()).isEqualTo(stored);
        assertThat(jdbc.queryForObject("select count(*) from live_clip", Integer.class)).isEqualTo(5);
        assertThat(jdbc.queryForObject("select count(*) from hero_banner_upload", Integer.class)).isEqualTo(5);
    }

    @Test void theSameRequestAgainIsNotAnotherClip() throws Exception {
        var key = UUID.randomUUID();
        add(key);
        for (int i = 0; i < 4; i++) add(UUID.randomUUID());
        var stored = staging();

        var again = add(key);
        assertThat(again.statusCode()).as(again.body()).isEqualTo(202);
        assertThat(tree(again).path("clips")).hasSize(5);
        assertThat(staging()).isEqualTo(stored);
        assertThat(jdbc.queryForObject("select count(*) from audit_event where action='CLIP_ADD'", Integer.class)).isEqualTo(5);
    }

    @Test void theRequestKeyIsRequired() throws Exception {
        for (String query : List.of("", "?requestKey=", "?requestKey=abc"))
            assertThat(api.raw(ADMIN + "/clips" + query, BodyPublishers.ofByteArray(clip), true).statusCode()).as(query).isEqualTo(400);
        assertThat(jdbc.queryForObject("select count(*) from live_clip", Integer.class)).isZero();
    }

    @Test void startAnswersWhileAClipIsStillUploading() throws Exception {
        var other = client();
        var before = staging();
        try (var pool = Executors.newSingleThreadExecutor(); var phone = new PipedOutputStream()) {
            var body = new PipedInputStream(phone, clip.length);
            var upload = pool.submit(() -> api.raw(ADMIN + "/clips?requestKey=" + UUID.randomUUID(), BodyPublishers.ofInputStream(() -> body), true));
            phone.write(clip, 0, clip.length / 2);
            phone.flush();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
            while (staging().equals(before)) {
                assertThat(System.nanoTime()).as("the server is reading the body").isLessThan(deadline);
                Thread.sleep(20);
            }

            long begun = System.nanoTime();
            var started = other.send("POST", ADMIN + "/start", null, true);
            assertThat(Duration.ofNanos(System.nanoTime() - begun)).isLessThan(Duration.ofSeconds(2));
            assertThat(tree(started).path("live").asBoolean()).as(started.body()).isTrue();
            assertThat(upload.isDone()).isFalse();

            phone.write(clip, clip.length / 2, clip.length - clip.length / 2);
            phone.close();
            assertThat(upload.get(20, TimeUnit.SECONDS).statusCode()).isEqualTo(202);
        }
    }

    @Test void servesRanges() throws Exception {
        String id = readyClip();
        for (var source : List.of(guest.download(shown(id, "video")), api.download(preview(id, "video")))) {
            assertThat(source.statusCode()).isEqualTo(200);
            assertThat(source.headers().firstValue("accept-ranges")).contains("bytes");
            assertThat(source.headers().firstValue("content-type")).contains("video/mp4");
        }
        byte[] whole = guest.download(shown(id, "video")).body();
        for (var part : List.of(guest.download(shown(id, "video"), "Range", "bytes=0-1"), api.download(preview(id, "video"), "Range", "bytes=0-1"))) {
            assertThat(part.statusCode()).isEqualTo(206);
            assertThat(part.headers().firstValue("content-range")).contains("bytes 0-1/" + whole.length);
            assertThat(part.body()).isEqualTo(Arrays.copyOf(whole, 2));
        }
    }

    @Test void publicClipIsImmutableAndPreviewIsNot() throws Exception {
        String id = readyClip();
        for (String file : List.of("video", "poster")) {
            var whole = guest.download(shown(id, file));
            String etag = whole.headers().firstValue("etag").orElseThrow();
            var part = guest.download(shown(id, file), "Range", "bytes=0-1");
            var unchanged = guest.download(shown(id, file), "If-None-Match", etag);
            assertThat(List.of(whole.statusCode(), part.statusCode(), unchanged.statusCode())).containsExactly(200, 206, 304);
            for (var response : List.of(whole, part, unchanged))
                assertThat(response.headers().allValues("cache-control")).as(file + response.statusCode())
                        .containsExactly("public, max-age=86400, immutable");
            assertThat(whole.headers().firstValue("x-content-type-options")).contains("nosniff");

            var preview = api.download(preview(id, file));
            assertThat(preview.body()).isEqualTo(whole.body());
            assertThat(preview.headers().allValues("cache-control")).containsExactly("no-store");
        }
    }

    @Test void aDeletedClipIs404() throws Exception {
        String id = readyClip();
        assertThat(api.send("DELETE", ADMIN + "/clips/" + id, null, true).statusCode()).isEqualTo(200);
        for (String file : List.of("video", "poster")) {
            var gone = guest.download(shown(id, file));
            assertThat(gone.statusCode()).isEqualTo(404);
            assertThat(gone.headers().firstValue("cache-control")).contains("no-store");
            assertThat(api.download(preview(id, file)).statusCode()).isEqualTo(404);
        }
        assertThat(jdbc.queryForObject("select expires_at<=now() from hero_banner_upload where media_id=?", Boolean.class, UUID.fromString(id))).isTrue();

        var again = api.send("DELETE", ADMIN + "/clips/" + id, null, true);
        assertThat(again.statusCode()).isEqualTo(404);
        assertThat(tree(again).path("error").asString()).isEqualTo("live_clip_not_found");
    }

    private AdminHttpClient client() throws Exception {
        var client = new AdminHttpClient(port);
        client.login(owner.getEmail());
        return client;
    }

    private HttpResponse<String> add(UUID requestKey) throws Exception {
        return add(api, requestKey);
    }

    private static HttpResponse<String> add(AdminHttpClient client, UUID requestKey) throws Exception {
        return add(client, requestKey, clip);
    }

    private static HttpResponse<String> add(AdminHttpClient client, UUID requestKey, byte[] file) throws Exception {
        return client.raw(ADMIN + "/clips?requestKey=" + requestKey, BodyPublishers.ofByteArray(file), true);
    }

    private JsonNode onScreen() throws Exception {
        return tree(guest.send("GET", "/api/v1/live", null, false)).path("clip");
    }

    private String readyClip() throws Exception {
        String id = tree(add(UUID.randomUUID())).path("clips").get(0).path("id").asString();
        encode();
        return id;
    }

    private void encode() throws Exception {
        var lease = worker.claim().orElseThrow();
        worker.complete(lease.jobId(), lease.token(), LiveClipFixture.encode(root, lease, fixtures));
    }

    private static String shown(String id, String file) {
        return "/api/v1/live/clips/" + id + "/" + file;
    }

    private static String preview(String id, String file) {
        return ADMIN + "/clips/" + id + "/" + file;
    }

    /** Test methods share the media folder: compare with what was there before. */
    private Set<String> staging() throws IOException {
        Path folder = root.resolve("banners/staging");
        if (Files.notExists(folder)) return Set.of();
        try (var entries = Files.list(folder)) {
            return entries.map(entry -> entry.getFileName().toString()).collect(Collectors.toSet());
        }
    }
}
