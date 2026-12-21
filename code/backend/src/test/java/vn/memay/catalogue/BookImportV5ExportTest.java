package vn.memay.catalogue;

import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.catalogue.BookImportDtos.ImportOptions;
import vn.memay.support.*;
import vn.memay.taxonomy.TaxonomyService;
import java.io.ByteArrayInputStream;
import java.util.*;
import static org.assertj.core.api.Assertions.*;

class BookImportV5ExportTest extends CatalogueTestSupport {
    @Value("${local.server.port}") int port;
    @Autowired BookImportV5Export export;
    @Autowired TaxonomyService taxonomy;

    ImportOptions options() { return new ImportOptions(taxonomy.get(), List.of()); }

    long listingId(BookDtos.BookDetail book) {
        return jdbc.queryForObject("select id from listing where book_copy_id=?", Long.class, Long.parseLong(book.id()));
    }

    BookDtos.BookDetail book(String title, List<String> ages, List<String> collections) {
        return seed(owner, BookFixtures.write(title, "PICTURE_BOOK", "HARDCOVER", 10000L, null, null, ages, collections));
    }

    @Test void exportsEveryLiveBookWithCanonicalCells() throws Exception {
        var first = book("Alpha", List.of("AGE_4_6", "AGE_0_3"), List.of());
        long collection = jdbc.queryForObject("insert into collection(name,slug,active) values('Mới về','moi-ve',true) returning id", Long.class);
        long listing = listingId(first);
        jdbc.update("insert into listing_collection values(?,?)", listing, collection);
        jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'POP_UP',1),(?,'SOUND',2)", listing, listing);
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=now(),description=? where id=?", "Dòng một\nDòng hai", listing);
        jdbc.update("update book_copy set isbn='0123456789',condition_grade='HIGH_FRESHNESS' where id=?", Long.parseLong(first.id()));
        var second = book("Beta", List.of(), List.of());
        var trashed = book("Gamma", List.of(), List.of());
        jdbc.update("update book_copy set deleted_at=now() where id=?", Long.parseLong(trashed.id()));

        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(export.render(options())))) {
            var sheet = wb.getSheet("Sach");
            var headers = new ArrayList<String>();
            sheet.getRow(0).forEach(c -> headers.add(c.getStringCellValue()));
            assertThat(headers).isEqualTo(BookImportSchema.V5_HEADERS);
            assertThat(sheet.getLastRowNum()).isEqualTo(2);
            var row = sheet.getRow(1);
            java.util.function.Function<String, org.apache.poi.ss.usermodel.Cell> cell = h -> row.getCell(headers.indexOf(h));
            assertThat(cell.apply("ma_sach").getStringCellValue()).isEqualTo(first.bookCode());
            assertThat(sheet.getRow(2).getCell(0).getStringCellValue()).isEqualTo(second.bookCode());
            assertThat(cell.apply("isbn").getCellType()).isEqualTo(CellType.STRING);
            assertThat(cell.apply("isbn").getStringCellValue()).isEqualTo("0123456789");
            assertThat(cell.apply("do_tuoi").getStringCellValue()).isEqualTo("0–3;4–6");
            assertThat(cell.apply("trang_thai").getStringCellValue()).isEqualTo("Công khai");
            assertThat(cell.apply("phien_ban").getStringCellValue()).isEqualTo(String.valueOf(first.version()));
            assertThat(cell.apply("mo_ta_sach").getStringCellValue()).isEqualTo("Dòng một\nDòng hai");
            assertThat(cell.apply("bo_suu_tap") == null ? "" : cell.apply("bo_suu_tap").getStringCellValue()).isEmpty();
            assertThat(cell.apply("dac_diem").getStringCellValue()).isEqualTo("Pop-up;Âm thanh");
            assertThat(cell.apply("the_loai").getStringCellValue()).isEqualTo("Picture book");
            assertThat(cell.apply("kieu_bia").getStringCellValue()).isEqualTo("Hardcover");
            assertThat(cell.apply("tinh_trang").getStringCellValue()).isEqualTo("Độ mới cao");
            assertThat(cell.apply("ton_kho").getStringCellValue()).isEqualTo("1");
            assertThat(sheet.getRow(2).getCell(headers.indexOf("trang_thai")).getStringCellValue()).isEqualTo("Chưa xuất bản");
            assertThat(sheet.getPaneInformation().isFreezePane()).isTrue();
        }
    }

    @Test void snapshotKeepsCanonicalCodesAndLoadsDeletedByCode() {
        var first = book("Alpha", List.of("AGE_4_6", "AGE_0_3"), List.of());
        long listing = listingId(first);
        jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'POP_UP',1),(?,'SOUND',2)", listing, listing);
        jdbc.update("update book_copy set condition_grade='MINOR_FLAWS',deleted_at=now() where id=?", Long.parseLong(first.id()));
        var snapshot = new BookImportV5Snapshot(jdbc);
        assertThat(snapshot.loadAll()).isEmpty();
        var current = snapshot.load(List.of(first.bookCode(), "MM-999999")).get(first.bookCode());
        assertThat(current.deleted()).isTrue();
        assertThat(current.cells()).containsEntry("do_tuoi", "AGE_0_3;AGE_4_6").containsEntry("dac_diem", "POP_UP;SOUND")
                .containsEntry("tinh_trang", "MINOR_FLAWS").containsEntry("the_loai", "PICTURE_BOOK").containsEntry("isbn", "same-isbn");
        assertThat(current.cells().keySet()).containsExactlyElementsOf(BookImportSchema.V5_EDITABLE);
        assertThat(BookImportV5Export.label(options(), "do_tuoi", "AGE_0_3;AGE_4_6")).isEqualTo("0–3;4–6");
        assertThat(BookImportV5Export.label(options(), "tinh_trang", "VERY_GOOD")).isEqualTo("VERY_GOOD");
    }

    @Test void staffCannotExport() throws Exception {
        var api = new AdminHttpClient(port);
        api.login("staff@catalogue.test");
        assertThat(api.download("/api/v1/admin/book-imports/export").statusCode()).isEqualTo(403);
        api.login("owner@catalogue.test");
        var ok = api.download("/api/v1/admin/book-imports/export");
        assertThat(ok.statusCode()).isEqualTo(200);
        assertThat(ok.headers().firstValue("cache-control").orElse("")).contains("no-store");
        assertThat(ok.headers().firstValue("content-disposition").orElse("")).matches("attachment; filename=\"me-may-sach-\\d{8}-\\d{4}\\.xlsx\"");
    }

    @Test void storedCollectionExportsEmpty() throws Exception {
        var b = book("Alpha", List.of(), List.of());
        long collection = jdbc.queryForObject("insert into collection(name,slug,active) values('Tắt','tat',true) returning id", Long.class);
        jdbc.update("insert into listing_collection values(?,?)", listingId(b), collection);
        jdbc.update("update collection set active=false where id=?", collection);
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(export.render(options())))) {
            var sheet = wb.getSheet("Sach");
            var cell = sheet.getRow(1).getCell(BookImportSchema.V5_HEADERS.indexOf("bo_suu_tap"));
            assertThat(cell == null ? "" : cell.getStringCellValue()).isEmpty();
        }
    }

    @Test void exportReadsBackAsSnapshotCells() throws Exception {
        var first = book("Alpha", List.of("AGE_4_6", "AGE_0_3"), List.of());
        long collection = jdbc.queryForObject("insert into collection(name,slug,active) values('Mới về','moi-ve',true) returning id", Long.class);
        long listing = listingId(first);
        jdbc.update("insert into listing_collection values(?,?)", listing, collection);
        jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'SOUND',1),(?,'POP_UP',2)", listing, listing);
        jdbc.update("update listing set description=?,reading_level='A1' where id=?", "Dòng một\r\nDòng hai", listing);
        jdbc.update("insert into book_storage_box(number) values(7) on conflict do nothing");
        jdbc.update("update book_copy set isbn='0123456789',condition_grade='MINOR_FLAWS',weight_g=250,unit_price_per_kg_vnd=80000,storage_box_number=7 where id=?", Long.parseLong(first.id()));
        book("Beta", List.of(), List.of());
        var opts = new ImportOptions(taxonomy.get(), List.of(new BookImportDtos.CollectionOption("moi-ve", "Mới về")));
        var rows = new BookImportParser().parse("a.xlsx", export.render(opts));
        var read = new BookImportV5Reader().read(rows, opts);
        assertThat(read.issues()).isEmpty();
        var current = new BookImportV5Snapshot(jdbc).loadAll();
        assertThat(read.rows()).hasSize(current.size()).hasSize(2);
        for (int i = 0; i < current.size(); i++) {
            assertThat(read.rows().get(i).bookCode()).isEqualTo(current.get(i).bookCode());
            assertThat(read.rows().get(i).version()).isEqualTo(current.get(i).version());
            assertThat(read.rows().get(i).cells()).isEqualTo(current.get(i).cells());
        }
    }
}
