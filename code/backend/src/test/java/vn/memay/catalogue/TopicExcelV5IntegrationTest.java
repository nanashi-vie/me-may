package vn.memay.catalogue;

import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

import java.io.*;
import java.util.*;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;

class TopicExcelV5IntegrationTest extends CatalogueTestSupport {
    @Value("${local.server.port}")
    int port;
    AdminHttpClient api;

    @BeforeEach
    void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    private byte[] export() throws Exception {
        var r = api.download("/api/v1/admin/book-imports/export");
        assertThat(r.statusCode()).isEqualTo(200);
        return r.body();
    }

    @Test
    void exportAndImportSupport25ColTopicsAnd24ColLegacyFiles() throws Exception {
        var book = seed(owner, BookFixtures.write("Sách Chủ Đề Excel", "PICTURE_BOOK", "HARDCOVER", 10000L, null, null,
                List.of(), List.of()));
        long listingId = jdbc.queryForObject("select id from listing where book_copy_id=?", Long.class,
                Long.parseLong(book.id()));
        long tSport = jdbc.queryForObject("insert into topic(name,slug,active) values('Thể thao','the-thao',true) returning id",
                Long.class);
        jdbc.update("insert into topic(name,slug,active) values('Công chúa','cong-chua',true)");
        jdbc.update("insert into listing_topic(listing_id,topic_id) values (?,?)", listingId, tSport);

        // Export has 25 headers with chu_de right after bo_suu_tap
        byte[] exported = export();
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(exported))) {
            var sheet = wb.getSheet("Sach");
            List<String> headers = new ArrayList<>();
            sheet.getRow(0).forEach(c -> headers.add(c.getStringCellValue()));
            assertThat(headers).hasSize(25).isEqualTo(BookImportSchema.V5_HEADERS);
            int topicIdx = headers.indexOf("chu_de");
            assertThat(topicIdx).isEqualTo(headers.indexOf("bo_suu_tap") + 1);
            assertThat(sheet.getRow(1).getCell(topicIdx).getStringCellValue()).isEqualTo("the-thao");
        }

        // Reject unknown chu_de in 25-column import
        byte[] bad = BookImportV5PreviewIntegrationTest.edit(exported, book.bookCode(), Map.of("chu_de", "khong-ton-tai"));
        var badPreview = tree(api.multipart("/api/v1/admin/book-imports/preview", "sach.xlsx", bad, Map.of(), true));
        assertThat(badPreview.path("document").path("issues").toString()).contains("chu_de").contains("reference");

        // Update existing book's topic & create NEW row with topic via 25-col import
        byte[] valid25 = BookImportV5PreviewIntegrationTest.edit(exported, book.bookCode(), Map.of("chu_de", "Công chúa"));
        valid25 = BookImportV5PreviewIntegrationTest.edit(valid25, null, Map.of(
                "ten_sach", "Sách Mới Có Chủ Đề",
                "the_loai", "Chapter",
                "kieu_bia", "Paperback",
                "trong_luong_g", "250",
                "don_gia_kg", "80000",
                "chu_de", "Thể thao;Công chúa"));
        var p25 = tree(api.multipart("/api/v1/admin/book-imports/preview", "sach.xlsx", valid25, Map.of(), true));
        String fp25 = p25.path("document").path("fingerprint").asString();
        assertThat(p25.path("document").path("issues").size()).as(p25.toString()).isZero();
        var c25 = api.multipart("/api/v1/admin/book-imports/confirm", "sach.xlsx", valid25, Map.of("fingerprint", fp25), true);
        assertThat(c25.statusCode()).as(c25.body()).isEqualTo(201);

        assertThat(jdbc.queryForList(
                "select t.slug from listing_topic lt join topic t on t.id=lt.topic_id where lt.listing_id=? order by t.slug",
                String.class, listingId)).containsExactly("cong-chua");
        long newListingId = jdbc.queryForObject(
                "select l.id from listing l join book_copy b on b.id=l.book_copy_id where b.title='Sách Mới Có Chủ Đề'",
                Long.class);
        assertThat(jdbc.queryForList(
                "select t.slug from listing_topic lt join topic t on t.id=lt.topic_id where lt.listing_id=? order by t.slug",
                String.class, newListingId)).containsExactly("cong-chua", "the-thao");

        // Legacy 24-column V5 file (missing chu_de column) updates another field WITHOUT wiping existing topics
        byte[] refreshed = export();
        byte[] legacy24;
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(refreshed)); var out = new ByteArrayOutputStream()) {
            var sheet = wb.getSheet("Sach");
            int chuDeIdx = BookImportSchema.V5_HEADERS.indexOf("chu_de");
            int pubIdx = BookImportSchema.V5_HEADERS.indexOf("nha_xuat_ban");
            for (int r = 0; r <= sheet.getLastRowNum(); r++) {
                var row = sheet.getRow(r);
                if (row == null) continue;
                if (r > 0 && book.bookCode().equals(row.getCell(0).getStringCellValue())) {
                    var pubCell = row.getCell(pubIdx);
                    if (pubCell == null) pubCell = row.createCell(pubIdx, CellType.STRING);
                    pubCell.setCellValue("NXB Giữ Chủ Đề");
                }
                int lastCol = row.getLastCellNum();
                for (int c = chuDeIdx; c < lastCol - 1; c++) {
                    var next = row.getCell(c + 1);
                    var cur = row.getCell(c);
                    if (cur == null) cur = row.createCell(c, CellType.STRING);
                    cur.setCellValue(next == null ? "" : next.getStringCellValue());
                }
                if (lastCol > 0 && row.getCell(lastCol - 1) != null) {
                    row.removeCell(row.getCell(lastCol - 1));
                }
            }
            wb.write(out);
            legacy24 = out.toByteArray();
        }
        var p24 = tree(api.multipart("/api/v1/admin/book-imports/preview", "legacy24.xlsx", legacy24, Map.of(), true));
        assertThat(p24.path("document").path("issues").size()).as(p24.toString()).isZero();
        String fp24 = p24.path("document").path("fingerprint").asString();
        var c24 = api.multipart("/api/v1/admin/book-imports/confirm", "legacy24.xlsx", legacy24, Map.of("fingerprint", fp24), true);
        assertThat(c24.statusCode()).as(c24.body()).isEqualTo(201);
        assertThat(jdbc.queryForObject("select publisher from book_copy where id=?", String.class, Long.parseLong(book.id())))
                .isEqualTo("NXB Giữ Chủ Đề");
        assertThat(jdbc.queryForList(
                "select t.slug from listing_topic lt join topic t on t.id=lt.topic_id where lt.listing_id=? order by t.slug",
                String.class, listingId)).containsExactly("cong-chua");
    }
}
