package vn.memay.catalogue;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;

/** The customer feedback photos of the home page: which ones, in what order, and which are hidden. */
@Service
public class HomeFeedbackService {
    private static final int MAX_PHOTOS = 20;
    private static final int MAX_ALT = 300;
    private static final String DEFAULT_ALT = "Feedback của khách Mẹ Mây";

    public record Photo(String id, String alt, String src, String srcset, int width, int height) {}
    public record AdminPhoto(String id, String alt, boolean visible, String previewUrl, int width, int height) {}
    public record Config(long version, List<AdminPhoto> items) {}
    public record Item(UUID id, String alt, Boolean visible) {}
    public record Update(Long version, List<Item> items) {}

    private record Saved(UUID id, String alt, boolean visible, int width, int height, int smallWidth) {
        Item item() {
            return new Item(id, alt, visible);
        }

        AdminPhoto admin() {
            return new AdminPhoto(id.toString(), alt, visible, "/api/v1/admin/home-feedback/uploads/" + id + "/content", width, height);
        }

        /** The sizes are named after the longest side, so srcset needs the real widths; a small original has only one. */
        Photo shown() {
            String path = "/api/v1/home-feedback/" + id + "/content";
            String large = path + "?size=1600&format=webp";
            String small = smallWidth == width ? "" : path + "?size=800&format=webp " + smallWidth + "w, ";
            return new Photo(id.toString(), alt, large, small + large + " " + width + "w", width, height);
        }
    }

    private record State(long version, List<Saved> photos) {
        Config config() {
            return new Config(version, photos.stream().map(Saved::admin).toList());
        }
    }

    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public HomeFeedbackService(JdbcTemplate jdbc, AuditService audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public Config get(AdminUser actor) {
        owner(actor);
        return current().config();
    }

    @Transactional(readOnly = true)
    public List<Photo> published() {
        return current().photos().stream().filter(Saved::visible).map(Saved::shown).toList();
    }

    @Transactional
    public Config save(AdminUser actor, Update request) {
        owner(actor);
        if (jdbc.queryForList("select id from admin_user where id=? and active=true and role='OWNER' for share", Long.class, actor.getId()).isEmpty())
            throw new AdminApiException(403, "forbidden");
        long version = jdbc.queryForObject("select version from home_feedback_config where id=1 for update", Long.class);
        if (request == null || request.version() == null || request.version() < 0)
            throw AdminApiException.field("version", "Missing version");
        if (request.version() != version)
            throw AdminApiException.conflict(version);
        List<Item> next = checked(request.items());
        for (UUID id : next.stream().map(Item::id).sorted().toList())
            lockUsable(actor, id);

        State before = current();
        List<Item> old = before.photos().stream().map(Saved::item).toList();
        if (old.equals(next))
            return before.config();
        // The next cleanup deletes the files of what is left out: a customer may have asked for it.
        jdbc.update("update hero_banner_upload set expires_at=clock_timestamp() where media_id in(select media_id from home_feedback_item)");
        jdbc.update("delete from home_feedback_item");
        for (int i = 0; i < next.size(); i++) {
            Item item = next.get(i);
            jdbc.update("insert into home_feedback_item(position,media_id,alt,visible) values(?,?,?,?)", i, item.id(), item.alt(), item.visible());
            jdbc.update("update hero_banner_upload set published_at=coalesce(published_at,clock_timestamp()),expires_at='infinity' where media_id=?", item.id());
        }
        jdbc.update("update home_feedback_config set version=version+1 where id=1");
        Config result = current().config();
        // The audit event also empties the public cache, so the home page shows the new list.
        audit.record(actor, "HOME_FEEDBACK", 1, "UPDATE", Map.of("items", old), Map.of("items", next), result.version());
        return result;
    }

    private static List<Item> checked(List<Item> items) {
        if (items == null || items.size() > MAX_PHOTOS)
            throw AdminApiException.field("items", "Maximum " + MAX_PHOTOS + " photos");
        var ids = new LinkedHashSet<UUID>();
        var checked = new ArrayList<Item>();
        for (Item item : items) {
            if (item == null || item.id() == null || item.visible() == null || !ids.add(item.id()))
                throw AdminApiException.field("items", "Invalid or duplicate photo");
            String alt = item.alt() == null ? "" : item.alt().strip();
            if (alt.length() > MAX_ALT)
                throw AdminApiException.field("items", "Description exceeds " + MAX_ALT + " characters");
            checked.add(new Item(item.id(), alt.isEmpty() ? DEFAULT_ALT : alt, item.visible()));
        }
        return checked;
    }

    /** A processed photo that this owner uploaded, or that is already in the list whoever uploaded it. */
    private void lockUsable(AdminUser actor, UUID id) {
        var rows = jdbc.queryForList("""
                select u.media_id from hero_banner_upload u join image_job j on j.id=u.job_id
                where u.media_id=? and u.purpose='FEEDBACK' and j.status='READY' and u.expires_at>clock_timestamp()
                  and (u.owner_id=? or exists(select 1 from home_feedback_item i where i.media_id=u.media_id))
                for update of u
                """, UUID.class, id, actor.getId());
        if (rows.isEmpty())
            throw new AdminApiException(409, "feedback_not_available");
    }

    /** One statement, so a reader never sees an old version with new photos. */
    private State current() {
        return jdbc.query("""
                select c.version,f.* from home_feedback_config c left join (
                  select i.position,i.media_id,i.alt,i.visible,large.width,large.height,small.width small_width
                  from home_feedback_item i
                  join hero_banner_upload u using(media_id)
                  join image_variant large on large.generation_id=u.generation_id and large.name='1600' and large.mime='image/webp'
                  join image_variant small on small.generation_id=u.generation_id and small.name='800' and small.mime='image/webp'
                ) f on true where c.id=1 order by f.position
                """, rows -> {
            long version = 0;
            var photos = new ArrayList<Saved>();
            while (rows.next()) {
                version = rows.getLong("version");
                UUID id = rows.getObject("media_id", UUID.class);
                if (id != null)
                    photos.add(new Saved(id, rows.getString("alt"), rows.getBoolean("visible"), rows.getInt("width"),
                            rows.getInt("height"), rows.getInt("small_width")));
            }
            return new State(version, List.copyOf(photos));
        });
    }

    private static void owner(AdminUser actor) {
        if (actor == null || actor.getRole() != AdminUser.Role.OWNER || !actor.isActive())
            throw new AdminApiException(403, "forbidden");
    }
}
