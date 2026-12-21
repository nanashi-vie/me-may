package vn.memay.taxonomy;

import jakarta.persistence.EntityManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.Normalizer;
import java.time.Clock;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookAccess;
import vn.memay.common.AdminApiException;
import vn.memay.taxonomy.TopicDtos.*;

@Service
public class TopicService {
    private static final Pattern SLUG_PATTERN = Pattern.compile("[a-z0-9]+(-[a-z0-9]+)*");
    private static final int MAX_BATCH_CODES = 200;

    private final TopicRepository topics;
    private final BookAccess access;
    private final AuditService audit;
    private final EntityManager em;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public TopicService(TopicRepository topics, BookAccess access, AuditService audit, EntityManager em,
            JdbcTemplate jdbc, Clock clock) {
        this.topics = topics;
        this.access = access;
        this.audit = audit;
        this.em = em;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    private static final String SELECT_DTO = """
            SELECT t.id, t.name, t.slug, t.description, t.cover_book_copy_id,
                   cb.book_code AS cover_book_code, cb.title AS cover_book_title,
                   EXISTS(SELECT 1 FROM book_media m WHERE m.book_copy_id = cb.id AND m.role = 'FRONT' AND m.state = 'ACTIVE') AS cover_has_front,
                   t.sort_order, t.active, t.featured_on_home, t.version, t.created_at, t.updated_at,
                   COUNT(DISTINCT CASE WHEN b.id IS NOT NULL THEN l.id END) AS book_count,
                   COUNT(DISTINCT CASE WHEN b.id IS NOT NULL AND l.publication_status = 'PUBLISHED' THEN l.id END) AS published_book_count
            FROM topic t
            LEFT JOIN book_copy cb ON cb.id = t.cover_book_copy_id AND cb.deleted_at IS NULL
            LEFT JOIN listing_topic lt ON lt.topic_id = t.id
            LEFT JOIN listing l ON l.id = lt.listing_id
            LEFT JOIN book_copy b ON b.id = l.book_copy_id AND b.deleted_at IS NULL
            """;

    @Transactional(readOnly = true)
    public List<TopicDto> list(AdminUser actor) {
        List<RawTopicRow> rows = jdbc.query(
                SELECT_DTO + " GROUP BY t.id, cb.id ORDER BY t.sort_order ASC, t.id ASC",
                this::mapRawRow);
        if (rows.isEmpty()) return List.of();
        Map<Long, Long> homeCovers = resolveHomeCoverBookCopyIds(rows.stream().map(RawTopicRow::id).toList());
        return rows.stream().map(row -> toDto(row, homeCovers.get(row.id()))).toList();
    }

    @Transactional
    public TopicDto create(AdminUser actor, TopicCreate req) {
        access.requireOwner(actor);
        String name = trimRequired(req.name(), "name", "Nhập tên chủ đề", 100);
        String slug = resolveSlug(req.slug(), name, null);
        String description = trimNullable(req.description(), "description", 500);
        if (topics.existsByNameIgnoreCase(name))
            throw new AdminApiException(409, "name_conflict");
        if (topics.existsBySlug(slug))
            throw new AdminApiException(409, "slug_conflict");
        Long coverBookCopyId = resolveCoverBookCopyId(req.coverBookCode());
        int sortOrder = req.sortOrder() != null
                ? req.sortOrder()
                : Objects.requireNonNullElse(
                        jdbc.queryForObject("SELECT COALESCE(MAX(sort_order), -1) + 1 FROM topic", Integer.class),
                        0);

        var t = new Topic();
        t.name = name;
        t.slug = slug;
        t.description = description;
        t.coverBookCopyId = coverBookCopyId;
        t.sortOrder = sortOrder;
        t.active = req.active();
        t.featuredOnHome = req.featuredOnHome();
        t.createdAt = clock.instant();
        t.updatedAt = t.createdAt;
        topics.saveAndFlush(t);

        TopicDto result = findDto(t.id);
        audit.record(actor, "TOPIC", t.id, "CREATE", Map.of(), audit.snapshot(result), t.version);
        return result;
    }

    @Transactional
    public TopicDto update(long id, long version, AdminUser actor, TopicUpdate req) {
        access.requireOwner(actor);
        var t = topics.findById(id).orElseThrow(() -> new AdminApiException(404, "not_found"));
        if (!Objects.equals(t.version, version))
            throw AdminApiException.conflict(t.version);

        String name = trimRequired(req.name(), "name", "Nhập tên chủ đề", 100);
        String slug = resolveSlug(req.slug(), name, t.slug);
        String description = trimNullable(req.description(), "description", 500);
        if (topics.existsByNameIgnoreCaseAndIdNot(name, id))
            throw new AdminApiException(409, "name_conflict");
        if (topics.existsBySlugAndIdNot(slug, id))
            throw new AdminApiException(409, "slug_conflict");
        Long coverBookCopyId = resolveCoverBookCopyId(req.coverBookCode());
        int sortOrder = req.sortOrder() != null ? req.sortOrder() : t.sortOrder;

        TopicDto before = findDto(id);
        if (Objects.equals(t.name, name)
                && Objects.equals(t.slug, slug)
                && Objects.equals(t.description, description)
                && Objects.equals(t.coverBookCopyId, coverBookCopyId)
                && Objects.equals(t.sortOrder, sortOrder)
                && Objects.equals(t.active, req.active())
                && Objects.equals(t.featuredOnHome, req.featuredOnHome())) {
            return before;
        }

        String oldSlug = t.slug;
        t.name = name;
        t.slug = slug;
        t.description = description;
        t.coverBookCopyId = coverBookCopyId;
        t.sortOrder = sortOrder;
        t.active = req.active();
        t.featuredOnHome = req.featuredOnHome();
        t.updatedAt = clock.instant();
        em.flush();

        if (!Objects.equals(oldSlug, slug)) {
            jdbc.update("UPDATE home_featured_item SET shelf_key = ? WHERE shelf_key = ?",
                    "TOPIC:" + slug, "TOPIC:" + oldSlug);
        }

        TopicDto result = findDto(id);
        audit.record(actor, "TOPIC", id, "UPDATE", audit.snapshot(before), audit.snapshot(result), t.version);
        return result;
    }

    @Transactional
    public List<TopicDto> reorder(AdminUser actor, TopicReorderRequest req) {
        access.requireOwner(actor);
        if (req == null || req.orderedIds() == null || req.orderedIds().isEmpty()) {
            throw AdminApiException.field("orderedIds", "Danh sách thứ tự chủ đề không hợp lệ");
        }
        var deduped = new LinkedHashSet<Long>();
        for (Long id : req.orderedIds()) {
            if (id == null) {
                throw AdminApiException.field("orderedIds", "Danh sách thứ tự chủ đề không hợp lệ");
            }
            if (!deduped.add(id)) {
                throw AdminApiException.field("orderedIds", "Danh sách chủ đề bị trùng lặp");
            }
        }

        record OrderRow(long id, int sortOrder) {}
        List<OrderRow> existing = jdbc.query(
                "SELECT id, sort_order FROM topic ORDER BY sort_order ASC, id ASC",
                (r, n) -> new OrderRow(r.getLong("id"), r.getInt("sort_order")));
        Map<Long, Integer> existingSortById = new HashMap<>(existing.size());
        List<Long> beforeIds = new ArrayList<>(existing.size());
        for (OrderRow row : existing) {
            existingSortById.put(row.id(), row.sortOrder());
            beforeIds.add(row.id());
        }

        for (Long id : deduped) {
            if (!existingSortById.containsKey(id)) {
                throw AdminApiException.field("orderedIds", "Có chủ đề không tồn tại: " + id);
            }
        }

        List<Long> finalIds = new ArrayList<>(existing.size());
        finalIds.addAll(deduped);
        for (Long id : beforeIds) {
            if (!deduped.contains(id)) {
                finalIds.add(id);
            }
        }

        var now = java.sql.Timestamp.from(clock.instant());
        boolean changed = false;
        for (int i = 0; i < finalIds.size(); i++) {
            long id = finalIds.get(i);
            if (!Objects.equals(existingSortById.get(id), i)) {
                jdbc.update("UPDATE topic SET sort_order = ?, version = version + 1, updated_at = ? WHERE id = ?",
                        i, now, id);
                changed = true;
            }
        }
        if (changed) {
            audit.record(actor, "TOPIC", 0L, "REORDER",
                    Map.of("topicIds", beforeIds),
                    Map.of("topicIds", finalIds),
                    0L);
        }
        return list(actor);
    }

    @Transactional
    public void delete(long id, AdminUser actor) {
        access.requireOwner(actor);
        var t = topics.findById(id).orElseThrow(() -> new AdminApiException(404, "not_found"));
        TopicDto before = findDto(id);
        jdbc.update("DELETE FROM home_featured_item WHERE shelf_key = ?", "TOPIC:" + t.slug);
        // Combos lose the topic the same way books do (listing_topic cascades).
        jdbc.update("DELETE FROM combo_topic WHERE topic_id = ?", id);
        topics.delete(t);
        em.flush();
        audit.record(actor, "TOPIC", id, "DELETE", audit.snapshot(before), Map.of(), t.version);
    }

    @Transactional
    public BatchBooksResult batchBooks(long id, AdminUser actor, BatchBooksRequest req) {
        access.requireOwner(actor);
        var t = topics.findById(id).orElseThrow(() -> new AdminApiException(404, "not_found"));
        String action = req.action() == null ? "" : req.action().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ADD", "REMOVE").contains(action))
            throw AdminApiException.field("action", "Chọn ADD hoặc REMOVE");

        var ordered = new LinkedHashSet<String>();
        if (req.codes() != null) {
            for (String raw : req.codes()) {
                if (raw == null) continue;
                String trimmed = raw.trim().toUpperCase(Locale.ROOT);
                if (!trimmed.isEmpty()) ordered.add(trimmed);
            }
        }
        if (ordered.isEmpty() || ordered.size() > MAX_BATCH_CODES)
            throw AdminApiException.field("codes", "Nhập từ 1 đến " + MAX_BATCH_CODES + " mã sách mỗi lần");

        record ResolvedCode(long listingId, boolean trashed) {}
        Map<String, ResolvedCode> byCode = new HashMap<>();
        jdbc.query(
                "SELECT upper(b.book_code) AS code, l.id AS listing_id, b.deleted_at IS NOT NULL AS trashed "
                        + "FROM book_copy b JOIN listing l ON l.book_copy_id = b.id WHERE upper(b.book_code) = ANY(?)",
                rs -> {
                    byCode.put(rs.getString("code"),
                            new ResolvedCode(rs.getLong("listing_id"), rs.getBoolean("trashed")));
                },
                (Object) ordered.toArray(String[]::new));

        List<String> notFoundCodes = new ArrayList<>();
        List<String> trashedCodes = new ArrayList<>();
        List<Long> listingIds = new ArrayList<>();
        for (String code : ordered) {
            ResolvedCode found = byCode.get(code);
            if (found == null) {
                notFoundCodes.add(code);
            } else if (found.trashed()) {
                trashedCodes.add(code);
            } else {
                listingIds.add(found.listingId());
            }
        }

        int updatedCount = 0;
        for (Long listingId : listingIds) {
            if ("ADD".equals(action)) {
                updatedCount += jdbc.update(
                        "INSERT INTO listing_topic(listing_id, topic_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
                        listingId, id);
            } else {
                updatedCount += jdbc.update(
                        "DELETE FROM listing_topic WHERE listing_id = ? AND topic_id = ?",
                        listingId, id);
            }
        }

        if (updatedCount > 0) {
            audit.record(actor, "TOPIC", id, "BATCH_" + action, Map.of(),
                    Map.of("slug", t.slug, "bookCodes", List.copyOf(ordered),
                            "matchedCount", listingIds.size(), "updatedCount", updatedCount),
                    t.version);
        }

        return new BatchBooksResult(action, ordered.size(), listingIds.size(), updatedCount,
                List.copyOf(notFoundCodes), List.copyOf(trashedCodes));
    }

    public static String slugify(String raw) {
        if (raw == null) return "";
        String normalized = Normalizer.normalize(raw.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replace('đ', 'd')
                .replace('Đ', 'd')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (normalized.length() > 120) {
            normalized = normalized.substring(0, 120).replaceAll("-+$", "");
        }
        return normalized;
    }

    private String resolveSlug(String rawSlug, String name, String fallbackSlug) {
        String trimmed = rawSlug == null ? "" : rawSlug.trim().toLowerCase(Locale.ROOT);
        if (trimmed.isEmpty()) {
            String base = fallbackSlug != null && !fallbackSlug.isBlank() ? fallbackSlug : slugify(name);
            if (base.isEmpty() || !SLUG_PATTERN.matcher(base).matches())
                throw AdminApiException.field("slug", "Không thể tự tạo đường dẫn từ tên; hãy nhập slug không dấu");
            return base;
        }
        if (trimmed.length() > 120 || !SLUG_PATTERN.matcher(trimmed).matches())
            throw AdminApiException.field("slug", "Đường dẫn chỉ gồm chữ thường a-z, số 0-9 và dấu gạch nối");
        return trimmed;
    }

    private Long resolveCoverBookCopyId(String rawCode) {
        String trimmed = rawCode == null ? "" : rawCode.trim();
        if (trimmed.isEmpty()) return null;
        List<Long> ids = jdbc.queryForList(
                "SELECT id FROM book_copy WHERE lower(book_code) = lower(?) AND deleted_at IS NULL",
                Long.class, trimmed);
        if (ids.isEmpty())
            throw AdminApiException.field("coverBookCode", "Không tìm thấy mã sách đang hoạt động: " + trimmed);
        return ids.getFirst();
    }

    private static String trimRequired(String raw, String field, String emptyMsg, int max) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty()) throw AdminApiException.field(field, emptyMsg);
        if (s.length() > max) throw AdminApiException.field(field, "Tối đa " + max + " ký tự");
        return s;
    }

    private static String trimNullable(String raw, String field, int max) {
        if (raw == null) return null;
        String s = raw.trim();
        if (s.isEmpty()) return null;
        if (s.length() > max) throw AdminApiException.field(field, "Tối đa " + max + " ký tự");
        return s;
    }

    private record RawTopicRow(
            long id,
            String name,
            String slug,
            String description,
            Long coverId,
            String coverCode,
            String coverBookTitle,
            boolean coverHasFront,
            int sortOrder,
            boolean active,
            boolean featuredOnHome,
            long bookCount,
            long publishedBookCount,
            long version,
            java.time.Instant createdAt,
            java.time.Instant updatedAt) {
    }

    private TopicDto findDto(long id) {
        RawTopicRow row = jdbc.queryForObject(
                SELECT_DTO + " WHERE t.id = ? GROUP BY t.id, cb.id",
                this::mapRawRow, id);
        if (row == null) return null;
        Map<Long, Long> homeCovers = resolveHomeCoverBookCopyIds(List.of(id));
        return toDto(row, homeCovers.get(id));
    }

    private Map<Long, Long> resolveHomeCoverBookCopyIds(List<Long> topicIds) {
        if (topicIds.isEmpty()) return Map.of();
        Map<Long, Long> picks = new HashMap<>(topicIds.size());
        jdbc.query("""
                SELECT DISTINCT ON (t.id)
                       t.id AS topic_id, b.id AS book_copy_id
                FROM topic t
                JOIN listing_topic lt ON lt.topic_id = t.id
                JOIN listing l ON l.id = lt.listing_id
                JOIN book_copy b ON b.id = l.book_copy_id
                JOIN book_media m ON m.book_copy_id = b.id AND m.role = 'FRONT' AND m.state = 'ACTIVE'
                LEFT JOIN home_featured_item hfi ON hfi.shelf_key = ('TOPIC:' || t.slug) AND hfi.listing_id = l.id
                WHERE t.id = ANY(?)
                  AND l.publication_status = 'PUBLISHED'
                  AND b.deleted_at IS NULL
                ORDER BY t.id,
                         (t.cover_book_copy_id IS NOT NULL AND b.id = t.cover_book_copy_id) DESC,
                         (hfi.listing_id IS NOT NULL) DESC,
                         hfi.position ASC NULLS LAST,
                         (b.availability = 'AVAILABLE') DESC,
                         l.published_at DESC NULLS LAST,
                         b.id DESC
                """,
                rs -> {
                    picks.put(rs.getLong("topic_id"), rs.getLong("book_copy_id"));
                },
                (Object) topicIds.toArray(Long[]::new));
        return picks;
    }

    private RawTopicRow mapRawRow(ResultSet r, int n) throws SQLException {
        return new RawTopicRow(
                r.getLong("id"),
                r.getString("name"),
                r.getString("slug"),
                r.getString("description"),
                r.getObject("cover_book_copy_id", Long.class),
                r.getString("cover_book_code"),
                r.getString("cover_book_title"),
                r.getBoolean("cover_has_front"),
                r.getInt("sort_order"),
                r.getBoolean("active"),
                r.getBoolean("featured_on_home"),
                r.getLong("book_count"),
                r.getLong("published_book_count"),
                r.getLong("version"),
                r.getTimestamp("created_at").toInstant(),
                r.getTimestamp("updated_at").toInstant());
    }

    private TopicDto toDto(RawTopicRow row, Long homeCoverBookCopyId) {
        boolean visibleOnHome = row.active() && homeCoverBookCopyId != null;
        Long displayCoverId = homeCoverBookCopyId != null
                ? homeCoverBookCopyId
                : (row.coverId() != null && row.coverCode() != null && row.coverHasFront() ? row.coverId() : null);
        String coverUrl = displayCoverId != null
                ? "/api/v1/admin/books/" + displayCoverId + "/media/FRONT/content"
                : null;
        return new TopicDto(
                Long.toString(row.id()),
                row.name(),
                row.slug(),
                row.description(),
                row.coverId() == null ? null : Long.toString(row.coverId()),
                row.coverCode(),
                row.coverBookTitle(),
                coverUrl,
                row.sortOrder(),
                row.active(),
                row.featuredOnHome(),
                visibleOnHome,
                row.bookCount(),
                row.publishedBookCount(),
                row.version(),
                row.createdAt(),
                row.updatedAt());
    }
}
