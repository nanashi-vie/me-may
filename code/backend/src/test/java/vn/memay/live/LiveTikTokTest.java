package vn.memay.live;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.LockSupport;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;
import vn.memay.audit.AuditService;
import vn.memay.live.TikTokLive.Answer;
import vn.memay.media.HeroBannerMedia;
import vn.memay.support.CatalogueTestSupport;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.live.TikTokLive.Answer.*;

/** What TikTok's answers do to a session. The answers come from a queue, and time passes by moving the times in the database. */
class LiveTikTokTest extends CatalogueTestSupport {
    private static final Duration FIVE_MINUTES = Duration.ofMinutes(5);

    @Autowired AuditService audit;
    @Autowired PlatformTransactionManager transactions;
    @Autowired LiveService contextLive;
    private final Answers tiktok = new Answers("tiemthu");
    private Service live;
    private LiveTikTokCheck check;

    @BeforeEach void build() {
        live = new Service(tiktok);
        check = new LiveTikTokCheck(tiktok, live);
    }

    @AfterEach void close() {
        check.stop();
    }

    @Test void endsAfterTwoOffAnswersOnceSeen() {
        live.start(owner);
        hear(LIVE);
        hear(ENDED);
        assertThat(isLive()).isTrue();
        hear(ENDED);
        assertThat(isLive()).isFalse();
        assertThat(live.current().live()).isFalse();
        assertThat(row().get("auto_stopped_at")).isNotNull().isEqualTo(row().get("ends_at"));
        assertThat(actions()).containsExactly("START");
    }

    @Test void oneOffAnswerThenLiveKeepsTheSession() {
        live.start(owner);
        for (var answer : List.of(LIVE, ENDED, LIVE, ENDED)) hear(answer);
        assertThat(isLive()).isTrue();
        assertThat(row()).containsEntry("tiktok_off_count", 1).containsEntry("auto_stopped_at", null);
    }

    @Test void neverSeenEndsOnlyAfterAnHour() {
        live.start(owner);
        startedAgo("59 minutes");
        hear(ENDED);
        hear(ENDED);
        assertThat(isLive()).isTrue();
        startedAgo("61 minutes");
        hear(ENDED);
        assertThat(isLive()).isFalse();
        assertThat(row().get("auto_stopped_at")).isNotNull();

        live.start(owner);
        startedAgo("61 minutes");
        hear(ENDED);
        assertThat(isLive()).as("one answer is not enough after the hour either").isTrue();
        hear(ENDED);
        assertThat(isLive()).isFalse();

        live.start(owner);
        live.extend(owner);
        startedAgo("61 minutes");
        for (int i = 0; i < 3; i++) hear(ENDED);
        assertThat(isLive()).as("the owner asked for another hour").isTrue();
    }

    /** The owner's extra hour speaks for a session TikTok never showed, not for one it showed and then closed. */
    @Test void anExtendedSessionStillEndsOnceSeen() {
        live.start(owner);
        live.extend(owner);
        for (var answer : List.of(LIVE, ENDED, ENDED)) hear(answer);
        assertThat(isLive()).isFalse();
        live.start(owner);
        assertThat(row()).containsEntry("extended", false);
    }

    @Test void unknownAnswersChangeNothing() {
        live.start(owner);
        hear(LIVE);
        hear(ENDED);
        for (var nothing : List.of(UNKNOWN, UNKNOWN, REFUSED)) {
            later(FIVE_MINUTES);
            var before = row();
            asks(nothing);
            assertThat(row()).isEqualTo(before).containsEntry("tiktok_off_count", 1);
        }
        assertThat(isLive()).isTrue();
        check = restarted();
        hear(ENDED);
        assertThat(isLive()).isFalse();
    }

    @Test void waitsFiveMinutesAfterNoAnswer() {
        live.start(owner);
        asks(UNKNOWN);
        asksNothing();
        live.ahead = Duration.ofSeconds(290);
        asksNothing();
        live.ahead = FIVE_MINUTES;
        asks(LIVE);
    }

    @Test void refusedStopsAskingForTheSession() {
        live.start(owner);
        asks(REFUSED);
        for (int hours : new int[] { 0, 1, 11 }) {
            live.ahead = Duration.ofHours(hours);
            asksNothing();
        }
        assertThat(isLive()).isTrue();
        live.stop(owner);
        live.ahead = Duration.ZERO;
        asksNothing();
        live.start(owner);
        asks(LIVE);
    }

    @Test void asksAtOnceThenEveryFiveMinutes() {
        asksNothing();
        live.start(owner);
        assertThat(live.dueCheck()).hasValueSatisfying(due -> assertThat(due.session()).isEqualTo(live.overview().startsAt()));
        asks(LIVE);
        assertThat(live.dueCheck()).isEmpty();
        checkedAgo("4 minutes 59 seconds");
        assertThat(live.dueCheck()).isEmpty();
        checkedAgo("5 minutes");
        asks(ENDED);
        assertThat(row()).containsEntry("tiktok_off_count", 1);
        checkedAgo("59 seconds");
        assertThat(live.dueCheck()).isEmpty();
        checkedAgo("60 seconds");
        assertThat(live.dueCheck()).isPresent();
        live.stop(owner);
        assertThat(live.dueCheck()).isEmpty();
    }

    /** With no room seen in the first hour, only the first off answer is followed by a quick second question. */
    @Test void goesBackToFiveMinutesAfterConfirming() {
        live.start(owner);
        hear(ENDED);
        hear(ENDED);
        checkedAgo("4 minutes 59 seconds");
        assertThat(live.dueCheck()).isEmpty();
        checkedAgo("5 minutes");
        assertThat(live.dueCheck()).isPresent();
    }

    @Test void aRestartKeepsTheMinuteBeforeConfirming() {
        live.start(owner);
        hear(LIVE);
        hear(ENDED);
        check = restarted();
        asksNothing();
        checkedAgo("60 seconds");
        asks(ENDED);
        assertThat(isLive()).isFalse();
    }

    @Test void extendsWhileStillLive() {
        live.start(owner);
        jdbc.update("update live_state set ends_at=clock_timestamp()+interval '16 minutes'");
        Object end = row().get("ends_at");
        hear(LIVE);
        assertThat(row()).containsEntry("ends_at", end);

        jdbc.update("update live_state set ends_at=clock_timestamp()+interval '14 minutes'");
        Instant soon = live.overview().endsAt();
        hear(LIVE);
        assertThat(live.overview().endsAt()).isEqualTo(soon.plus(Duration.ofHours(1)));
        assertThat(row()).containsEntry("extended", false);
        assertThat(actions()).containsExactly("START");

        jdbc.update("update live_state set starts_at=clock_timestamp()-interval '11 hours 50 minutes'");
        jdbc.update("update live_state set ends_at=starts_at+interval '12 hours'");
        end = row().get("ends_at");
        hear(LIVE);
        assertThat(row()).as("twelve hours is the most").containsEntry("ends_at", end);
        jdbc.update("update live_state set starts_at=starts_at-interval '11 minutes',ends_at=ends_at-interval '11 minutes'");
        assertThat(isLive()).isFalse();
        assertThat(live.overview().autoStoppedAt()).isNull();
    }

    @Test void anOffAnswerNeverExtends() {
        live.start(owner);
        hear(LIVE);
        jdbc.update("update live_state set ends_at=clock_timestamp()+interval '14 minutes'");
        Object end = row().get("ends_at");
        hear(ENDED);
        assertThat(row()).containsEntry("ends_at", end);
    }

    @Test void aLateAnswerDoesNotTouchTheNextSession() {
        live.start(owner);
        hear(LIVE);
        later(FIVE_MINUTES);
        Instant session = live.dueCheck().orElseThrow().session();
        live.stop(owner);
        var stopped = row();
        for (boolean on : new boolean[] { false, false, true }) live.recordTikTok(session, on);
        assertThat(row()).isEqualTo(stopped);

        live.start(owner);
        var next = row();
        for (boolean on : new boolean[] { false, false, true }) live.recordTikTok(session, on);
        assertThat(row()).isEqualTo(next);
        assertThat(isLive()).isTrue();
    }

    /** The row is read after the lock: read before it, the answer would end the session that began meanwhile. */
    @Test void anAnswerThatWaitedForTheLockLooksAgain() throws Exception {
        live.start(owner);
        hear(LIVE);
        hear(ENDED);
        Instant session = live.overview().startsAt();
        try (var pool = Executors.newSingleThreadExecutor()) {
            var waiting = new TransactionTemplate(transactions).execute(status -> {
                jdbc.queryForList("select id from live_state for update");
                var answer = pool.submit(() -> live.recordTikTok(session, false));
                await(() -> Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from pg_stat_activity"
                        + " where datname=current_database() and wait_event_type='Lock')", Boolean.class)));
                jdbc.update("update live_state set starts_at=clock_timestamp()");
                return answer;
            });
            waiting.get(20, TimeUnit.SECONDS);
        }
        assertThat(isLive()).isTrue();
        assertThat(row()).containsEntry("tiktok_off_count", 1).containsEntry("auto_stopped_at", null);
    }

    @Test void saysWhatTikTokSays() {
        assertThat(live.overview().tiktok()).isEqualTo("UNKNOWN");
        live.start(owner);
        assertThat(live.overview().tiktok()).isEqualTo("UNKNOWN");
        hear(ENDED);
        assertThat(live.overview().tiktok()).isEqualTo("NOT_SEEN");
        hear(LIVE);
        assertThat(live.overview().tiktok()).isEqualTo("LIVE");
        hear(ENDED);
        assertThat(live.overview().tiktok()).as("waiting for the second answer").isEqualTo("LIVE");
        assertThat(new Service(new Answers("")).overview().tiktok()).as("switched off").isEqualTo("UNKNOWN");

        checkedAgo("11 minutes 50 seconds");
        assertThat(live.overview().tiktok()).isEqualTo("LIVE");
        checkedAgo("12 minutes 1 second");
        assertThat(live.overview().tiktok()).isEqualTo("UNKNOWN");
        live.stop(owner);
        assertThat(live.overview().tiktok()).isEqualTo("UNKNOWN");
    }

    @Test void tellsForAnHourThatItStoppedByItself() {
        live.start(owner);
        assertThat(live.overview().autoStoppedAt()).isNull();
        for (var answer : List.of(LIVE, ENDED, ENDED)) hear(answer);
        Instant stopped = jdbc.queryForObject("select auto_stopped_at from live_state", java.sql.Timestamp.class).toInstant();
        assertThat(live.overview().autoStoppedAt()).isEqualTo(stopped);
        assertThat(live.stop(owner).autoStoppedAt()).as("nothing left to stop").isEqualTo(stopped);
        jdbc.update("update live_state set auto_stopped_at=clock_timestamp()-interval '59 minutes'");
        assertThat(live.overview().autoStoppedAt()).isNotNull();
        jdbc.update("update live_state set auto_stopped_at=clock_timestamp()-interval '61 minutes'");
        assertThat(live.overview().autoStoppedAt()).isNull();

        jdbc.update("update live_state set auto_stopped_at=clock_timestamp()");
        assertThat(live.start(owner).autoStoppedAt()).isNull();
        assertThat(live.stop(owner).autoStoppedAt()).isNull();
    }

    /** Runs on the service of the application, so that a transaction or a lock held during the call would block the owner. */
    @Test void aHangingCallHoldsNothingUp() throws Exception {
        contextLive.start(owner);
        var asking = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        tiktok.during = () -> {
            asking.countDown();
            hold(release);
        };
        tiktok.next.addAll(List.of(ENDED, LIVE));
        check.stop();
        check = new LiveTikTokCheck(tiktok, contextLive);

        long begun = System.nanoTime();
        check.tick();
        assertThat(Duration.ofNanos(System.nanoTime() - begun)).isLessThan(Duration.ofSeconds(1));
        assertThat(asking.await(5, TimeUnit.SECONDS)).isTrue();
        check.tick();
        assertThat(contextLive.stop(owner).live()).isFalse();
        assertThat(contextLive.start(owner).live()).isTrue();
        assertThat(tiktok.asked).hasValue(1);

        release.countDown();
        await(() -> {
            check.tick();
            return row().get("tiktok_seen_at") != null;
        });
        assertThat(tiktok.asked).hasValue(2);
        assertThat(row()).as("the late answer was about the session before").containsEntry("tiktok_off_count", 0);
    }

    /** The other tests call the check themselves, so none of them would miss the schedule. */
    @Test void isLookedAtEveryFifteenSeconds() throws Exception {
        assertThat(LiveTikTokCheck.class.getDeclaredMethod("tick").getAnnotation(Scheduled.class))
            .isNotNull()
            .returns(15_000L, Scheduled::fixedDelay)
            .returns(TimeUnit.MILLISECONDS, Scheduled::timeUnit);
    }

    @Test void aFailureDoesNotEndTheSchedule() {
        live.start(owner);
        live.away = true;
        check.tick();
        await(() -> live.looked.get() == 1);
        live.away = false;
        tiktok.next.add(LIVE);
        await(() -> {
            check.tick();
            return row().get("tiktok_seen_at") != null;
        });
        assertThat(live.lookedOn.isVirtual()).as("the scheduler thread does not read the database").isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = { "", "@tiemthu" })
    void aTickWithoutAUsableUserDoesNothing(String user) {
        live.start(owner);
        var off = new Answers(user);
        var unused = new Service(off);
        var offCheck = new LiveTikTokCheck(off, unused);
        offCheck.tick();
        LockSupport.parkNanos(Duration.ofMillis(200).toNanos());
        offCheck.stop();
        assertThat(unused.looked).hasValue(0);
        assertThat(off.asked).hasValue(0);
    }

    /** Five minutes later TikTok is asked again and says this. */
    private void hear(Answer answer) {
        later(FIVE_MINUTES);
        asks(answer);
    }

    private void later(Duration time) {
        live.ahead = live.ahead.plus(time);
        jdbc.update("update live_state set tiktok_checked_at=tiktok_checked_at-make_interval(secs=>?)", time.toSeconds());
    }

    private void asks(Answer answer) {
        int before = tiktok.asked.get();
        tiktok.next.add(answer);
        check.run();
        assertThat(tiktok.asked).hasValue(before + 1);
    }

    private void asksNothing() {
        int before = tiktok.asked.get();
        check.run();
        assertThat(tiktok.asked).hasValue(before);
    }

    private LiveTikTokCheck restarted() {
        check.stop();
        return new LiveTikTokCheck(tiktok, live);
    }

    private boolean isLive() {
        return live.overview().live();
    }

    private void startedAgo(String interval) {
        jdbc.update("update live_state set starts_at=clock_timestamp()-cast(? as interval)", interval);
    }

    private void checkedAgo(String interval) {
        jdbc.update("update live_state set tiktok_checked_at=clock_timestamp()-cast(? as interval)", interval);
    }

    private Map<String, Object> row() {
        return jdbc.queryForMap("select * from live_state");
    }

    private List<String> actions() {
        return jdbc.queryForList("select action from audit_event where target_type='LIVE' order by id", String.class);
    }

    private static void await(BooleanSupplier condition) {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (!condition.getAsBoolean()) {
            assertThat(System.nanoTime()).isLessThan(deadline);
            LockSupport.parkNanos(Duration.ofMillis(20).toNanos());
        }
    }

    private static void hold(CountDownLatch release) {
        try {
            release.await(20, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Gives the queued answers; a question nobody expected fails on the empty queue. */
    private static class Answers extends TikTokLive {
        final Queue<Answer> next = new ConcurrentLinkedQueue<>();
        final AtomicInteger asked = new AtomicInteger();
        volatile Runnable during = () -> {};

        Answers(String user) {
            super(URI.create("http://127.0.0.1:1"), Duration.ofSeconds(1), user, new ObjectMapper());
        }

        @Override Answer ask() {
            asked.incrementAndGet();
            during.run();
            return next.remove();
        }
    }

    /** The real service, whose clock for the questions can run ahead and whose database can be away. */
    private class Service extends LiveService {
        final AtomicInteger looked = new AtomicInteger();
        volatile Duration ahead = Duration.ZERO;
        volatile boolean away;
        volatile Thread lookedOn;

        Service(TikTokLive tiktok) {
            super(jdbc, audit, LiveTikTokTest.this.transactions, new StaticListableBeanFactory().getBeanProvider(HeroBannerMedia.class), tiktok);
        }

        @Override Optional<Check> dueCheck() {
            lookedOn = Thread.currentThread();
            looked.incrementAndGet();
            if (away) throw new DataAccessResourceFailureException("away");
            return super.dueCheck().map(due -> new Check(due.session(), due.now().plus(ahead)));
        }
    }
}
