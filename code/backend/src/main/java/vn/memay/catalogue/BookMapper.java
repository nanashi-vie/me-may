package vn.memay.catalogue;

import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.catalogue.BookDtos.*;
import vn.memay.listing.Listing;
import vn.memay.media.*;
import vn.memay.taxonomy.CategoryRepository;
import java.util.*;

@Component
public class BookMapper {
    @org.springframework.beans.factory.annotation.Autowired private vn.memay.common.PerformanceTimings timings = new vn.memay.common.PerformanceTimings(false);

        @org.springframework.beans.factory.annotation.Autowired private BookFeatureStore features;
        private final JdbcTemplate jdbc;
        private final BookVariantStore variants;
        private final CategoryRepository categories;
        private final BookMediaRepository media;

        public BookMapper(JdbcTemplate jdbc, CategoryRepository categories, BookMediaRepository media,
                        BookVariantStore variants) {
                this.variants = variants;
                this.jdbc = jdbc;
                this.categories = categories;
                this.media = media;
        }

        public BookDetail detail(BookCopy b, Listing l) {
            return timings.measure("mapping", () -> mapDetail(b,l));
        }
        private BookDetail mapDetail(BookCopy b, Listing l) {
                String category = l.categoryId == null ? null : categories.findById(l.categoryId).orElseThrow().code;
                var ages = jdbc.queryForList(
                                "select age_group from listing_age_group where listing_id=? order by case age_group when 'AGE_0_3' then 0 when 'AGE_4_6' then 1 when 'AGE_7_9' then 2 else 3 end",
                                String.class, l.id);
                var cols = jdbc.queryForList(
                                "select collection_id::text from listing_collection where listing_id=? order by collection_id",
                                String.class, l.id);
                var topics = jdbc.queryForList(
                                "select topic_id::text from listing_topic where listing_id=? order by topic_id",
                                String.class, l.id);
                var mediaRows = media.findByBookCopyIdAndState(b.id, MediaDtos.MediaState.ACTIVE);
                Map<UUID, MediaSourceInfo> sources = mediaRows.stream().anyMatch(m -> "LOCAL".equals(m.provider))
                                ? loadLocalSources(b.id)
                                : Map.of();
                var images = mediaRows.stream()
                                .sorted(Comparator.comparing(x -> x.role.ordinal()))
                                .map(m -> {
                                        String provider = m.provider == null ? "CLOUDINARY" : m.provider;
                                        MediaSourceInfo source = "LOCAL".equals(provider) ? sources.get(m.id) : null;
                                        return new MediaView(m.id.toString(), m.role,
                                                        m.alt, m.sourceRef,
                                                        "/api/v1/admin/books/" + b.id + "/media/" + m.role + "/content",
                                                        provider,
                                                        source != null ? source.status() : null,
                                                        source != null ? source.fileId() : null);
                                })
                                .toList();
                var stock = variants.read(b.id);
                return new BookDetail(b.id.toString(), b.bookCode, l.slug, b.version, b.title, b.isbn, b.publisher,
                                b.author,
                                b.language, b.binding, b.conditionGrade, b.conditionNote, l.priceMinVnd, l.priceMaxVnd,
                                b.weightG, l.description, category, ages,
                                l.readingLevel, l.readingVideoUrl, cols, l.publicationStatus, b.availability,
                                l.publishedAt,
                                b.createdAt, b.updatedAt, images, stock,
                                stock.stream().mapToLong(VariantView::stock).sum(), b.unitPricePerKgVnd, features.read(l.id), b.storageBoxNumber, topics);
        }

        public BookDetail published(BookDetail d,java.time.Instant publishedAt) {
                return new BookDetail(d.id(),d.bookCode(),d.slug(),d.version(),d.title(),d.isbn(),d.publisher(),
                        d.author(),d.language(),d.binding(),d.conditionGrade(),d.conditionNote(),d.priceMinVnd(),
                        d.priceMaxVnd(),d.weightG(),d.description(),d.categoryCode(),d.ageGroups(),d.readingLevel(),
                        d.readingVideoUrl(),d.collectionIds(),Publication.PUBLISHED,d.availability(),publishedAt,
                        d.createdAt(),d.updatedAt(),d.media(),d.variants(),d.totalStock(),d.unitPricePerKgVnd(),d.features(),d.storageBoxNumber(),d.topicIds());
        }

        public BookWrite write(BookDetail d) {
                return new BookWrite(d.title(), d.isbn(), d.publisher(), d.author(), d.language(), d.binding(),
                                d.conditionGrade(), d.conditionNote(), d.priceMinVnd(), d.priceMaxVnd(), d.weightG(),
                                d.description(), d.categoryCode(), d.ageGroups(),
                                d.readingLevel(), d.readingVideoUrl(), d.collectionIds(),
                                d.variants().stream().map(v -> new VariantWrite(v.id(), v.name(), v.stock())).toList());
        }

        private record MediaSourceInfo(String status, String fileId) {}

        private Map<UUID, MediaSourceInfo> loadLocalSources(long bookCopyId) {
                var result = new HashMap<UUID, MediaSourceInfo>();
                jdbc.query("""
                                SELECT m.id, sb.status, sb.file_id, sb.sha256 AS binding_sha, g.input_sha256 AS gen_sha
                                FROM book_media m
                                LEFT JOIN image_generation g ON g.id = m.serving_generation
                                LEFT JOIN image_source_binding sb ON sb.media_id = m.id
                                WHERE m.book_copy_id = ? AND m.state = 'ACTIVE' AND m.provider = 'LOCAL'
                                """, rs -> {
                        String raw = rs.getString("status");
                        String genSha = rs.getString("gen_sha");
                        String bindingSha = rs.getString("binding_sha");
                        String effective = raw == null
                                        ? "UNVERIFIED"
                                        : ("VERIFIED".equals(raw) && (genSha == null || !genSha.equals(bindingSha))
                                                        ? "SOURCE_CHANGED"
                                                        : raw);
                        result.put(rs.getObject("id", UUID.class),
                                        new MediaSourceInfo(effective, rs.getString("file_id")));
                }, bookCopyId);
                return result;
        }
}
