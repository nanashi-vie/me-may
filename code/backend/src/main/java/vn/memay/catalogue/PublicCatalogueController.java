package vn.memay.catalogue;

import org.springframework.web.bind.annotation.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import java.net.URI;
import java.util.List;
import vn.memay.catalogue.PublicCatalogueDtos.*;
import vn.memay.taxonomy.TaxonomyService;
import vn.memay.taxonomy.TaxonomyDtos.Taxonomy;
import vn.memay.media.MediaReadService;
import java.util.UUID;
import vn.memay.media.MediaDtos.MediaRole;
import vn.memay.common.AdminApiException;

@RestController
@RequestMapping("/api/v1")
public class PublicCatalogueController {
    private final PublicCatalogueService catalogue;
    private final TaxonomyService taxonomy;
    private final JdbcTemplate jdbc;
    private final MediaReadService media;
    private final Contact contact;
    private final vn.memay.cache.PublicCacheInvalidation publicCache;

    public PublicCatalogueController(PublicCatalogueService catalogue, TaxonomyService taxonomy, JdbcTemplate jdbc,
            MediaReadService media, @Value("${CONTACT_ZALO_HOTLINE_URL:}") String hotline,
            @Value("${CONTACT_ZALO_GROUP_URL:}") String group, vn.memay.cache.PublicCacheInvalidation publicCache) {
        this.catalogue = catalogue;
        this.publicCache = publicCache;
        this.taxonomy = taxonomy;
        this.jdbc = jdbc;
        this.media = media;
        this.contact = new Contact(zalo(hotline), zalo(group));
    }

    private static String zalo(String value) {
        if (value == null || value.isBlank())
            return null;
        try {
            URI u = URI.create(value);
            if (!"https".equals(u.getScheme()) || !"zalo.me".equals(u.getHost()) || u.getUserInfo() != null
                    || u.getPort() != -1)
                throw new IllegalArgumentException();
            return u.toASCIIString();
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Contact URL must be https://zalo.me/...");
        }
    }

    @GetMapping("/books")
    public BookDtos.Page<Book> books(@RequestParam(required = false) String q,
            @RequestParam(required = false) String category, @RequestParam(required = false) String binding,
            @RequestParam(name = "age", required = false) List<String> ages,
            @RequestParam(name = "price", required = false) List<String> prices,
            @RequestParam(name = "level", required = false) List<String> levels,
            @RequestParam(name = "feature", required = false) List<String> features,
            @RequestParam(name = "topic", required = false) List<String> topics,
            @RequestParam(defaultValue = "newest") String sort, @RequestParam(defaultValue = "0") int page) {
        return catalogue.list(new PublicCatalogueService.Filter(q, category, binding, ages, prices, levels, features, topics, sort, page), null);
    }

    @GetMapping("/books/{slug}")
    public Book detail(@PathVariable String slug) {
        return catalogue.detail(slug);
    }

    @GetMapping("/books/{slug}/related")
    public RelatedBooks related(@PathVariable String slug) {
        return catalogue.related(slug);
    }

    @GetMapping("/books/lookup")
    public List<Book> lookup(@RequestParam(name = "code", required = false) List<String> codes) {
        return catalogue.lookup(codes);
    }

    @GetMapping("/books/suggest")
    public SearchSuggestions suggest(@RequestParam(required = false) String q) {
        return catalogue.suggest(q);
    }

    @GetMapping("/collections")
    public List<Collection> collections() {
        return catalogue.collections();
    }

    @GetMapping("/collections/{slug}")
    public CollectionPage collection(@PathVariable String slug, @RequestParam(required = false) String q,
            @RequestParam(required = false) String category, @RequestParam(required = false) String binding,
            @RequestParam(name = "age", required = false) List<String> ages,
            @RequestParam(name = "price", required = false) List<String> prices,
            @RequestParam(name = "level", required = false) List<String> levels,
            @RequestParam(name = "feature", required = false) List<String> features,
            @RequestParam(defaultValue = "newest") String sort, @RequestParam(defaultValue = "0") int page) {
        return new CollectionPage(catalogue.collection(slug),
                catalogue.list(new PublicCatalogueService.Filter(q, category, binding, ages, prices, levels, features, null, sort, page),
                        slug));
    }

    @GetMapping("/topics")
    public List<TopicSummary> topics() {
        return catalogue.topics();
    }

    @GetMapping("/topics/{slug}")
    public TopicPage topic(@PathVariable String slug, @RequestParam(required = false) String q,
            @RequestParam(required = false) String category, @RequestParam(required = false) String binding,
            @RequestParam(name = "age", required = false) List<String> ages,
            @RequestParam(name = "price", required = false) List<String> prices,
            @RequestParam(name = "level", required = false) List<String> levels,
            @RequestParam(name = "feature", required = false) List<String> features,
            @RequestParam(defaultValue = "newest") String sort, @RequestParam(defaultValue = "0") int page) {
        return new TopicPage(catalogue.topic(slug),
                catalogue.list(new PublicCatalogueService.Filter(q, category, binding, ages, prices, levels, features, List.of(slug), sort, page),
                        null));
    }

    public record SitemapEntry(String path, java.time.Instant lastModified) {
    }

    /** Public pages for search engines; the worker renders it as /sitemap.xml with the request origin. */
    @GetMapping("/sitemap")
    public List<SitemapEntry> sitemap() {
        var entries = new java.util.ArrayList<SitemapEntry>();
        entries.add(new SitemapEntry("/", null));
        entries.add(new SitemapEntry("/sach", null));
        for (String page : List.of("/ve-chung-toi", "/chinh-sach-bao-mat", "/dieu-khoan-su-dung", "/van-chuyen-doi-tra"))
            entries.add(new SitemapEntry(page, null));
        entries.add(new SitemapEntry("/combo-sach", null));
        entries.addAll(jdbc.query("SELECT name,code,updated_at FROM combo WHERE status='PUBLISHED' ORDER BY id",
                (r, i) -> new SitemapEntry("/combo-sach/" + BookUrls.slug(r.getString(1), r.getString(2)),
                        r.getTimestamp(3).toInstant())));
        catalogue.collections().forEach(c -> entries.add(new SitemapEntry("/bo-suu-tap/" + c.slug(), null)));
        catalogue.topics().stream().filter(t -> t.bookCount() > 0)
                .forEach(t -> entries.add(new SitemapEntry("/chu-de/" + t.slug(), null)));
        entries.addAll(jdbc.query("""
                SELECT b.title,b.book_code,l.updated_at FROM listing l JOIN book_copy b ON b.id=l.book_copy_id
                WHERE l.publication_status='PUBLISHED' AND b.deleted_at IS NULL ORDER BY l.id
                """, (r, i) -> new SitemapEntry("/sach/" + BookUrls.slug(r.getString(1), r.getString(2)),
                r.getTimestamp(3).toInstant())));
        return entries;
    }

    @GetMapping("/taxonomy")
    public Taxonomy taxonomy() {
        return taxonomy.forCustomers();
    }

    @GetMapping("/home")
    public Home home() {
        return catalogue.home();
    }

    @GetMapping("/cache-policy")
    public java.util.Map<String, Object> cachePolicy() {
        java.time.Instant now = jdbc.queryForObject("select current_timestamp", (r, n) -> r.getTimestamp(1).toInstant());
        List<java.sql.Timestamp> transitions = jdbc.queryForList(
                "select t from flash_sale_campaign, unnest(array[starts_at, ends_at]) t where t>current_timestamp order by t limit 1",
                java.sql.Timestamp.class);
        java.time.Instant expires = now != null ? now.plusSeconds(30) : java.time.Instant.now().plusSeconds(30);
        for (java.sql.Timestamp transition : transitions)
            if (transition != null && transition.toInstant().isBefore(expires)) expires = transition.toInstant();
        return java.util.Map.of("enabled", publicCache.enabled(), "expiresAt", expires.toString(),
                "serverNow", now != null ? now.toString() : "");
    }

    @GetMapping("/contact")
    public Contact contact() {
        return contact;
    }

    private record Image(UUID id, UUID generation, String key) {}

    @GetMapping("/books/{slug}/media/{role}")
    public ResponseEntity<StreamingResponseBody> image(@PathVariable String slug, @PathVariable MediaRole role,
            @RequestParam(defaultValue = "640") int size, @RequestParam(defaultValue = "jpg") String format,
            @RequestParam(required = false) String v) {
        if (!List.of(320, 480, 640, 1400).contains(size) || !List.of("jpg", "webp").contains(format))
            throw AdminApiException.field("variant", "Kích thước hoặc định dạng ảnh không hợp lệ");
        if (role != role.canonical()) throw new AdminApiException(404, "not_found");
        var images = jdbc.query("""
                SELECT m.id,m.serving_generation,m.storage_public_id
                FROM book_media m JOIN book_copy b ON b.id=m.book_copy_id
                JOIN listing l ON l.book_copy_id=b.id
                WHERE l.slug=? AND l.publication_status='PUBLISHED' AND b.deleted_at IS NULL
                  AND m.state='ACTIVE' AND m.role=?
                """, (r, i) -> new Image(r.getObject("id", UUID.class),
                        r.getObject("serving_generation", UUID.class), r.getString("storage_public_id")),
                slug, role.name());
        if (images.isEmpty()) throw new AdminApiException(404, "not_found");
        var image = images.getFirst();
        String version = (image.generation() == null ? image.id() : image.generation()).toString();
        if ((v != null || image.generation() != null) && !version.equals(v))
            throw new AdminApiException(404, "not_found");
        var content = media.openPublic(image.id(), image.generation(), image.key(), size, format);
        StreamingResponseBody body = output -> {
            try (var input = content.stream()) {
                input.transferTo(output);
            }
        };
        var response = ResponseEntity.ok().header("Content-Type", format.equals("webp") ? "image/webp" : "image/jpeg")
                .header("Cache-Control", "no-store")
                .header("X-Memay-Public-Cache", publicCache.enabled() && v != null ? "30" : "0")
                .header("X-Content-Type-Options", "nosniff");
        if (content.bytes() >= 0) response.contentLength(content.bytes());
        return response.body(body);
    }
}
