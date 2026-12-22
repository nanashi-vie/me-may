package vn.memay.catalogue;

import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

import java.io.ByteArrayInputStream;
import java.util.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;

/** Bộ sưu tập is retired: old rows stay in the DB, nothing reads or writes them any more. */
class CollectionRetirementTest extends CatalogueTestSupport {
    @Value("${local.server.port}") int port;
    AdminHttpClient api, anon;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
        anon = new AdminHttpClient(port);
    }

    long listing(BookDtos.BookDetail b) {
        return jdbc.queryForObject("select id from listing where book_copy_id=?", Long.class, Long.parseLong(b.id()));
    }

    long collection(String slug) {
        return jdbc.queryForObject("insert into collection(name,slug,active) values(?,?,true) returning id", Long.class,
                "Bộ " + slug, slug);
    }

    long mappings(long listing) {
        return jdbc.queryForObject("select count(*) from listing_collection where listing_id=?", Long.class, listing);
    }

    Map<String, Object> body(BookDtos.BookDetail b, String publisher, List<String> collectionIds) {
        var w = new LinkedHashMap<String, Object>(JSON.convertValue(b, Map.class));
        for (String key : List.of("id", "bookCode", "slug", "publication", "availability", "publishedAt", "createdAt",
                "updatedAt", "media", "totalStock", "stock", "stockLimit", "internalNote", "unitPricePerKgVnd", "features"))
            w.remove(key);
        w.put("publisher", publisher);
        w.put("collectionIds", collectionIds);
        return w;
    }

    @Test void savingABookKeepsOldCollectionRows() throws Exception {
        var b = ready();
        long l = listing(b);
        jdbc.update("insert into listing_collection values(?,?)", l, collection("mua-he"));

        var first = api.send("PUT", "/api/v1/admin/books/" + b.id(), json(body(b, "NXB Một", List.of())), true);
        assertThat(first.statusCode()).as(first.body()).isEqualTo(200);
        assertThat(mappings(l)).isEqualTo(1);
        assertThat(tree(first).path("collectionIds").size()).isZero();

        var current = queries.detail(Long.parseLong(b.id()), owner);
        var second = api.send("PUT", "/api/v1/admin/books/" + b.id(),
                json(body(current, "NXB Hai", List.of("987654321"))), true);
        assertThat(second.statusCode()).as(second.body()).isEqualTo(200);
        assertThat(mappings(l)).isEqualTo(1);

        current = queries.detail(Long.parseLong(b.id()), owner);
        var unchanged = api.send("PUT", "/api/v1/admin/books/" + b.id(),
                json(body(current, "NXB Hai", List.of("987654321"))), true);
        assertThat(unchanged.statusCode()).isEqualTo(200);
        assertThat(tree(unchanged).path("version").asLong()).isEqualTo(current.version());
    }

    @Test void badCollectionIdIsAFieldError() throws Exception {
        var b = ready();
        for (var bad : List.of(List.of("abc"), List.of("1", "x2"))) {
            var r = api.send("PUT", "/api/v1/admin/books/" + b.id(), json(body(b, "NXB Một", bad)), true);
            assertThat(r.statusCode()).as(r.body()).isEqualTo(400);
            assertThat(tree(r).path("fieldErrors").has("collectionIds")).as(r.body()).isTrue();
        }
    }

    @Test void excelIgnoresTheCollectionColumn() throws Exception {
        var a = seed(owner, BookFixtures.write("Alpha", "PICTURE_BOOK", "HARDCOVER", 10000L, null, null, List.of(), List.of()));
        long la = listing(a);
        jdbc.update("insert into listing_collection values(?,?)", la, collection("moi-ve"));

        var export = api.download("/api/v1/admin/book-imports/export");
        assertThat(export.statusCode()).isEqualTo(200);
        var headers = BookImportSchema.V5_HEADERS;
        assertThat(headers).hasSize(25).contains("bo_suu_tap");
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(export.body()))) {
            var sheet = wb.getSheet("Sach");
            assertThat(sheet.getRow(0).getLastCellNum()).isEqualTo((short) 25);
            var cell = sheet.getRow(1).getCell(headers.indexOf("bo_suu_tap"));
            assertThat(cell == null ? "" : cell.getStringCellValue()).isEmpty();
        }

        var file = BookImportV5PreviewIntegrationTest.edit(export.body(), a.bookCode(), Map.of("bo_suu_tap", "khong-co;moi-ve"));
        var preview = api.multipart("/api/v1/admin/book-imports/preview", "sach.xlsx", file, Map.of(), true);
        assertThat(preview.statusCode()).as(preview.body()).isEqualTo(200);
        var doc = tree(preview).path("document");
        assertThat(doc.path("issues").size()).as(doc.toString()).isZero();
        assertThat(BookImportV5PreviewIntegrationTest.kinds(doc)).containsExactly("UNCHANGED");

        var row = BookImportV2Test.change(BookImportV2Test.values(), "bo_suu_tap", "khong-co");
        byte[] csv = BookImportV2Test.csv(List.of(row), BookImportV2Test.COLUMNS);
        var v2 = api.multipart("/api/v1/admin/book-imports/preview", "books.csv", csv, Map.of(), true);
        assertThat(v2.statusCode()).isEqualTo(200);
        var v2doc = tree(v2).path("document");
        assertThat(v2doc.path("issues").size()).as(v2doc.toString()).isZero();
        var confirm = api.multipart("/api/v1/admin/book-imports/confirm", "books.csv", csv,
                Map.of("fingerprint", v2doc.path("fingerprint").asString()), true);
        assertThat(confirm.statusCode()).as(confirm.body()).isEqualTo(201);
        assertThat(jdbc.queryForObject("select count(*) from listing_collection", Long.class)).isEqualTo(1);

        var options = api.send("GET", "/api/v1/admin/book-imports/options", null, false);
        assertThat(tree(options).path("collections").size()).isZero();
        assertThat(mappings(la)).isEqualTo(1);
    }

    @Test void homeHasNoCollectionShelf() throws Exception {
        var b = ready();
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=current_timestamp where id=?", listing(b));
        jdbc.update("insert into listing_collection values(?,?)", listing(b), collection("mua-he"));

        var home = anon.send("GET", "/api/v1/home", null, false);
        assertThat(home.statusCode()).isEqualTo(200);
        assertThat(home.body()).doesNotContain("/bo-suu-tap/");
        assertThat(tree(home).path("shelves").size()).isPositive();

        var pins = api.send("GET", "/api/v1/admin/home-featured", null, false);
        assertThat(pins.statusCode()).isEqualTo(200);
        assertThat(pins.body()).doesNotContain("COLLECTION:", "/bo-suu-tap/");
        var pin = api.send("PUT", "/api/v1/admin/home-featured", json(Map.of("version", 0,
                "shelves", List.of(Map.of("shelfKey", "COLLECTION:mua-he", "bookCodes", List.of(b.bookCode()))))), true);
        assertThat(pin.statusCode()).isEqualTo(400);

        assertThat(anon.send("GET", "/api/v1/sitemap", null, false).body()).doesNotContain("/bo-suu-tap/");
        // Retired: the public path is off the open list (sign-in required, 401) and admin has no route (404).
        assertThat(anon.send("GET", "/api/v1/collections", null, false).statusCode()).isEqualTo(401);
        assertThat(api.send("GET", "/api/v1/admin/collections", null, false).statusCode()).isEqualTo(404);
    }
}
