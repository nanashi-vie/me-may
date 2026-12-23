package vn.memay.quicknote;

import java.sql.Timestamp;
import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import static vn.memay.quicknote.QuickNoteDtos.*;

/** Short-lived notes of the admin sidebar. No audit: AuditService also refreshes the public cache, which notes never touch. */
@Service
public class QuickNoteService {
    static final int LIMIT = 50;
    static final Duration UNDO_KEPT = Duration.ofMinutes(10);
    private static final Set<Integer> TTL_HOURS = Set.of(12, 24, 72, 168);
    private static final String SELECT = "select n.*,case when c.deleted_at is null then c.id end live_customer_id"
            + " from quick_note n left join customer c on c.id=n.customer_id ";
    private static final RowMapper<Note> NOTE = (r, i) -> new Note(r.getString("id"), r.getString("note_text"),
            r.getString("mention_label") == null ? null : new Mention(r.getString("live_customer_id"), r.getString("mention_label")),
            r.getTimestamp("expires_at").toInstant(), r.getTimestamp("content_updated_at").toInstant(), r.getLong("version"));

    private record Content(String text, Long customerId, String label) {}

    private final JdbcTemplate jdbc;
    private final Clock clock;

    public QuickNoteService(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Listing list() {
        var now = clock.instant();
        return new Listing(now, jdbc.query(SELECT + "where n.done_at is null and n.expires_at>? order by n.content_updated_at desc,n.id desc",
                NOTE, Timestamp.from(now)));
    }

    @Transactional
    public Note create(CreateRequest r, AdminUser actor) {
        requireOwner(actor);
        var content = content(r.text(), r.mention(), null);
        var now = clock.instant();
        var expires = deadline(r.ttlHours(), now);
        requireRoom(now);
        long id = jdbc.queryForObject("insert into quick_note(note_text,customer_id,mention_label,expires_at,content_updated_at,created_by,created_at,updated_at)"
                + " values(?,?,?,?,?,?,?,?) returning id", Long.class, content.text(), content.customerId(), content.label(), Timestamp.from(expires),
                Timestamp.from(now), actor.getId(), Timestamp.from(now), Timestamp.from(now));
        return note(id);
    }

    @Transactional
    public Note update(long id, UpdateRequest r, AdminUser actor) {
        requireOwner(actor);
        requireVersion(r.version());
        var now = clock.instant();
        var row = locked(id, now);
        if (row.get("done_at") != null) throw new AdminApiException(404, "not_found");
        checkVersion(row, r.version());
        var before = new Content((String) row.get("note_text"), (Long) row.get("customer_id"), (String) row.get("mention_label"));
        var after = content(r.text(), r.mention(), before);
        var expires = r.ttlHours() == null ? (Timestamp) row.get("expires_at") : Timestamp.from(deadline(r.ttlHours(), now));
        var changed = before.equals(after) ? (Timestamp) row.get("content_updated_at") : Timestamp.from(now);
        jdbc.update("update quick_note set note_text=?,customer_id=?,mention_label=?,expires_at=?,content_updated_at=?,version=version+1,updated_at=? where id=?",
                after.text(), after.customerId(), after.label(), expires, changed, Timestamp.from(now), id);
        return note(id);
    }

    /** Finishing hides the note at once; the row stays a few minutes so it can be brought back. */
    @Transactional
    public Note done(long id, DoneRequest r, AdminUser actor) {
        requireOwner(actor);
        requireVersion(r.version());
        if (r.done() == null) throw new AdminApiException(400, "invalid_request");
        var now = clock.instant();
        var row = locked(id, now);
        // Another device got there first.
        if (r.done() == (row.get("done_at") != null)) return note(id);
        checkVersion(row, r.version());
        if (!r.done()) requireRoom(now);
        jdbc.update("update quick_note set done_at=?,version=version+1,updated_at=? where id=?",
                r.done() ? Timestamp.from(now) : null, Timestamp.from(now), id);
        return note(id);
    }

    @Transactional
    public int purge(Instant now) {
        return jdbc.update("delete from quick_note where expires_at<=? or done_at<=?", Timestamp.from(now), Timestamp.from(now.minus(UNDO_KEPT)));
    }

    private Note note(long id) {
        return jdbc.queryForObject(SELECT + "where n.id=?", NOTE, id);
    }

    private Map<String, Object> locked(long id, Instant now) {
        var rows = jdbc.queryForList("select * from quick_note where id=? and expires_at>? for update", id, Timestamp.from(now));
        if (rows.isEmpty()) throw new AdminApiException(404, "not_found");
        return rows.getFirst();
    }

    private Content content(String text, MentionWrite mention, Content before) {
        String words = clean(text);
        if (words.isEmpty() || words.length() > 200) throw AdminApiException.field("text", "Nhập nội dung từ 1 đến 200 ký tự");
        if (mention == null) return new Content(words, null, null);
        String label = clean(mention.label());
        if (label.isEmpty() || label.length() > 150 || label.startsWith("@") || !words.contains("@" + label)) throw badMention();
        Long customer = customerId(mention.customerId());
        // The same tag stays as it is, so a note can still be edited after its customer is gone.
        if (before != null && label.equals(before.label()) && (customer == null || customer.equals(before.customerId())))
            return new Content(words, before.customerId(), label);
        if (customer == null || jdbc.queryForList("select id from customer where id=? and deleted_at is null for share", customer).isEmpty())
            throw badMention();
        return new Content(words, customer, label);
    }

    private static Long customerId(String value) {
        if (value == null) return null;
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException e) {
            throw badMention();
        }
    }

    private static AdminApiException badMention() {
        return AdminApiException.field("mention", "Khách được tag không còn hoặc không khớp nội dung");
    }

    /** macOS may send accents as separate characters; both sides of a tag must be written the same way. */
    private static String clean(String value) {
        return Normalizer.normalize(Objects.requireNonNullElse(value, "").replace("\r\n", "\n"), Normalizer.Form.NFC).strip();
    }

    private static Instant deadline(Integer ttlHours, Instant now) {
        if (ttlHours == null || !TTL_HOURS.contains(ttlHours)) throw AdminApiException.field("ttlHours", "Chọn hạn tự xóa");
        return now.plus(Duration.ofHours(ttlHours));
    }

    /** One at a time, since two devices saving together would both count the notes before either is there. */
    private void requireRoom(Instant now) {
        jdbc.execute("select pg_advisory_xact_lock(hashtext('memay.quick-notes.limit'))");
        if (jdbc.queryForObject("select count(*) from quick_note where done_at is null and expires_at>?", Integer.class, Timestamp.from(now)) >= LIMIT)
            throw new AdminApiException(409, "quick_note_limit");
    }

    private static void requireVersion(Long version) {
        if (version == null || version < 0) throw new AdminApiException(400, "invalid_request");
    }

    private static void checkVersion(Map<String, Object> row, long expected) {
        long actual = ((Number) row.get("version")).longValue();
        if (actual != expected) throw AdminApiException.conflict(actual);
    }

    private void requireOwner(AdminUser actor) {
        if (jdbc.queryForList("select id from admin_user where id=? and active=true and role='OWNER' for share", actor.getId()).isEmpty())
            throw new AdminApiException(403, "forbidden");
    }
}
