package vn.memay.promotion;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookAccess;
import vn.memay.common.AdminApiException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** Admin CRUD for Flash Sale campaigns (docs/product/FLASH_SALE.md). */
@Service
public class FlashSaleCampaignService {
    public record BookInfo(String bookCopyId, String bookCode, String title, String coverUrl, Long weightG,
            Long priceMinVnd, Long priceMaxVnd, String publication, String availability) {
    }

    public record BookLookup(List<BookInfo> books, List<String> notFound) {
    }

    public record CampaignItem(BookInfo book, long salePriceVnd, boolean priceOverridden) {
    }

    public record CampaignSummary(long id, String name, Instant startsAt, Instant endsAt, String state, int bookCount,
            Long pricePerKgVnd, long version) {
    }

    public record CampaignDetail(CampaignSummary summary, List<CampaignItem> items) {
    }

    public record ItemWrite(String bookCode, Long salePriceVnd, Boolean priceOverridden) {
    }

    public record CampaignWrite(Long version, String name, Instant startsAt, Instant endsAt, Long pricePerKgVnd,
            List<ItemWrite> items) {
    }

    private static final int MAX_ITEMS = 200;
    private static final int MAX_LOOKUP = 200;
    private static final long MAX_VND = 999999999999L;
    private static final DateTimeFormatter RANGE = DateTimeFormatter.ofPattern("HH:mm dd/MM")
            .withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    private static final String STATE = "case when current_timestamp<c.starts_at then 'UPCOMING' when current_timestamp>=c.ends_at then 'ENDED' else 'RUNNING' end";

    private final JdbcTemplate jdbc;
    private final BookAccess access;
    private final AuditService audit;

    public FlashSaleCampaignService(JdbcTemplate jdbc, BookAccess access, AuditService audit) {
        this.jdbc = jdbc;
        this.access = access;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<CampaignSummary> list() {
        return jdbc.query(summarySql("") + " order by c.starts_at desc", (r, n) -> summary(r));
    }

    @Transactional(readOnly = true)
    public CampaignDetail get(long id) {
        return detail(id);
    }

    @Transactional
    public CampaignDetail create(AdminUser actor, CampaignWrite w) {
        access.requireOwner(actor);
        var s = followEnded(validateBasics(w));
        if (!s.endsAt().isAfter(now()))
            throw AdminApiException.field("endsAt", "Giờ kết thúc phải ở tương lai");
        checkOverlap(0, s.startsAt(), s.endsAt());
        var rows = validateItems(w.items(), Set.of());
        long id;
        try {
            id = jdbc.queryForObject(
                    "insert into flash_sale_campaign(name,starts_at,ends_at,price_per_kg_vnd,created_by) values (?,?,?,?,?) returning id",
                    Long.class, s.name(), Timestamp.from(s.startsAt()), Timestamp.from(s.endsAt()), w.pricePerKgVnd(),
                    actor.getId());
        } catch (DataIntegrityViolationException e) {
            throw overlap(e);
        }
        writeItems(id, rows);
        var after = detail(id);
        audit.record(actor, "FLASH_SALE", id, "CREATE", Map.of(), audit.snapshot(asWrite(after)),
                after.summary().version());
        return after;
    }

    @Transactional
    public CampaignDetail update(AdminUser actor, long id, CampaignWrite w) {
        access.requireOwner(actor);
        var row = lock(id, w.version());
        var state = row.get("state");
        if ("ENDED".equals(state))
            throw new AdminApiException(409, "campaign_state");
        var s = validateBasics(w);
        if ("RUNNING".equals(state)) {
            if (!s.startsAt().equals(micros(((Timestamp) row.get("starts_at")).toInstant())))
                throw new AdminApiException(409, "campaign_state");
            if (!s.endsAt().isAfter(now()))
                throw AdminApiException.field("endsAt", "Giờ kết thúc phải ở tương lai");
        } else if (!s.startsAt().isAfter(now()))
            throw AdminApiException.field("startsAt", "Giờ bắt đầu phải ở tương lai");
        checkOverlap(id, s.startsAt(), s.endsAt());
        // Rows already in a running campaign may have sold or been hidden since; keep them editable.
        var kept = "RUNNING".equals(state)
                ? new HashSet<>(jdbc.queryForList("select listing_id from flash_sale_campaign_item where campaign_id=?", Long.class, id))
                : Set.<Long>of();
        var rows = validateItems(w.items(), kept);
        var before = asWrite(detail(id));
        try {
            jdbc.update(
                    "update flash_sale_campaign set name=?,starts_at=?,ends_at=?,price_per_kg_vnd=?,version=version+1,updated_at=current_timestamp where id=?",
                    s.name(), Timestamp.from(s.startsAt()), Timestamp.from(s.endsAt()), w.pricePerKgVnd(), id);
        } catch (DataIntegrityViolationException e) {
            throw overlap(e);
        }
        jdbc.update("delete from flash_sale_campaign_item where campaign_id=?", id);
        writeItems(id, rows);
        var after = detail(id);
        audit.record(actor, "FLASH_SALE", id, "UPDATE", audit.snapshot(before), audit.snapshot(asWrite(after)),
                after.summary().version());
        return after;
    }

    @Transactional
    public CampaignDetail end(AdminUser actor, long id, long version) {
        access.requireOwner(actor);
        var row = lock(id, version);
        if (!"RUNNING".equals(row.get("state")))
            throw new AdminApiException(409, "campaign_state");
        var before = asWrite(detail(id));
        jdbc.update(
                "update flash_sale_campaign set ends_at=current_timestamp,version=version+1,updated_at=current_timestamp where id=?",
                id);
        var after = detail(id);
        audit.record(actor, "FLASH_SALE", id, "END", audit.snapshot(before), audit.snapshot(asWrite(after)),
                after.summary().version());
        return after;
    }

    @Transactional
    public void delete(AdminUser actor, long id, long version) {
        access.requireOwner(actor);
        var row = lock(id, version);
        if (!"UPCOMING".equals(row.get("state")))
            throw new AdminApiException(409, "campaign_state");
        var before = asWrite(detail(id));
        jdbc.update("delete from flash_sale_campaign where id=?", id);
        audit.record(actor, "FLASH_SALE", id, "DELETE", audit.snapshot(before), Map.of(), version);
    }

    // ---- reading

    private String summarySql(String where) {
        return "select c.id,c.name,c.starts_at,c.ends_at," + STATE
                + " state,(select count(*) from flash_sale_campaign_item i where i.campaign_id=c.id) book_count,c.price_per_kg_vnd,c.version from flash_sale_campaign c"
                + where;
    }

    private CampaignSummary summary(java.sql.ResultSet r) throws java.sql.SQLException {
        return new CampaignSummary(r.getLong("id"), r.getString("name"), r.getTimestamp("starts_at").toInstant(),
                r.getTimestamp("ends_at").toInstant(), r.getString("state"), r.getInt("book_count"),
                r.getObject("price_per_kg_vnd", Long.class), r.getLong("version"));
    }

    private static BookInfo bookInfo(java.sql.ResultSet r) throws java.sql.SQLException {
        String bookId = r.getString("id");
        return new BookInfo(bookId, r.getString("book_code"), r.getString("title"),
                r.getBoolean("has_cover") ? "/api/v1/admin/books/" + bookId + "/media/FRONT/content" : null,
                r.getObject("weight_g", Long.class), r.getObject("price_min_vnd", Long.class),
                r.getObject("price_max_vnd", Long.class), r.getString("publication_status"),
                r.getString("availability"));
    }

    private static final String BOOK_COLUMNS = """
            b.id,b.book_code,b.title,b.weight_g,l.price_min_vnd,l.price_max_vnd,l.publication_status,b.availability,
              exists(select 1 from book_media m where m.book_copy_id=b.id and m.role='FRONT' and m.state='ACTIVE') has_cover""";

    @Transactional(readOnly = true)
    public BookLookup books(List<String> codes) {
        if (codes == null || codes.size() > MAX_LOOKUP)
            throw AdminApiException.field("codes", "Tối đa " + MAX_LOOKUP + " mã mỗi lần");
        var order = new LinkedHashMap<String, String>();
        for (String c : codes)
            if (c != null && !c.isBlank())
                order.putIfAbsent(c.trim().toLowerCase(Locale.ROOT), c.trim().toUpperCase(Locale.ROOT));
        var found = new HashMap<String, BookInfo>();
        if (!order.isEmpty())
            jdbc.query("select " + BOOK_COLUMNS
                    + " from book_copy b left join listing l on l.book_copy_id=b.id where lower(b.book_code)=any(?) and b.deleted_at is null",
                    (java.sql.ResultSet r) -> {
                        var info = bookInfo(r);
                        found.put(info.bookCode().toLowerCase(Locale.ROOT), info);
                    }, (Object) order.keySet().toArray(new String[0]));
        var books = new ArrayList<BookInfo>();
        var notFound = new ArrayList<String>();
        order.forEach((k, display) -> {
            var info = found.get(k);
            if (info != null)
                books.add(info);
            else
                notFound.add(display);
        });
        return new BookLookup(books, notFound);
    }

    private CampaignDetail detail(long id) {
        var summaries = jdbc.query(summarySql(" where c.id=?"), (r, n) -> summary(r), id);
        if (summaries.isEmpty())
            throw new AdminApiException(404, "not_found");
        var items = jdbc.query("select " + BOOK_COLUMNS
                + ",i.sale_price_vnd,i.price_overridden from flash_sale_campaign_item i join listing l on l.id=i.listing_id join book_copy b on b.id=l.book_copy_id where i.campaign_id=? order by i.position",
                (r, n) -> new CampaignItem(bookInfo(r), r.getLong("sale_price_vnd"), r.getBoolean("price_overridden")),
                id);
        return new CampaignDetail(summaries.getFirst(), items);
    }

    private CampaignWrite asWrite(CampaignDetail d) {
        var s = d.summary();
        return new CampaignWrite(s.version(), s.name(), s.startsAt(), s.endsAt(), s.pricePerKgVnd(),
                d.items().stream()
                        .map(i -> new ItemWrite(i.book().bookCode(), i.salePriceVnd(), i.priceOverridden())).toList());
    }

    // ---- writing

    private Map<String, Object> lock(long id, Long version) {
        var rows = jdbc.queryForList("select c.version,c.starts_at," + STATE
                + " state from flash_sale_campaign c where c.id=? for update", id);
        if (rows.isEmpty())
            throw new AdminApiException(404, "not_found");
        if (version == null || version < 0)
            throw AdminApiException.field("version", "Thiếu version");
        long current = ((Number) rows.getFirst().get("version")).longValue();
        if (current != version)
            throw AdminApiException.conflict(current);
        return rows.getFirst();
    }

    private Instant now() {
        return jdbc.queryForObject("select current_timestamp", (r, n) -> r.getTimestamp(1).toInstant());
    }

    private static Instant micros(Instant t) {
        return t.truncatedTo(ChronoUnit.MICROS);
    }

    private record Basics(String name, Instant startsAt, Instant endsAt) {
    }

    private Basics validateBasics(CampaignWrite w) {
        String name = w.name() == null ? "" : w.name().trim();
        if (name.isEmpty() || name.length() > 100)
            throw AdminApiException.field("name", "Tên đợt bắt buộc, tối đa 100 ký tự");
        if (w.startsAt() == null)
            throw AdminApiException.field("startsAt", "Chọn giờ bắt đầu");
        if (w.endsAt() == null)
            throw AdminApiException.field("endsAt", "Chọn giờ kết thúc");
        var s = micros(w.startsAt());
        var e = micros(w.endsAt());
        if (!s.isBefore(e))
            throw AdminApiException.field("endsAt", "Giờ kết thúc phải sau giờ bắt đầu");
        if (w.pricePerKgVnd() != null && (w.pricePerKgVnd() < 1 || w.pricePerKgVnd() > MAX_VND))
            throw AdminApiException.field("pricePerKgVnd", "Đơn giá/kg không hợp lệ");
        return new Basics(name, s, e);
    }

    /** "Kết thúc ngay" stops at a second, the form picks minutes: starting in that same minute means right after it. */
    private Basics followEnded(Basics s) {
        var end = jdbc.queryForObject(
                "select max(ends_at) from flash_sale_campaign where ends_at<=current_timestamp and ends_at>?::timestamptz and ends_at<date_trunc('minute',?::timestamptz)+interval '1 minute'",
                (r, n) -> r.getTimestamp(1), Timestamp.from(s.startsAt()), Timestamp.from(s.startsAt()));
        return end == null || !end.toInstant().isBefore(s.endsAt()) ? s : new Basics(s.name(), end.toInstant(), s.endsAt());
    }

    private void checkOverlap(long selfId, Instant s, Instant e) {
        var hit = jdbc.query(
                "select name,starts_at,ends_at from flash_sale_campaign where id<>? and tstzrange(starts_at,ends_at,'[)') && tstzrange(?::timestamptz,?::timestamptz,'[)') order by starts_at limit 1",
                (r, n) -> r.getString(1) + " (" + RANGE.format(r.getTimestamp(2).toInstant()) + " - "
                        + RANGE.format(r.getTimestamp(3).toInstant()) + ")",
                selfId, Timestamp.from(s), Timestamp.from(e));
        if (!hit.isEmpty())
            throw AdminApiException.field("startsAt", "Trùng thời gian với đợt " + hit.getFirst());
    }

    /** Only the exclusion constraint (23P01) means overlap; anything else is rethrown. */
    private static RuntimeException overlap(DataIntegrityViolationException e) {
        for (Throwable t = e; t != null; t = t.getCause())
            if (t instanceof java.sql.SQLException sql && "23P01".equals(sql.getSQLState()))
                return AdminApiException.field("startsAt", "Trùng thời gian với đợt khác");
        return e;
    }

    private record Row(long listingId, long salePrice, boolean overridden) {
    }

    private List<Row> validateItems(List<ItemWrite> items, Set<Long> kept) {
        if (items == null || items.isEmpty() || items.size() > MAX_ITEMS)
            throw AdminApiException.field("items", "Chọn từ 1 đến " + MAX_ITEMS + " cuốn");
        var codes = items.stream().filter(i -> i != null && i.bookCode() != null && !i.bookCode().isBlank())
                .map(i -> i.bookCode().trim().toLowerCase(Locale.ROOT)).distinct().toArray(String[]::new);
        var books = new HashMap<String, Map<String, Object>>();
        for (var found : jdbc.queryForList(
                "select lower(b.book_code) code,l.id,l.price_min_vnd,l.publication_status,b.availability from listing l join book_copy b on b.id=l.book_copy_id where lower(b.book_code)=any(?) and b.deleted_at is null",
                (Object) codes))
            books.putIfAbsent((String) found.get("code"), found);
        var rows = new ArrayList<Row>();
        var seen = new HashSet<String>();
        for (int i = 0; i < items.size(); i++) {
            var item = items.get(i);
            String at = "items[" + i + "].";
            if (item == null || item.bookCode() == null || item.bookCode().isBlank())
                throw AdminApiException.field(at + "bookCode", "Thiếu mã sách");
            String code = item.bookCode().trim();
            if (!seen.add(code.toUpperCase(Locale.ROOT)))
                throw AdminApiException.field(at + "bookCode", "Mã " + code + " bị trùng");
            if (item.salePriceVnd() == null || item.salePriceVnd() < 1 || item.salePriceVnd() > MAX_VND)
                throw AdminApiException.field(at + "salePriceVnd", "Giá sale không hợp lệ");
            var row = books.get(code.toLowerCase(Locale.ROOT));
            if (row == null)
                throw AdminApiException.field(at + "bookCode", "Không tìm thấy mã " + code);
            long listingId = ((Number) row.get("id")).longValue();
            boolean wasInCampaign = kept.contains(listingId);
            if (!wasInCampaign && (!"PUBLISHED".equals(row.get("publication_status"))
                    || !"AVAILABLE".equals(row.get("availability"))))
                throw AdminApiException.field(at + "bookCode", "Sách " + code + " phải công khai và còn hàng");
            if (row.get("price_min_vnd") == null)
                throw AdminApiException.field(at + "bookCode", "Sách " + code + " chưa có giá tham khảo");
            if (item.salePriceVnd() >= ((Number) row.get("price_min_vnd")).longValue())
                throw AdminApiException.field(at + "salePriceVnd", "Giá sale phải thấp hơn giá từ");
            rows.add(new Row(listingId, item.salePriceVnd(),
                    Boolean.TRUE.equals(item.priceOverridden())));
        }
        return rows;
    }

    private void writeItems(long id, List<Row> rows) {
        var args = new ArrayList<Object[]>();
        for (int i = 0; i < rows.size(); i++)
            args.add(new Object[] { id, rows.get(i).listingId(), rows.get(i).salePrice(), rows.get(i).overridden(), i });
        jdbc.batchUpdate(
                "insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,price_overridden,position) values (?,?,?,?,?)",
                args);
    }
}
