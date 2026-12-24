package vn.memay.live;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import vn.memay.media.HeroBannerMedia;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import vn.memay.support.PgTestData;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

@TestPropertySource(properties = { "memay.media.local.enabled=true", "memay.media.local.nginx-origin=http://localhost:59999" })
class LiveApiTest extends CatalogueTestSupport {
    private static final String ADMIN = "/api/v1/admin/live";

    @TempDir static Path root;

    @Value("${local.server.port}") int port;
    @Autowired AuditService audit;
    @Autowired PlatformTransactionManager transactions;
    @Autowired TikTokLive tiktok;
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

    @BeforeEach void login() throws Exception {
        api = client(owner);
        guest = new AdminHttpClient(port);
        jdbc.update("insert into image_recipe values('live-v1','fixture','{}') on conflict do nothing");
    }

    @Test void startShowsTheFrameAtOnceForThreeHours() throws Exception {
        UUID clip = clip("READY");
        var before = admin();
        assertThat(before.path("live").asBoolean()).isFalse();
        for (String field : List.of("startsAt", "endsAt", "clipId")) assertThat(before.path(field).isNull()).as(field).isTrue();
        assertThat(before.path("canExtend").asBoolean()).isFalse();

        var started = ok(post("start"));
        assertThat(started.path("live").asBoolean()).isTrue();
        assertThat(started.path("canExtend").asBoolean()).isTrue();
        assertThat(started.path("clipId").asString()).isEqualTo(clip.toString());
        assertThat(time(started, "startsAt")).isCloseTo(time(started, "serverNow"), within(Duration.ofSeconds(5)));
        assertThat(time(started, "endsAt")).isEqualTo(time(started, "startsAt").plus(Duration.ofHours(3)));

        var response = guest.send("GET", "/api/v1/live", null, false);
        assertThat(response.headers().firstValue("cache-control")).contains("no-store");
        var shown = ok(response);
        assertThat(shown.path("live").asBoolean()).isTrue();
        assertThat(shown.path("endsAt")).isEqualTo(started.path("endsAt"));
        assertThat(time(shown, "serverNow")).isBetween(time(started, "serverNow"), time(started, "endsAt"));
        assertThat(shown.path("clip").path("src").asString()).isEqualTo("/api/v1/live/clips/" + clip + "/video");
        assertThat(shown.path("clip").path("poster").asString()).isEqualTo("/api/v1/live/clips/" + clip + "/poster");
    }

    /** A browser tells sessions apart by their start, also when one ended and the next began between two of its requests. */
    @Test void theSessionIsNamedByItsStart() throws Exception {
        assertThat(shown().path("startsAt").isNull()).isTrue();
        var first = ok(post("start"));
        assertThat(time(shown(), "startsAt")).isEqualTo(time(first, "startsAt"));
        ok(post("extend"));
        assertThat(time(shown(), "startsAt")).isEqualTo(time(first, "startsAt"));

        ok(post("stop"));
        assertThat(shown().path("startsAt").isNull()).isTrue();
        var second = ok(post("start"));
        assertThat(time(shown(), "startsAt")).isEqualTo(time(second, "startsAt")).isAfter(time(first, "startsAt"));
    }

    /** pom.xml blanks MEMAY_LIVE_TIKTOK_USER for every test, so this holds on a machine that has it set too. */
    @Test void withoutATikTokUserNothingIsKnown() throws Exception {
        assertThat(tiktok.enabled()).isFalse();
        for (var state : List.of(admin(), ok(post("start")), ok(post("stop")))) {
            assertThat(state.path("tiktok").asString()).isEqualTo("UNKNOWN");
            assertThat(state.path("autoStoppedAt").isNull()).isTrue();
        }
    }

    @Test void startTwiceKeepsTheRunningSession() throws Exception {
        clip("READY");
        var first = ok(post("start"));
        clip("READY");
        clip("READY");
        var second = ok(post("start"));
        for (String field : List.of("startsAt", "endsAt", "clipId")) assertThat(second.path(field)).as(field).isEqualTo(first.path(field));
        assertThat(actions()).containsExactly("START");
    }

    @Test void twoOwnersStartingAtOnceMakeOneSession() throws Exception {
        clip("READY");
        clip("READY");
        var other = client(users.save(new AdminUser("owner2@catalogue.test", PgTestData.TEST_PASSWORD_HASH, AdminUser.Role.OWNER)));
        var go = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var starts = List.of(api, other).stream().map(client -> pool.submit(() -> {
                go.await();
                return ok(client.send("POST", ADMIN + "/start", null, true));
            })).toList();
            go.countDown();
            var one = starts.get(0).get(20, TimeUnit.SECONDS);
            var two = starts.get(1).get(20, TimeUnit.SECONDS);
            for (String field : List.of("startsAt", "endsAt", "clipId")) assertThat(one.path(field)).as(field).isEqualTo(two.path(field));
        }
        assertThat(actions()).containsExactly("START");
    }

    /** The clock is read after the lock: read before it, the stopped session would still look live. */
    @Test void aStartThatWaitedForAStopOpensANewSession() throws Exception {
        var first = ok(post("start"));
        try (var pool = Executors.newSingleThreadExecutor()) {
            var waiting = new TransactionTemplate(transactions).execute(status -> {
                jdbc.queryForList("select id from live_state for update");
                var start = pool.submit(() -> ok(post("start")));
                await("select exists(select 1 from pg_stat_activity where datname=current_database() and wait_event_type='Lock')");
                jdbc.update("update live_state set ends_at=clock_timestamp()");
                return start;
            });
            var second = waiting.get(20, TimeUnit.SECONDS);
            assertThat(second.path("live").asBoolean()).isTrue();
            assertThat(time(second, "startsAt")).isAfter(time(first, "startsAt"));
        }
    }

    @Test void extendAddsAnHourUpToTwelve() throws Exception {
        var state = ok(post("start"));
        Instant startsAt = time(state, "startsAt");
        for (int hours = 4; hours <= 12; hours++) {
            assertThat(state.path("canExtend").asBoolean()).isTrue();
            state = ok(post("extend"));
            assertThat(time(state, "startsAt")).isEqualTo(startsAt);
            assertThat(time(state, "endsAt")).isEqualTo(startsAt.plus(Duration.ofHours(hours)));
        }
        assertThat(state.path("canExtend").asBoolean()).isFalse();
        failed(post("extend"), 409, "live_hours_limit");
        assertThat(time(admin(), "endsAt")).isEqualTo(startsAt.plus(Duration.ofHours(12)));
    }

    @Test void stopEndsNowAndTwiceIsFine() throws Exception {
        clip("READY");
        failed(post("extend"), 409, "live_not_running");
        assertThat(ok(post("stop")).path("live").asBoolean()).isFalse();
        assertThat(actions()).isEmpty();

        post("start");
        assertThat(ok(post("stop")).path("live").asBoolean()).isFalse();
        notLive(shown());
        var stored = jdbc.queryForMap("select * from live_state");
        assertThat(stored.get("clip_id")).isNotNull();
        assertThat(ok(post("stop")).path("live").asBoolean()).isFalse();
        assertThat(jdbc.queryForMap("select * from live_state")).isEqualTo(stored);
        failed(post("extend"), 409, "live_not_running");
        assertThat(actions()).containsExactly("START", "STOP");
    }

    @Test void endsByItselfAtTheHour() throws Exception {
        clip("READY");
        var first = ok(post("start"));
        jdbc.update("update live_state set starts_at=now()-interval '3 hours',ends_at=now()");
        notLive(shown());
        var state = admin();
        assertThat(state.path("live").asBoolean()).isFalse();
        assertThat(state.path("canExtend").asBoolean()).isFalse();
        for (String field : List.of("startsAt", "endsAt", "clipId")) assertThat(state.path(field).isNull()).as(field).isTrue();
        failed(post("extend"), 409, "live_not_running");
        assertThat(time(ok(post("start")), "startsAt")).isAfter(time(first, "startsAt"));
    }

    @Test void everyoneSeesTheSameClipAllSession() throws Exception {
        for (int i = 0; i < 5; i++) clip("READY");
        String src = "/api/v1/live/clips/" + ok(post("start")).path("clipId").asString() + "/video";
        for (int i = 0; i < 20; i++) assertThat(shown().path("clip").path("src").asString()).isEqualTo(src);
    }

    @Test void theNextSessionTakesAnotherClip() throws Exception {
        UUID only = clip("READY");
        for (int i = 0; i < 2; i++) assertThat(nextSession()).isEqualTo(only.toString());
        clip("READY");
        String last = nextSession();
        for (int i = 0; i < 10; i++) {
            String next = nextSession();
            assertThat(next).isNotEqualTo(last);
            last = next;
        }
    }

    /** Such a session shows the oldest ready clip without storing it. A random draw would repeat it in half of the rounds. */
    @Test void theSessionAfterOneWithoutADrawnClipTakesAnotherClip() throws Exception {
        UUID oldest = clip("PENDING");
        UUID other = clip("PENDING");
        for (int i = 0; i < 12; i++) {
            jdbc.update("update image_job set status='PENDING' where media_id in(select media_id from live_clip)");
            assertThat(ok(post("start")).path("clipId").isNull()).isTrue();
            jdbc.update("update image_job set status='READY' where media_id in(select media_id from live_clip)");
            assertThat(shown().path("clip").path("src").asString()).contains(oldest.toString());
            ok(post("stop"));
            assertThat(nextSession()).as("round %d", i).isEqualTo(other.toString());
        }
    }

    @Test void theClipIsDrawnAtRandom() throws Exception {
        for (int i = 0; i < 5; i++) clip("READY");
        var drawn = new HashSet<String>();
        for (int i = 0; i < 60; i++) drawn.add(nextSession());
        assertThat(drawn).hasSize(5);
    }

    @Test void aFailedOrWaitingClipIsNeverPicked() throws Exception {
        for (String state : List.of("FAILED", "PENDING", "RETRYING", "PROCESSING")) clip(state);
        var state = ok(post("start"));
        assertThat(state.path("live").asBoolean()).isTrue();
        assertThat(state.path("clipId").isNull()).isTrue();
        assertThat(shown().path("live").asBoolean()).isTrue();
        assertThat(shown().path("clip").isNull()).isTrue();
        post("stop");

        UUID ready = clip("READY");
        for (int i = 0; i < 5; i++) assertThat(nextSession()).isEqualTo(ready.toString());
    }

    @Test void deletingTheClipInUseFallsBackToTheOldestReady() throws Exception {
        var ready = new ArrayList<>(List.of(clip("READY"), clip("READY"), clip("READY")));
        UUID failed = clip("FAILED");
        jdbc.update("update live_clip set created_at=created_at-interval '1 hour' where media_id=?", failed);
        String used = ok(post("start")).path("clipId").asString();
        ready.remove(UUID.fromString(used));

        for (UUID next : List.copyOf(ready)) {
            var state = ok(delete(used));
            assertThat(state.path("clipId").asString()).isEqualTo(next.toString());
            assertThat(shown().path("clip").path("src").asString()).contains(next.toString());
            used = next.toString();
        }
        assertThat(ok(delete(used)).path("clipId").isNull()).isTrue();
        assertThat(shown().path("live").asBoolean()).isTrue();
        assertThat(shown().path("clip").isNull()).isTrue();
    }

    @Test void aClipReadyDuringAClipLessSessionIsUsed() throws Exception {
        UUID clip = clip("PENDING");
        assertThat(ok(post("start")).path("clipId").isNull()).isTrue();
        jdbc.update("update image_job set status='READY' where media_id=?", clip);
        assertThat(admin().path("clipId").asString()).isEqualTo(clip.toString());
        assertThat(shown().path("clip").path("src").asString()).contains(clip.toString());
    }

    @Test void listsClipsOldestFirstWithTheirState() throws Exception {
        var shown = List.of("PENDING", "RETRYING", "PROCESSING", "READY", "FAILED", "CANCELLED");
        var ids = new ArrayList<String>();
        for (String state : shown) ids.add(clip(state).toString());
        jdbc.update("update image_job set error_code='video_too_short' where status in('RETRYING','FAILED')");

        var clips = admin().path("clips");
        assertThat(clips.valueStream().map(c -> c.path("id").asString())).containsExactlyElementsOf(ids);
        assertThat(clips.valueStream().map(c -> c.path("status").asString()))
                .containsExactly("PROCESSING", "PROCESSING", "PROCESSING", "READY", "FAILED", "FAILED");
        for (var clip : clips) {
            boolean ready = clip.path("status").asString().equals("READY");
            String base = ADMIN + "/clips/" + clip.path("id").asString();
            assertThat(clip.path("video").asString(null)).isEqualTo(ready ? base + "/video" : null);
            assertThat(clip.path("poster").asString(null)).isEqualTo(ready ? base + "/poster" : null);
        }
        assertThat(clips.valueStream().map(c -> c.path("errorCode").asString(null)))
                .containsExactly(null, null, null, null, "video_too_short", null);
    }

    @Test void staffAndGuestsCannotTouchIt() throws Exception {
        UUID clip = clip("READY");
        String file = "/clips/" + clip;
        var staffApi = client(staff);
        for (String path : List.of("", file + "/video", file + "/poster")) {
            failed(staffApi.send("GET", ADMIN + path, null, false), 403, "forbidden");
            failed(guest.send("GET", ADMIN + path, null, false), 401, "unauthorized");
        }
        for (String path : List.of("/start", "/extend", "/stop", "/clips?requestKey=" + UUID.randomUUID())) {
            failed(staffApi.send("POST", ADMIN + path, null, true), 403, "forbidden");
            failed(guest.send("POST", ADMIN + path, null, true), 401, "unauthorized");
            failed(api.send("POST", ADMIN + path, null, false), 403, "csrf_invalid");
        }
        failed(staffApi.send("DELETE", ADMIN + file, null, true), 403, "forbidden");
        failed(guest.send("DELETE", ADMIN + file, null, true), 401, "unauthorized");
        failed(api.send("DELETE", ADMIN + file, null, false), 403, "csrf_invalid");
        assertThat(admin().path("live").asBoolean()).isFalse();
        assertThat(admin().path("clips")).hasSize(1);
        assertThat(actions()).isEmpty();
    }

    @Test void writesAreAudited() throws Exception {
        var added = api.raw(ADMIN + "/clips?requestKey=" + UUID.randomUUID(), BodyPublishers.ofByteArray(new byte[] { 1 }), true);
        assertThat(added.statusCode()).as(added.body()).isEqualTo(202);
        String clip = tree(added).path("clips").get(0).path("id").asString();
        var started = ok(post("start"));
        var extended = ok(post("extend"));
        post("stop");
        ok(delete(clip));

        var rows = jdbc.queryForList("select actor_id,target_type,target_id,action,before_data::text old,after_data::text new,aggregate_version"
                + " from audit_event order by id");
        assertThat(rows).extracting(r -> r.get("action")).containsExactly("CLIP_ADD", "START", "EXTEND", "STOP", "CLIP_DELETE");
        assertThat(rows).allSatisfy(r -> assertThat(r).containsEntry("actor_id", owner.getId()).containsEntry("target_type", "LIVE")
                .containsEntry("target_id", 1L).containsEntry("aggregate_version", 0L));
        assertThat(data(rows.get(0).get("new")).path("mediaIds").get(0).asString()).isEqualTo(clip);
        assertThat(data(rows.get(1).get("new")).path("startsAt")).isEqualTo(started.path("startsAt"));
        assertThat(data(rows.get(1).get("new")).path("endsAt")).isEqualTo(started.path("endsAt"));
        assertThat(data(rows.get(2).get("old")).path("endsAt")).isEqualTo(started.path("endsAt"));
        assertThat(data(rows.get(2).get("new")).path("endsAt")).isEqualTo(extended.path("endsAt"));
        assertThat(data(rows.get(3).get("old")).path("endsAt")).isEqualTo(extended.path("endsAt"));
        assertThat(data(rows.get(4).get("old")).path("mediaIds").get(0).asString()).isEqualTo(clip);
        assertThat(data(rows.get(4).get("new")).path("mediaIds")).isEmpty();
    }

    @Test void theSessionRunsWithoutLocalMedia() {
        UUID clip = clip("READY");
        var service = new LiveService(jdbc, audit, transactions, new StaticListableBeanFactory().getBeanProvider(HeroBannerMedia.class), tiktok);
        assertThat(service.start(owner).live()).isTrue();
        assertThat(service.extend(owner).live()).isTrue();
        assertThat(service.current().live()).isTrue();
        assertThat(service.stop(owner).live()).isFalse();
        assertThat(service.overview().clips()).hasSize(1);
        assertThatThrownBy(() -> service.deleteClip(owner, clip)).isInstanceOfSatisfying(AdminApiException.class, e -> {
            assertThat(e.status).isEqualTo(503);
            assertThat(e.error).isEqualTo("local_media_unavailable");
        });
        assertThat(service.overview().clips()).hasSize(1);
    }

    private AdminHttpClient client(AdminUser user) throws Exception {
        var client = new AdminHttpClient(port);
        client.login(user.getEmail());
        return client;
    }

    /** A clip in the list without files: only its rows matter here. */
    private UUID clip(String state) {
        UUID id = UUID.randomUUID(), generation = UUID.randomUUID(), job = UUID.randomUUID();
        String input = "banners/staging/" + UUID.randomUUID() + "/input";
        boolean leased = state.equals("PROCESSING");
        jdbc.update("insert into image_asset(media_id) values(?)", id);
        jdbc.update("insert into image_generation(id,media_id,recipe_version) values(?,?,'live-v1')", generation, id);
        jdbc.update("insert into image_job(id,media_id,generation_id,kind,status,input_key,dedupe_key,lease_token,lease_until)"
                + " values(?,?,?,'PROCESS',?,?,?,?,case when ? then now()+interval '5 minutes' end)",
                job, id, generation, state, input, job.toString(), leased ? UUID.randomUUID() : null, leased);
        jdbc.update("insert into hero_banner_upload(media_id,generation_id,job_id,owner_id,request_key,input_key,sha256,purpose,published_at,expires_at)"
                + " values(?,?,?,?,?,?,?,'LIVE',now(),'infinity')", id, generation, job, owner.getId(), UUID.randomUUID(), input, "0".repeat(64));
        jdbc.update("insert into live_clip(media_id) values(?)", id);
        return id;
    }

    private HttpResponse<String> post(String action) throws Exception {
        return api.send("POST", ADMIN + "/" + action, null, true);
    }

    private HttpResponse<String> delete(String clip) throws Exception {
        return api.send("DELETE", ADMIN + "/clips/" + clip, null, true);
    }

    private JsonNode admin() throws Exception {
        var response = api.send("GET", ADMIN, null, false);
        assertThat(response.headers().firstValue("cache-control")).contains("no-store");
        return ok(response);
    }

    private JsonNode shown() throws Exception {
        return ok(guest.send("GET", "/api/v1/live", null, false));
    }

    /** Starts a session, ends it and tells which clip it used. */
    private String nextSession() throws Exception {
        String clip = ok(post("start")).path("clipId").asString();
        ok(post("stop"));
        return clip;
    }

    private List<String> actions() {
        return jdbc.queryForList("select action from audit_event where target_type='LIVE' order by id", String.class);
    }

    private void await(String condition) {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (!Boolean.TRUE.equals(jdbc.queryForObject(condition, Boolean.class))) {
            assertThat(System.nanoTime()).as(condition).isLessThan(deadline);
            LockSupport.parkNanos(Duration.ofMillis(20).toNanos());
        }
    }

    private static void notLive(JsonNode shown) {
        assertThat(shown.path("live").asBoolean()).isFalse();
        assertThat(shown.path("startsAt").isNull()).isTrue();
        assertThat(shown.path("endsAt").isNull()).isTrue();
        assertThat(shown.path("clip").isNull()).isTrue();
    }

    private static JsonNode data(Object json) {
        return JSON.readTree((String) json);
    }

    private static Instant time(JsonNode node, String field) {
        return Instant.parse(node.path(field).asString());
    }

    private static JsonNode ok(HttpResponse<String> r) {
        assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
        return tree(r);
    }

    private static void failed(HttpResponse<String> r, int status, String error) {
        assertThat(r.statusCode()).as(r.body()).isEqualTo(status);
        assertThat(tree(r).path("error").asString()).isEqualTo(error);
    }
}
