package vn.memay.catalogue;

import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

/** Scale check: ~700 books with realistic field sizes. Export then re-import must be 0 changes; 100 edits must commit. */
class BookImportV5ScaleIntegrationTest extends CatalogueTestSupport {
    static final int BOOKS = 700, EDITS = 100;
    @Value("${local.server.port}") int port;

    String text(Random rnd, int min, int max, boolean multiline) {
        var sb = new StringBuilder();
        int len = min + rnd.nextInt(max - min);
        while (sb.length() < len) sb.append("Câu chuyện nhỏ về chú gấu và những người bạn trong rừng, ").append(rnd.nextInt(1000)).append(multiline && rnd.nextInt(8) == 0 ? "\r\n" : " ");
        return sb.toString().strip(); // the editor trims, so stored text has no edge whitespace
    }

    @Test void exportReimportAndHundredUpdates() throws Exception {
        var rnd = new Random(7);
        var ages = List.of("AGE_0_3", "AGE_4_6", "AGE_7_9", "AGE_10_PLUS");
        var features = List.of("SOUND", "FLAP", "SLIDE", "POP_UP", "TOUCH", "SPIN");
        var cols = new ArrayList<Long>();
        for (int c = 0; c < 3; c++) cols.add(jdbc.queryForObject("insert into collection(name,slug,active) values(?,?,true) returning id", Long.class, "Bộ " + c, "bo-" + c));
        for (int b = 1; b <= 5; b++) jdbc.update("insert into book_storage_box(number) values(?) on conflict do nothing", b);
        long t0 = System.nanoTime();
        for (int i = 0; i < BOOKS; i++) {
            var myAges = new ArrayList<String>();
            for (var a : ages) if (rnd.nextInt(3) == 0) myAges.add(a);
            var w = new BookDtos.BookWrite("Sách thử số " + i + " " + text(rnd, 10, 40, false), String.format("%010d", 100000000L + i), "NXB " + (i % 9), "Tác giả " + (i % 37), "Tiếng Anh",
                    i % 4 == 0 ? "PAPERBACK" : "HARDCOVER", null, text(rnd, 0, 200, true), 20000L + i * 100L, 20000L + i * 100L + 5000, 150L + i % 300,
                    text(rnd, 300, 1500, true), i % 2 == 0 ? "PICTURE_BOOK" : "READING_PRACTICE", myAges, i % 3 == 0 ? "A1" : null, null,
                    rnd.nextInt(3) == 0 ? List.of(String.valueOf(cols.get(i % 3))) : List.of(), List.of(new BookDtos.VariantWrite(null, null, 1L)));
            var book = seed(owner, w);
            long listing = jdbc.queryForObject("select id from listing where book_copy_id=?", Long.class, Long.parseLong(book.id()));
            if (rnd.nextInt(3) == 0) jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,?,1)", listing, features.get(i % 6));
            if (i % 10 == 0) jdbc.update("update book_copy set storage_box_number=? where id=?", 1 + i % 5, Long.parseLong(book.id()));
        }
        var out = new StringBuilder("SCALE seed " + BOOKS + " books: " + (System.nanoTime() - t0) / 1_000_000 + " ms\n");
        var api = new AdminHttpClient(port); api.login("owner@catalogue.test");

        t0 = System.nanoTime();
        var export = api.download("/api/v1/admin/book-imports/export");
        long exportMs = (System.nanoTime() - t0) / 1_000_000;
        assertThat(export.statusCode()).isEqualTo(200);
        out.append("SCALE export: ").append(export.body().length).append(" bytes, ").append(exportMs).append(" ms\n");
        var dir = System.getenv("SCALE_OUT");
        if (dir != null) Files.write(Path.of(dir, "export.xlsx"), export.body());

        t0 = System.nanoTime();
        var p0 = api.multipart("/api/v1/admin/book-imports/preview", "sach.xlsx", export.body(), Map.of(), true);
        out.append("SCALE preview (0 changes): ").append((System.nanoTime() - t0) / 1_000_000).append(" ms\n");
        var doc0 = tree(p0).path("document");
        assertThat(doc0.path("issues").size()).as(doc0.path("issues").toString()).isZero();
        assertThat(doc0.path("items").size()).isEqualTo(BOOKS);
        var diff = new TreeMap<String, Integer>();var sample = new TreeMap<String, String>();
        for (var item : doc0.path("items")) if (!"UNCHANGED".equals(item.path("kind").asString()))
            for (var ch : item.path("changes")) { diff.merge(ch.path("column").asString(), 1, Integer::sum); sample.putIfAbsent(ch.path("column").asString(), ch.toString()); }
        assertThat(diff).as(sample.toString()).isEmpty();

        var saved = System.getenv("SCALE_EXCEL_SAVED");
        if (saved != null && Files.exists(Path.of(saved))) {
            t0 = System.nanoTime();
            var pe = api.multipart("/api/v1/admin/book-imports/preview", "sach.xlsx", Files.readAllBytes(Path.of(saved)), Map.of(), true);
            var de = tree(pe).path("document");
            var kinds = new TreeMap<String, Integer>();
            de.path("items").forEach(i -> kinds.merge(i.path("kind").asString(), 1, Integer::sum));
            out.append("SCALE excel-saved preview: status ").append(pe.statusCode()).append(" kinds ").append(kinds).append(" issues ").append(de.path("issues").size()).append(" ").append(de.path("issues").toString(), 0, Math.min(400, de.path("issues").toString().length())).append("\n");
        }

        byte[] edited;
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(export.body())); var os = new ByteArrayOutputStream()) {
            var sheet = wb.getSheet("Sach");
            int col = BookImportSchema.V5_HEADERS.indexOf("nha_xuat_ban");
            for (int r = 1; r <= EDITS; r++) sheet.getRow(r).getCell(col).setCellValue("NXB sửa " + r);
            wb.write(os); edited = os.toByteArray();
        }
        t0 = System.nanoTime();
        var p1 = api.multipart("/api/v1/admin/book-imports/preview", "sach.xlsx", edited, Map.of(), true);
        out.append("SCALE preview (").append(EDITS).append(" updates): ").append((System.nanoTime() - t0) / 1_000_000).append(" ms\n");
        var doc1 = tree(p1).path("document");
        assertThat(doc1.path("issues").size()).isZero();
        var kinds = new TreeMap<String, Integer>();
        doc1.path("items").forEach(i -> kinds.merge(i.path("kind").asString(), 1, Integer::sum));
        assertThat(kinds).containsEntry("UPDATE", EDITS).containsEntry("UNCHANGED", BOOKS - EDITS);

        t0 = System.nanoTime();
        var c = api.multipart("/api/v1/admin/book-imports/confirm", "sach.xlsx", edited, Map.of("fingerprint", doc1.path("fingerprint").asString()), true);
        out.append("SCALE confirm (").append(EDITS).append(" updates): ").append((System.nanoTime() - t0) / 1_000_000).append(" ms, status ").append(c.statusCode()).append("\n");
        assertThat(c.statusCode()).as(c.body()).isEqualTo(201);
        assertThat(jdbc.queryForObject("select count(*) from book_copy where publisher like 'NXB sửa %'", Long.class)).isEqualTo(EDITS);
        assertThat(jdbc.queryForObject("select count(*) from audit_event where action='UPDATE' and (after_data->>'source')='IMPORT'", Long.class)).isEqualTo(EDITS);
        System.out.println(out);
        if (dir != null) Files.writeString(Path.of(dir, "scale.txt"), out.toString());
    }
}
