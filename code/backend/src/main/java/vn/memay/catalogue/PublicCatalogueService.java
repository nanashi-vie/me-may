package vn.memay.catalogue;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.*;
import java.time.Instant;
import java.sql.ResultSet;
import java.sql.SQLException;
import vn.memay.common.AdminApiException;
import vn.memay.media.MediaReadService;
import vn.memay.catalogue.PublicCatalogueDtos.*;
import vn.memay.catalogue.PublicCatalogueDtos.Collection;

@Service
@Transactional(readOnly = true)
public class PublicCatalogueService {
    @org.springframework.beans.factory.annotation.Autowired
    private tools.jackson.databind.ObjectMapper json;
    private final JdbcTemplate jdbc;
    @org.springframework.beans.factory.annotation.Autowired
    private HeroBannerService heroBanners;

    private final MediaReadService mediaReader;
    private final vn.memay.combo.PublicComboService combos;

    public PublicCatalogueService(JdbcTemplate jdbc, MediaReadService mediaReader,
            vn.memay.combo.PublicComboService combos) {
        this.combos = combos;
        this.jdbc = jdbc;
        this.mediaReader = mediaReader;
    }

    private static final String SALE = vn.memay.promotion.FlashSaleSql.SALE;
    private static final String FROM = " from book_copy b join listing l on l.book_copy_id=b.id left join category c on c.id=l.category_id " + vn.memay.promotion.FlashSaleSql.RUNNING_JOIN;
    private static final String SELECT = "select b.id,b.book_code,b.title,b.publisher,b.author,b.binding,b.availability,b.weight_g,l.id listing_id,l.slug,"
            + "l.price_min_vnd,l.price_max_vnd,case when " + SALE
            + " then fs.sale_price_vnd end sale_price_vnd,case when " + SALE
            + " then fs.ends_at end sale_ends_at,l.description,l.reading_level,l.reading_video_url,c.code category_code,"
            + "coalesce((select jsonb_agg(jsonb_build_object('code',f.code,'label',f.label) order by lf.position) from listing_feature lf join book_feature f on f.code=lf.feature_code where lf.listing_id=l.id),'[]'::jsonb)::text features";

    private record RelatedTarget(long bookCopyId, String publisher, Long categoryId) {
    }

    private static final java.util.regex.Pattern TOPIC_SLUG = java.util.regex.Pattern.compile("[a-z0-9]+(-[a-z0-9]+)*");

    /** Customer filters: values inside one list are alternatives, the lists narrow each other. */
    public record Filter(String q, String category, String binding, List<String> ages, List<String> prices,
            List<String> levels, List<String> features, List<String> topics, String sort, int page) {
        static Filter shelf(String category, String topic) {
            return new Filter(null, category, null, null, null, null, null, topic == null ? null : List.of(topic),
                    "newest", 0);
        }
    }

    /** The price on the book card: the running campaign price, else the lowest list price. */
    private static final String SHOWN_PRICE = "(case when " + SALE + " then fs.sale_price_vnd else l.price_min_vnd end)";
    private static final Map<String, String> PRICE_RANGES = Map.of(
            "UNDER_30K", SHOWN_PRICE + "<30000",
            "FROM_30K_TO_50K", "(" + SHOWN_PRICE + ">=30000 and " + SHOWN_PRICE + "<50000)",
            "FROM_50K_TO_100K", "(" + SHOWN_PRICE + ">=50000 and " + SHOWN_PRICE + "<100000)",
            "FROM_100K", SHOWN_PRICE + ">=100000");

    private static List<String> distinct(List<String> values) {
        return values == null ? List.of() : values.stream().distinct().toList();
    }

    public BookDtos.Page<Book> list(Filter filter, String collection) {
        return list(filter, collection, false);
    }

    private BookDtos.Page<Book> list(Filter filter, String collection, boolean preferAvailable) {
        String q = filter.q(), category = filter.category(), binding = filter.binding(), sort = filter.sort();
        int page = filter.page();
        List<String> ages = distinct(filter.ages()), prices = distinct(filter.prices()),
                levels = distinct(filter.levels()), features = distinct(filter.features());
        if (page < 0)
            throw AdminApiException.field("page", "Trang không hợp lệ");
        q = BookValidation.trim(q);
        if (q != null && q.length() > 200)
            throw AdminApiException.field("q", "Tối đa200 ký tự");
        if (!List.of("newest", "price_asc", "price_desc").contains(sort))
            throw AdminApiException.field("sort", "Thứ tự không hợp lệ");
        if (ages.size() > 4 || !BookValidation.AGES.containsAll(ages))
            throw AdminApiException.field("age", "Nhóm tuổi không hợp lệ");
        if (!PRICE_RANGES.keySet().containsAll(prices))
            throw AdminApiException.field("price", "Khoảng giá không hợp lệ");
        if (!BookValidation.LEVELS.containsAll(levels))
            throw AdminApiException.field("level", "Trình độ đọc không hợp lệ");
        if (features.size() > 20)
            throw AdminApiException.field("feature", "Quá nhiều lựa chọn tương tác");
        List<String> topicSlugs = normalizeTopicSlugs(filter.topics());
        if (category != null
                && !jdbc.queryForObject("select exists(select 1 from category where code=?)", Boolean.class, category))
            throw AdminApiException.field("category", "Thể loại không hợp lệ");
        if ("BOARD_BOOK".equals(category))
            binding = null;
        if (binding != null && !List.of("ALL", "PAPERBACK", "HARDCOVER").contains(binding))
            throw AdminApiException.field("binding", "Kiểu bìa không hợp lệ");
        StringBuilder where = new StringBuilder(" where l.publication_status='PUBLISHED' and b.deleted_at is null");
        List<Object> args = new ArrayList<>();
        if (q != null) {
            where.append(
                    " and (lower(b.book_code)=lower(?) or lower(b.title) like lower(?) escape '\\' or (b.publisher is not null and lower(b.publisher) like lower(?) escape '\\') or (b.author is not null and lower(b.author) like lower(?) escape '\\') or exists(select 1 from listing_topic lt join topic tp on tp.id=lt.topic_id where lt.listing_id=l.id and tp.active and lower(tp.name) like lower(?) escape '\\'))");
            args.add(q);
            var escaped = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
            args.add(escaped);
            args.add(escaped);
            args.add(escaped);
            args.add(escaped);
        }
        if (category != null) {
            where.append(" and c.code=?");
            args.add(category);
        }
        if (binding != null && !binding.equals("ALL")) {
            // Board books are always hardcover and store no binding.
            where.append(binding.equals("HARDCOVER") ? " and (b.binding=? or c.code='BOARD_BOOK')" : " and b.binding=?");
            args.add(binding);
        }
        if (!ages.isEmpty()) {
            where.append(" and exists(select 1 from listing_age_group a where a.listing_id=l.id and a.age_group in ("
                    + String.join(",", Collections.nCopies(ages.size(), "?")) + "))");
            args.addAll(ages);
        }
        if (!prices.isEmpty())
            where.append(" and (").append(String.join(" or ", prices.stream().map(PRICE_RANGES::get).toList())).append(")");
        if (!levels.isEmpty()) {
            where.append(" and l.reading_level in (" + marks(levels.size()) + ")");
            args.addAll(levels);
        }
        if (!features.isEmpty()) {
            where.append(" and exists(select 1 from listing_feature lf where lf.listing_id=l.id and lf.feature_code in ("
                    + marks(features.size()) + "))");
            args.addAll(features);
        }
        if (collection != null) {
            collection(collection);
            where.append(
                    " and exists(select 1 from listing_collection lc join collection co on co.id=lc.collection_id where lc.listing_id=l.id and co.active and co.slug=?)");
            args.add(collection);
        }
        if (!topicSlugs.isEmpty()) {
            where.append(" and exists(select 1 from listing_topic lt join topic tp on tp.id=lt.topic_id where lt.listing_id=l.id and tp.active and tp.slug in ("
                    + marks(topicSlugs.size()) + "))");
            args.addAll(topicSlugs);
        }
        long total = jdbc.queryForObject("select count(*)" + FROM + where, Long.class, args.toArray());
        String order = switch (sort) {
            case "price_asc" -> "l.price_min_vnd asc,l.price_max_vnd asc";
            case "price_desc" -> "l.price_min_vnd desc,l.price_max_vnd desc";
            default -> "l.published_at desc nulls last";
        };
        if (preferAvailable)
            order = "(b.availability='AVAILABLE') desc," + order;
        args.add(20);
        args.add((long) page * 20);
        var rows = books(SELECT + FROM + where + " order by " + order + ",b.book_code desc limit ? offset ?", args.toArray());
        return new BookDtos.Page<>(rows, page, 20, total, (int) ((total + 19) / 20));
    }

    public Book detail(String slug) {
        List<Book> found = books(SELECT + FROM + " where l.slug=? and l.publication_status='PUBLISHED' and b.deleted_at is null", slug);
        if (found.isEmpty())
            throw new AdminApiException(404, "not_found");
        return found.getFirst();
    }

    public RelatedBooks related(String slug) {
        List<RelatedTarget> current = jdbc.query(
                "select b.id, b.publisher, l.category_id from book_copy b join listing l on l.book_copy_id=b.id where l.slug=? and l.publication_status='PUBLISHED' and b.deleted_at is null",
                (r, n) -> new RelatedTarget(r.getLong("id"), r.getString("publisher"),
                        r.getObject("category_id", Long.class)),
                slug);
        if (current.isEmpty())
            throw new AdminApiException(404, "not_found");
        RelatedTarget first = current.getFirst();
        long currentId = first.bookCopyId();
        String publisher = first.publisher();
        Long categoryId = first.categoryId();

        List<Book> samePublisher = List.of();
        if (publisher != null && !publisher.isBlank()) {
            samePublisher = books(SELECT + FROM
                            + " where l.publication_status='PUBLISHED' and b.deleted_at is null and b.id != ? and lower(trim(b.publisher)) = lower(trim(?)) order by (b.availability='AVAILABLE') desc, l.published_at desc nulls last, b.book_code desc limit 10", currentId, publisher.trim());
        }

        List<Book> sameCategory = List.of();
        if (categoryId != null) {
            sameCategory = books(SELECT + FROM
                            + " where l.publication_status='PUBLISHED' and b.deleted_at is null and b.id != ? and l.category_id = ? order by (b.availability='AVAILABLE') desc, l.published_at desc nulls last, b.book_code desc limit 10", currentId, categoryId);
        }

        return new RelatedBooks(samePublisher, sameCategory, combos.containing(currentId));
    }

    public List<Book> lookup(List<String> codes) {
        if (codes == null || codes.isEmpty() || codes.size() > 100)
            throw AdminApiException.field("code", "Cần từ1 đến100 mã sách");
        for (String code : codes) {
            try {
                if (code == null || !code.matches("MM-[0-9]{6,19}")
                        || !BookCodeGenerator.format(Long.parseLong(code.substring(3))).equals(code))
                    throw new IllegalArgumentException();
            } catch (IllegalArgumentException e) {
                throw AdminApiException.field("code", "Mã sách không hợp lệ");
            }
        }
        var ordered = new LinkedHashSet<>(codes);
        List<Book> books = books(SELECT + FROM + " where l.publication_status='PUBLISHED' and b.deleted_at is null and b.book_code in ("
                        + String.join(",", Collections.nCopies(ordered.size(), "?")) + ")", (Object[]) ordered.toArray());
        var byCode = new HashMap<String, Book>();
        for (Book book : books)
            byCode.put(book.bookCode(), book);
        return ordered.stream().filter(byCode::containsKey).map(byCode::get).toList();
    }

    public SearchSuggestions suggest(String q) {
        q = BookValidation.trim(q);
        if (q == null || q.isEmpty())
            return new SearchSuggestions(List.of(), List.of());
        if (q.length() > 200)
            throw AdminApiException.field("q", "Tối đa 200 ký tự");

        String escapedCore = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        String containsPattern = "%" + escapedCore + "%";
        String prefixPattern = escapedCore + "%";
        String lowerQ = q.toLowerCase(Locale.ROOT);

        String sql = "select b.id, b.book_code, l.slug, b.title, b.publisher, b.author, c.name category_label, "
                + "l.price_min_vnd, l.price_max_vnd, "
                + "case when " + SALE + " then fs.sale_price_vnd end sale_price_vnd, "
                + "case when " + SALE + " then fs.ends_at end sale_ends_at, "
                + "b.availability "
                + FROM
                + " where l.publication_status='PUBLISHED' and b.deleted_at is null"
                + " and (lower(b.book_code) like lower(?) escape '\\'"
                + " or lower(b.title) like lower(?) escape '\\'"
                + " or (b.publisher is not null and lower(b.publisher) like lower(?) escape '\\')"
                + " or (b.author is not null and lower(b.author) like lower(?) escape '\\')"
                + " or (c.name is not null and lower(c.name) like lower(?) escape '\\')"
                + " or exists(select 1 from listing_topic lt join topic tp on tp.id=lt.topic_id where lt.listing_id=l.id and tp.active and lower(tp.name) like lower(?) escape '\\'))"
                + " order by (lower(b.book_code)=lower(?)) desc,"
                + " (lower(b.title) like lower(?) escape '\\') desc,"
                + " (b.availability='AVAILABLE') desc,"
                + " l.published_at desc nulls last, b.book_code desc limit 6";

        record Row(long id, String bookCode, String slug, String title, String publisher, String author,
                String categoryLabel, Long priceMinVnd, Long priceMaxVnd, Long salePriceVnd, Instant saleEndsAt,
                String availability) {
        }

        List<Row> rows = jdbc.query(sql, (r, n) -> new Row(
                r.getLong("id"),
                r.getString("book_code"),
                r.getString("slug"),
                r.getString("title"),
                r.getString("publisher"),
                r.getString("author"),
                r.getString("category_label"),
                r.getObject("price_min_vnd", Long.class),
                r.getObject("price_max_vnd", Long.class),
                r.getObject("sale_price_vnd", Long.class),
                r.getTimestamp("sale_ends_at") == null ? null : r.getTimestamp("sale_ends_at").toInstant(),
                r.getString("availability")),
                containsPattern, containsPattern, containsPattern, containsPattern, containsPattern, containsPattern,
                q, prefixPattern);

        List<BookSuggestion> books = new ArrayList<>(rows.size());
        for (Row row : rows) {
            List<MediaRow> frontRows = jdbc.query(
                    "select id,role,alt,serving_generation from book_media where book_copy_id=? and state='ACTIVE' and role='FRONT' limit 1",
                    (m, i) -> new MediaRow(m.getObject("id", UUID.class), m.getString("role"),
                            m.getString("alt"), m.getObject("serving_generation", UUID.class)),
                    row.id());
            Media cover = null;
            if (!frontRows.isEmpty()) {
                MediaRow front = frontRows.getFirst();
                Map<UUID, List<MediaReadService.Variant>> available = front.generation() != null
                        ? mediaReader.publicVariants(row.id())
                        : Map.of();
                cover = front.describe(row.slug(), available);
            }
            books.add(new BookSuggestion(row.bookCode(), row.slug(), row.title(), row.publisher(),
                    row.priceMinVnd(), row.priceMaxVnd(), row.salePriceVnd(), row.saleEndsAt(),
                    row.availability(), cover));
        }

        List<String> prefixKeywords = new ArrayList<>();
        List<String> containsKeywords = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        java.util.function.Consumer<String> addCandidate = raw -> {
            if (raw == null)
                return;
            String trimmed = raw.trim();
            if (trimmed.isEmpty())
                return;
            String lower = trimmed.toLowerCase(Locale.ROOT);
            if (!lower.contains(lowerQ) || !seen.add(lower))
                return;
            if (lower.startsWith(lowerQ))
                prefixKeywords.add(trimmed);
            else
                containsKeywords.add(trimmed);
        };

        for (Row row : rows) {
            addCandidate.accept(row.title());
            addCandidate.accept(row.publisher());
            addCandidate.accept(row.author());
            addCandidate.accept(row.categoryLabel());
        }
        List<String> keywords = new ArrayList<>(5);
        for (String kw : prefixKeywords) {
            if (keywords.size() >= 5)
                break;
            keywords.add(kw);
        }
        for (String kw : containsKeywords) {
            if (keywords.size() >= 5)
                break;
            keywords.add(kw);
        }

        List<TopicChip> matchedTopics = jdbc.query("""
                SELECT t.id, t.slug, t.name
                FROM topic t
                WHERE t.active
                  AND LOWER(t.name) LIKE LOWER(?) ESCAPE '\\'
                  AND EXISTS (
                      SELECT 1 FROM listing_topic lt
                      JOIN listing l ON l.id = lt.listing_id
                      JOIN book_copy b ON b.id = l.book_copy_id
                      WHERE lt.topic_id = t.id AND l.publication_status = 'PUBLISHED' AND b.deleted_at IS NULL
                  )
                ORDER BY (LOWER(t.name) LIKE LOWER(?) ESCAPE '\\') DESC, t.sort_order ASC, t.id ASC
                LIMIT 5
                """,
                (r, n) -> new TopicChip(Long.toString(r.getLong("id")), r.getString("slug"), r.getString("name")),
                containsPattern, prefixPattern);

        return new SearchSuggestions(List.copyOf(keywords), List.copyOf(books), List.copyOf(matchedTopics));
    }

    private record MediaRow(UUID id, String role, String alt, UUID generation) {
        Media describe(String slug, Map<UUID, List<MediaReadService.Variant>> available) {
            String path = "/api/v1/books/" + slug + "/media/" + role;
            if (generation == null)
                return new Media(role, alt, path, id.toString(), null);
            var variants = available.getOrDefault(generation, List.of()).stream()
                    .map(v -> new ImageVariant(
                            path + "?size=" + v.size() + "&format=" + v.format() + "&v=" + generation,
                            v.size(), v.format(), v.width(), v.height()))
                    .toList();
            if (variants.isEmpty())
                return null;
            var thumbnail = variants.stream().filter(v -> v.size() == 480 && v.format().equals("jpg"))
                    .findFirst().orElse(variants.getFirst());
            return new Media(role, alt, thumbnail.url(), generation.toString(), variants);
        }
    }

    private static final String MEDIA_ORDER = "case role when 'FRONT' then 0 when 'BACK' then 1 when 'SPINE' then 2 when 'INSIDE_1' then 3 when 'INSIDE_2' then 4 when 'INSIDE_3' then 5 when 'INSIDE_4' then 6 else 7 end";

    @FunctionalInterface
    private interface BookFactory {
        Book apply(List<String> ages, List<Media> media, List<TopicChip> topics);
    }

    /** A book row still waiting for its ages, topics and media, which {@link #books} loads for the whole page at once. */
    private record Pending(long id, long listingId, String slug, BookFactory make) {
    }

    private Pending pending(ResultSet r, int n) throws SQLException {
        long id = r.getLong("id"), listing = r.getLong("listing_id");
        String slug = r.getString("slug"), bookCode = r.getString("book_code"), title = r.getString("title"),
                publisher = r.getString("publisher"), author = r.getString("author"),
                category = r.getString("category_code"), binding = r.getString("binding"),
                description = r.getString("description"), level = r.getString("reading_level"),
                video = r.getString("reading_video_url"), availability = r.getString("availability");
        Long min = r.getObject("price_min_vnd", Long.class), max = r.getObject("price_max_vnd", Long.class),
                sale = r.getObject("sale_price_vnd", Long.class), weight = r.getObject("weight_g", Long.class);
        Instant saleEnds = r.getTimestamp("sale_ends_at") == null ? null : r.getTimestamp("sale_ends_at").toInstant();
        List<BookDtos.Feature> features = json.readValue(r.getString("features"),
                json.getTypeFactory().constructCollectionType(List.class, BookDtos.Feature.class));
        return new Pending(id, listing, slug, (ages, media, topics) -> new Book(Long.toString(id), bookCode, slug, title,
                publisher, author, ages, category, binding, null, null, min, max, sale, saleEnds, weight,
                description, level, video, availability, media, List.of(), features, topics));
    }

    /** Runs a SELECT+FROM query and loads ages, topics, media and image variants in batched queries. */
    private List<Book> books(String sql, Object... args) {
        List<Pending> rows = jdbc.query(sql, this::pending, args);
        if (rows.isEmpty())
            return List.of();
        var listings = rows.stream().map(Pending::listingId).distinct().toList();
        var ids = rows.stream().map(Pending::id).distinct().toList();
        Map<Long, List<String>> ages = new HashMap<>();
        jdbc.query("select listing_id,age_group from listing_age_group where listing_id in (" + marks(listings.size())
                + ") order by listing_id,age_group",
                (org.springframework.jdbc.core.RowCallbackHandler) r -> ages
                        .computeIfAbsent(r.getLong(1), k -> new ArrayList<>()).add(r.getString(2)),
                listings.toArray());
        Map<Long, List<TopicChip>> topicsMap = new HashMap<>();
        jdbc.query("select lt.listing_id, t.id, t.slug, t.name from listing_topic lt join topic t on t.id=lt.topic_id where lt.listing_id in ("
                + marks(listings.size()) + ") and t.active order by lt.listing_id, t.sort_order, t.id",
                (org.springframework.jdbc.core.RowCallbackHandler) r -> topicsMap
                        .computeIfAbsent(r.getLong("listing_id"), k -> new ArrayList<>())
                        .add(new TopicChip(Long.toString(r.getLong("id")), r.getString("slug"), r.getString("name"))),
                listings.toArray());
        Map<Long, List<MediaRow>> media = new HashMap<>();
        jdbc.query("select book_copy_id,id,role,alt,serving_generation from book_media where book_copy_id in ("
                + marks(ids.size()) + ") and state='ACTIVE' order by book_copy_id," + MEDIA_ORDER,
                (org.springframework.jdbc.core.RowCallbackHandler) r -> media
                        .computeIfAbsent(r.getLong(1), k -> new ArrayList<>())
                        .add(new MediaRow(r.getObject("id", UUID.class), r.getString("role"), r.getString("alt"),
                                r.getObject("serving_generation", UUID.class))),
                ids.toArray());
        var withImages = media.entrySet().stream()
                .filter(e -> e.getValue().stream().anyMatch(m -> m.generation() != null))
                .map(Map.Entry::getKey).toList();
        var available = withImages.isEmpty() ? Map.<UUID, List<MediaReadService.Variant>>of()
                : mediaReader.publicVariants(withImages);
        return rows.stream().map(p -> p.make().apply(ages.getOrDefault(p.listingId(), List.of()),
                media.getOrDefault(p.id(), List.of()).stream().map(m -> m.describe(p.slug(), available))
                        .filter(Objects::nonNull).toList(),
                List.copyOf(topicsMap.getOrDefault(p.listingId(), List.of()))))
                .toList();
    }

    private static String marks(int n) {
        return String.join(",", Collections.nCopies(n, "?"));
    }

    /** Published books for the given slugs, in the given order; missing slugs are skipped. */
    public List<Book> bySlugs(List<String> slugs) {
        if (slugs.isEmpty())
            return List.of();
        var bySlug = new HashMap<String, Book>();
        for (Book book : books(SELECT + FROM + " where l.publication_status='PUBLISHED' and b.deleted_at is null and l.slug in ("
                + marks(slugs.size()) + ")", slugs.toArray()))
            bySlug.put(book.slug(), book);
        return slugs.stream().filter(bySlug::containsKey).map(bySlug::get).toList();
    }

    public List<Collection> collections() {
        return jdbc.query("select slug,name from collection where active order by sort_order,id",
                (r, n) -> new Collection(r.getString(1), r.getString(2)));
    }

    public Collection collection(String slug) {
        return collections().stream().filter(c -> c.slug().equals(slug)).findFirst()
                .orElseThrow(() -> new AdminApiException(404, "not_found"));
    }

    public List<TopicSummary> topics() {
        return resolveTopics(false, null);
    }

    public TopicSummary topic(String slug) {
        List<TopicSummary> found = resolveTopics(false, slug);
        if (found.isEmpty())
            throw new AdminApiException(404, "not_found");
        return found.getFirst();
    }

    public Home home() {
        List<Shelf> shelves = new ArrayList<>();
        shelf(shelves, "NEWEST", "Sách mới đăng", "/sach", null, null, null);
        shelf(shelves, "CATEGORY:BOARD_BOOK", "Board books", "/sach?category=BOARD_BOOK", "BOARD_BOOK", null, null);
        shelf(shelves, "CATEGORY:PICTURE_BOOK", "Picture books", "/sach?category=PICTURE_BOOK", "PICTURE_BOOK", null, null);
        List<Collection> featuredTopics = jdbc.query(
                "select slug, name from topic where active and featured_on_home order by sort_order, id",
                (r, n) -> new Collection(r.getString(1), r.getString(2)));
        for (Collection tp : featuredTopics)
            shelf(shelves, "TOPIC:" + tp.slug(), tp.name(), "/chu-de/" + tp.slug(), null, null, tp.slug());
        for (Collection c : collections().stream().limit(2).toList())
            shelf(shelves, "COLLECTION:" + c.slug(), c.name(), "/bo-suu-tap/" + c.slug(), null, c.slug(), null);
        return new Home(shelves, heroBanners.published(), resolveTopics(true, null));
    }

    private List<TopicSummary> resolveTopics(boolean requireCover, String singleSlug) {
        record TopicRow(long id, String slug, String name, String description, long bookCount) {}
        List<TopicRow> rows = singleSlug == null
                ? jdbc.query("""
                        SELECT t.id, t.slug, t.name, t.description, COUNT(DISTINCT l.id) AS book_count
                        FROM topic t
                        JOIN listing_topic lt ON lt.topic_id = t.id
                        JOIN listing l ON l.id = lt.listing_id
                        JOIN book_copy b ON b.id = l.book_copy_id
                        WHERE t.active = TRUE
                          AND l.publication_status = 'PUBLISHED'
                          AND b.deleted_at IS NULL
                        GROUP BY t.id
                        ORDER BY t.sort_order ASC, t.name ASC, t.id ASC
                        """,
                        (r, n) -> new TopicRow(r.getLong("id"), r.getString("slug"), r.getString("name"),
                                r.getString("description"), r.getLong("book_count")))
                : jdbc.query("""
                        SELECT t.id, t.slug, t.name, t.description, COUNT(DISTINCT l.id) AS book_count
                        FROM topic t
                        LEFT JOIN listing_topic lt ON lt.topic_id = t.id
                        LEFT JOIN listing l ON l.id = lt.listing_id AND l.publication_status = 'PUBLISHED'
                        LEFT JOIN book_copy b ON b.id = l.book_copy_id AND b.deleted_at IS NULL
                        WHERE t.active = TRUE AND t.slug = ?
                        GROUP BY t.id
                        """,
                        (r, n) -> new TopicRow(r.getLong("id"), r.getString("slug"), r.getString("name"),
                                r.getString("description"), r.getLong("book_count")),
                        singleSlug);
        if (rows.isEmpty())
            return List.of();

        Long[] topicIds = rows.stream().map(TopicRow::id).toArray(Long[]::new);
        record CoverPick(long bookCopyId, String bookSlug, MediaRow media) {}
        Map<Long, CoverPick> picks = new HashMap<>();
        jdbc.query("""
                SELECT DISTINCT ON (t.id)
                       t.id AS topic_id, b.id AS book_copy_id, l.slug AS book_slug,
                       m.id AS media_id, m.alt, m.serving_generation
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
                    picks.put(rs.getLong("topic_id"), new CoverPick(
                            rs.getLong("book_copy_id"),
                            rs.getString("book_slug"),
                            new MediaRow(rs.getObject("media_id", UUID.class), "FRONT", rs.getString("alt"),
                                    rs.getObject("serving_generation", UUID.class))));
                },
                (Object) topicIds);

        List<Long> needVariants = picks.values().stream()
                .filter(p -> p.media().generation() != null)
                .map(CoverPick::bookCopyId)
                .distinct()
                .toList();
        Map<UUID, List<MediaReadService.Variant>> variants = needVariants.isEmpty()
                ? Map.of()
                : mediaReader.publicVariants(needVariants);

        List<TopicSummary> out = new ArrayList<>(rows.size());
        for (TopicRow row : rows) {
            CoverPick pick = picks.get(row.id());
            Media cover = pick == null ? null : pick.media().describe(pick.bookSlug(), variants);
            if (requireCover && cover == null)
                continue;
            out.add(new TopicSummary(Long.toString(row.id()), row.slug(), row.name(), row.description(),
                    row.bookCount(), cover));
        }
        return List.copyOf(out);
    }

    private List<String> normalizeTopicSlugs(List<String> rawTopics) {
        if (rawTopics == null || rawTopics.isEmpty())
            return List.of();
        var ordered = new LinkedHashSet<String>();
        for (String item : rawTopics) {
            if (item == null) continue;
            for (String part : item.split(",")) {
                String trimmed = part.trim().toLowerCase(Locale.ROOT);
                if (trimmed.isEmpty()) continue;
                if (trimmed.length() > 120 || !TOPIC_SLUG.matcher(trimmed).matches())
                    throw AdminApiException.field("topic", "Chủ đề không hợp lệ");
                ordered.add(trimmed);
            }
        }
        if (ordered.size() > 20)
            throw AdminApiException.field("topic", "Chọn tối đa 20 chủ đề");
        return List.copyOf(ordered);
    }

    private void shelf(List<Shelf> rows, String shelfKey, String title, String href, String category,
            String collection, String topic) {
        StringBuilder pinnedWhere = new StringBuilder(
                " join home_featured_item hfi on hfi.listing_id=l.id where hfi.shelf_key=? and l.publication_status='PUBLISHED' and b.deleted_at is null and b.availability='AVAILABLE'");
        List<Object> args = new ArrayList<>();
        args.add(shelfKey);
        if (category != null) {
            pinnedWhere.append(" and c.code=?");
            args.add(category);
        }
        if (collection != null) {
            pinnedWhere.append(
                    " and exists(select 1 from listing_collection lc join collection co on co.id=lc.collection_id where lc.listing_id=l.id and co.active and co.slug=?)");
            args.add(collection);
        }
        if (topic != null) {
            pinnedWhere.append(
                    " and exists(select 1 from listing_topic lt join topic tp on tp.id=lt.topic_id where lt.listing_id=l.id and tp.active and tp.slug=?)");
            args.add(topic);
        }
        List<Book> pinned = books(SELECT + FROM + pinnedWhere + " order by hfi.position asc limit 10", (Object[]) args.toArray());
        List<Book> combined = new ArrayList<>(pinned);
        if (combined.size() < 10) {
            Set<String> seenIds = new HashSet<>();
            for (Book b : combined)
                seenIds.add(b.id());
            List<Book> autoItems = list(Filter.shelf(category, topic), collection, true).items();
            for (Book b : autoItems) {
                if (combined.size() >= 10)
                    break;
                if (seenIds.add(b.id()))
                    combined.add(b);
            }
        }
        if (!combined.isEmpty())
            rows.add(new Shelf(title, href, List.copyOf(combined)));
    }
}
