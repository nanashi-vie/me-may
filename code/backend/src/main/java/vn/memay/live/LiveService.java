package vn.memay.live;

import java.io.InputStream;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import vn.memay.media.HeroBannerMedia;
import static vn.memay.live.LiveDtos.*;

/**
 * The live session of the home page and its clips. Every write locks the live_state row first, then the owner's admin_user row.
 * All times come from the database, read in a statement after the lock: a time read before it could show a session as running
 * that ended while waiting.
 */
@Service
public class LiveService {
    private static final Duration SESSION = Duration.ofHours(3);
    private static final Duration EXTENSION = Duration.ofHours(1);
    private static final Duration LONGEST_SESSION = Duration.ofHours(12);
    private static final int CLIP_LIMIT = 5;

    private static final String FROM_READY = " from live_clip c join hero_banner_upload u on u.media_id=c.media_id"
            + " join image_job j on j.id=u.job_id where j.status='READY' ";
    private static final String READY_CLIP = "select c.media_id" + FROM_READY;
    /** Of the ready clips the one visitors see: the drawn one while it is there, else the oldest. */
    private static final String SHOWN = "order by (c.media_id is not distinct from s.clip_id) desc,c.created_at,c.media_id limit 1";
    private static final String RUNNING = "s.starts_at<=t.db_now and t.db_now<s.ends_at";
    /** clip_id is the clip in use, and has_sound is about that same clip. */
    private static final String STATE = "select t.db_now,s.starts_at,s.ends_at," + RUNNING + " live,shown.media_id clip_id,shown.has_sound"
            + " from live_state s cross join (select clock_timestamp() db_now) t"
            + " left join lateral (select c.media_id,c.has_sound" + FROM_READY + "and " + RUNNING + " " + SHOWN + ") shown on true where s.id=1";
    /**
     * Draws any ready clip, the one the last session showed only when there is no other. That one is not always stored: a session
     * without a drawn clip shows the oldest. Here s is still the last session, and the inner query has its own c, u and j.
     */
    private static final String START = "update live_state s set starts_at=?,ends_at=?,updated_at=?,clip_id=("
            + READY_CLIP + "order by (c.media_id is not distinct from (" + READY_CLIP + "and c.created_at<s.ends_at " + SHOWN
            + ")),random() limit 1) where s.id=1";

    private record State(Instant now, Instant startsAt, Instant endsAt, boolean live, UUID clipId, boolean clipSound) {
        boolean canExtend() {
            return live && !endsAt.plus(EXTENSION).isAfter(startsAt.plus(LONGEST_SESSION));
        }
    }

    private static final RowMapper<State> STATE_ROW = (r, i) -> new State(instant(r, "db_now"), instant(r, "starts_at"), instant(r, "ends_at"),
            r.getBoolean("live"), r.getObject("clip_id", UUID.class), r.getBoolean("has_sound"));
    private static final RowMapper<AdminClip> CLIP_ROW = (r, i) -> {
        String id = r.getString("media_id");
        String status = switch (r.getString("status")) {
            case "READY" -> "READY";
            case "FAILED", "CANCELLED" -> "FAILED";
            default -> "PROCESSING";
        };
        String files = status.equals("READY") ? "/api/v1/admin/live/clips/" + id : null;
        return new AdminClip(UUID.fromString(id), status, status.equals("FAILED") ? r.getString("error_code") : null,
                files == null ? null : files + "/video", files == null ? null : files + "/poster", r.getBoolean("has_sound"));
    };

    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final TransactionTemplate transactions;
    private final ObjectProvider<HeroBannerMedia> media;

    public LiveService(JdbcTemplate jdbc, AuditService audit, PlatformTransactionManager transactions, ObjectProvider<HeroBannerMedia> media) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.transactions = new TransactionTemplate(transactions);
        this.media = media;
    }

    /** What visitors see. One statement, since every open home page asks each minute. */
    public PublicLive current() {
        var state = state();
        if (!state.live()) return new PublicLive(false, state.now(), null, null, null);
        String files = "/api/v1/live/clips/" + state.clipId();
        return new PublicLive(true, state.now(), state.startsAt(), state.endsAt(),
                state.clipId() == null ? null : new Clip(files + "/video", files + "/poster", state.clipSound()));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public AdminLive overview() {
        return view();
    }

    /** Starting a running session changes nothing: the second click or device gets the session that is there. */
    @Transactional
    public AdminLive start(AdminUser actor) {
        var before = lockedState(actor);
        if (before.live()) return view();
        jdbc.update(START, Timestamp.from(before.now()), Timestamp.from(before.now().plus(SESSION)), Timestamp.from(before.now()));
        return changed(actor, "START", before);
    }

    @Transactional
    public AdminLive extend(AdminUser actor) {
        var before = lockedState(actor);
        if (!before.live()) throw new AdminApiException(409, "live_not_running");
        if (!before.canExtend()) throw new AdminApiException(409, "live_hours_limit");
        setEnd(before.endsAt().plus(EXTENSION), before.now());
        return changed(actor, "EXTEND", before);
    }

    /** Keeps clip_id, so that the next session can draw another clip. */
    @Transactional
    public AdminLive stop(AdminUser actor) {
        var before = lockedState(actor);
        if (!before.live()) return view();
        setEnd(before.now(), before.now());
        return changed(actor, "STOP", before);
    }

    /** Not transactional: the body arrives at the speed of the owner's network, and a lock held meanwhile would block the live button. */
    public AdminLive addClip(AdminUser actor, UUID requestKey, InputStream body) {
        var store = media();
        var staged = store.stageLive(actor, body);
        return transactions.execute(status -> {
            store.discardUnlessCommitted(staged);
            lock();
            var before = clipIds();
            UUID id = store.registerLive(actor, requestKey, staged);
            // A request sent again returns the clip it already added, even when the list is full.
            if (jdbc.update("insert into live_clip(media_id) values(?) on conflict do nothing", id) == 1) {
                if (before.size() >= CLIP_LIMIT) throw new AdminApiException(409, "live_clip_limit");
                recordClips(actor, "CLIP_ADD", before);
            }
            return view();
        });
    }

    @Transactional
    public AdminLive deleteClip(AdminUser actor, UUID id) {
        var store = media();
        lock();
        requireOwner(actor);
        var before = clipIds();
        if (jdbc.update("delete from live_clip where media_id=?", id) == 0) throw new AdminApiException(404, "live_clip_not_found");
        store.retireLive(id);
        recordClips(actor, "CLIP_DELETE", before);
        return view();
    }

    public HeroBannerMedia.Content content(UUID id, boolean video) {
        return media().liveContent(id, video);
    }

    private HeroBannerMedia media() {
        var available = media.getIfAvailable();
        if (available == null) throw new AdminApiException(503, "local_media_unavailable");
        return available;
    }

    private void lock() {
        jdbc.queryForObject("select id from live_state where id=1 for update", Integer.class);
    }

    private void requireOwner(AdminUser actor) {
        if (jdbc.queryForList("select id from admin_user where id=? and active=true and role='OWNER' for share", actor.getId()).isEmpty())
            throw new AdminApiException(403, "forbidden");
    }

    private State lockedState(AdminUser actor) {
        lock();
        requireOwner(actor);
        return state();
    }

    private State state() {
        return jdbc.queryForObject(STATE, STATE_ROW);
    }

    private void setEnd(Instant endsAt, Instant now) {
        jdbc.update("update live_state set ends_at=?,updated_at=? where id=1", Timestamp.from(endsAt), Timestamp.from(now));
    }

    private AdminLive changed(AdminUser actor, String action, State before) {
        audit.record(actor, "LIVE", 1, action, times(before), times(state()), 0);
        return view();
    }

    private void recordClips(AdminUser actor, String action, List<String> before) {
        audit.record(actor, "LIVE", 1, action, Map.of("mediaIds", before), Map.of("mediaIds", clipIds()), 0);
    }

    private AdminLive view() {
        var state = state();
        var clips = jdbc.query("select c.media_id,c.has_sound,j.status,j.error_code from live_clip c join hero_banner_upload u on u.media_id=c.media_id"
                + " join image_job j on j.id=u.job_id order by c.created_at,c.media_id", CLIP_ROW);
        return new AdminLive(state.live(), state.now(), state.live() ? state.startsAt() : null, state.live() ? state.endsAt() : null,
                state.canExtend(), state.clipId(), clips);
    }

    private List<String> clipIds() {
        return jdbc.queryForList("select cast(media_id as text) from live_clip order by created_at,media_id", String.class);
    }

    private static Map<String, Object> times(State state) {
        var times = new LinkedHashMap<String, Object>();
        times.put("startsAt", state.startsAt());
        times.put("endsAt", state.endsAt());
        return times;
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        var value = row.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }
}
