package vn.memay.catalogue;

import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import tools.jackson.databind.JsonNode;
import vn.memay.support.*;
import java.io.*;
import java.util.*;
import static vn.memay.support.AdminHttpClient.*;
import static org.assertj.core.api.Assertions.*;

class BookImportV5PreviewIntegrationTest extends CatalogueTestSupport {
    @Value("${local.server.port}") int port;
    AdminHttpClient api;
    @org.springframework.beans.factory.annotation.Autowired BookImportService service;
    @org.springframework.beans.factory.annotation.Autowired BookImportV5Plan plan;
    static final List<String> H=BookImportSchema.V5_HEADERS;

    @BeforeEach void login() throws Exception { api=new AdminHttpClient(port);api.login("owner@catalogue.test"); }

    long listing(BookDtos.BookDetail b) { return jdbc.queryForObject("select id from listing where book_copy_id=?",Long.class,Long.parseLong(b.id())); }
    BookDtos.BookDetail book(String title) {
        return seed(owner,BookFixtures.write(title,"PICTURE_BOOK","HARDCOVER",10000L,null,null,List.of(),List.of()));
    }
    byte[] export() throws Exception {
        var r=api.download("/api/v1/admin/book-imports/export");assertThat(r.statusCode()).isEqualTo(200);return r.body();
    }
    /** Edits cells of the row whose ma_sach is code (null code = append a new row). */
    static byte[] edit(byte[] xlsx,String code,Map<String,String> values) throws Exception {
        try(var wb=new XSSFWorkbook(new ByteArrayInputStream(xlsx));var out=new ByteArrayOutputStream()) {
            var sheet=wb.getSheet("Sach");org.apache.poi.ss.usermodel.Row target=null;
            if(code==null)target=sheet.createRow(sheet.getLastRowNum()+1);
            else for(int r=1;r<=sheet.getLastRowNum();r++)if(code.equals(sheet.getRow(r).getCell(0).getStringCellValue()))target=sheet.getRow(r);
            assertThat(target).isNotNull();
            for(var e:values.entrySet()) {
                var cell=target.getCell(H.indexOf(e.getKey()));if(cell==null)cell=target.createCell(H.indexOf(e.getKey()));
                cell.setCellValue(e.getValue());
            }
            wb.write(out);return out.toByteArray();
        }
    }
    JsonNode preview(byte[] xlsx) throws Exception {
        var r=api.multipart("/api/v1/admin/book-imports/preview","sach.xlsx",xlsx,Map.of(),true);
        assertThat(r.statusCode()).as(r.body()).isEqualTo(200);return tree(r).path("document");
    }
    static List<String> kinds(JsonNode doc) { var out=new ArrayList<String>();doc.path("items").forEach(i->out.add(i.path("kind").asString()));return out; }
    static JsonNode item(JsonNode doc,String code) {
        for(var i:doc.path("items"))if(code.equals(i.path("bookCode").asString()))return i;
        throw new AssertionError("no item "+code);
    }
    static Map<String,List<String>> changes(JsonNode item) {
        var out=new LinkedHashMap<String,List<String>>();
        item.path("changes").forEach(c->out.put(c.path("column").asString(),List.of(c.path("before").asString(),c.path("after").asString())));
        return out;
    }
    static List<String> issueCodes(JsonNode doc) {
        var out=new ArrayList<String>();doc.path("issues").forEach(i->out.add(i.path("column").asString()+"/"+i.path("code").asString()+"@"+i.path("row").asInt()));return out;
    }
    long count(String table) { return jdbc.queryForObject("select count(*) from "+table,Long.class); }

    @Test void storedTextWithOuterSpacesRoundTripsAsUnchanged() throws Exception {
        var a=book("Padded");
        jdbc.update("update book_copy set title=?,author=? where id=?","  Padded Title ","Tác giả  ",Long.parseLong(a.id()));
        jdbc.update("update listing set description=? where id=?","  Mô tả có khoảng trắng \n",listing(a));
        var doc=preview(export());
        assertThat(doc.path("issues").size()).as(doc.toString()).isZero();
        assertThat(kinds(doc)).containsExactly("UNCHANGED");
    }

    @Test void exportThenImportUnchangedIsAllUnchanged() throws Exception {
        var a=ready();long la=listing(a);
        jdbc.update("insert into book_storage_box(number) values(7) on conflict do nothing");
        long active=jdbc.queryForObject("insert into collection(name,slug,active) values('Mới về','moi-ve',true) returning id",Long.class);
        long inactive=jdbc.queryForObject("insert into collection(name,slug,active) values('Tắt','tat',true) returning id",Long.class);
        jdbc.update("insert into listing_collection values(?,?)",la,active);
        jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'SOUND',1),(?,'POP_UP',2)",la,la);
        jdbc.update("insert into listing_age_group values(?,'AGE_0_3')",la);
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=now(),description=?,reading_level='A1',reading_video_url='https://youtu.be/abc' where id=?","Dòng một\nDòng hai",la);
        jdbc.update("update book_copy set isbn='0123456789',language='Tiếng Anh',condition_grade='HIGH_FRESHNESS',weight_g=450,unit_price_per_kg_vnd=80000,storage_box_number=7 where id=?",Long.parseLong(a.id()));
        var b=book("Beta");jdbc.update("insert into listing_collection values(?,?)",listing(b),inactive);
        jdbc.update("update collection set active=false where id=?",inactive);
        var c=book("Gamma");jdbc.update("update book_copy set condition_grade='VERY_GOOD' where id=?",Long.parseLong(c.id()));
        long books=count("book_copy"),audits=count("audit_event");
        var doc=preview(export());
        assertThat(doc.path("issues").size()).as(doc.toString()).isZero();
        assertThat(doc.path("schemaVersion").asInt()).isEqualTo(5);assertThat(doc.has("v5Rows")).isFalse();assertThat(doc.path("totalIssues").asInt()).isZero();
        assertThat(doc.path("rowCount").asInt()).isEqualTo(3);
        assertThat(doc.path("fingerprint").asString()).hasSize(64);
        assertThat(kinds(doc)).containsExactly("UNCHANGED","UNCHANGED","UNCHANGED");
        assertThat(count("book_copy")).isEqualTo(books);assertThat(count("audit_event")).isEqualTo(audits);
    }

    @Test void reportsChangedCellsBeforeAndAfter() throws Exception {
        var a=book("Alpha");var b=book("Beta");
        var doc=preview(edit(export(),a.bookCode(),Map.of("the_loai","Chapter","link_video","https://youtu.be/xyz")));
        assertThat(doc.path("issues").size()).as(doc.toString()).isZero();
        var item=item(doc,a.bookCode());
        assertThat(item.path("kind").asString()).isEqualTo("UPDATE");
        assertThat(item.path("bookId").asString()).isEqualTo(a.id());
        assertThat(item.path("title").asString()).isEqualTo("Alpha");
        assertThat(item.path("published").asBoolean()).isFalse();
        assertThat(changes(item)).containsExactly(Map.entry("the_loai",List.of("Picture book","Chapter")),
                Map.entry("link_video",List.of("","https://youtu.be/xyz")));
        assertThat(item(doc,b.bookCode()).path("kind").asString()).isEqualTo("UNCHANGED");
        assertThat(jdbc.queryForObject("select c.code from listing l join category c on c.id=l.category_id where l.book_copy_id=?",String.class,Long.parseLong(a.id()))).isEqualTo("PICTURE_BOOK");
    }

    @Test void conflictOnlyBlocksChangedStaleRows() throws Exception {
        var a=book("Alpha");var b=book("Beta");var c=book("Gamma");
        var file=export();
        stock(a,3);
        var doc=preview(edit(edit(file,a.bookCode(),Map.of("nha_xuat_ban","NXB A")),b.bookCode(),Map.of("nha_xuat_ban","NXB B")));
        assertThat(issueCodes(doc)).containsExactly("phien_ban/conflict@2");
        assertThat(doc.path("issues").get(0).path("message").asString()).isEqualTo("Cuốn này đã thay đổi sau lúc xuất (sửa trên web hoặc có đơn). Xóa dòng này hoặc xuất lại.");
        assertThat(doc.path("fingerprint").isNull()).isTrue();
        assertThat(item(doc,b.bookCode()).path("kind").asString()).isEqualTo("UPDATE");

        var second=export();
        stock(c,2);stock(c,1); // version moves on, exported cells stay equal
        var again=preview(second);
        assertThat(again.path("issues").size()).as(again.toString()).isZero();
        assertThat(item(again,c.bookCode()).path("kind").asString()).isEqualTo("UNCHANGED");
    }
    void stock(BookDtos.BookDetail book,long stock) {
        var current=queries.detail(Long.parseLong(book.id()),owner);
        commands.update(Long.parseLong(current.id()),current.version(),owner,mapperWrite(current),null,
                new BookEntryInput.Options(false,null,false,false,null,true,stock,false,false,List.of(),false,null));
    }
    static BookDtos.BookWrite mapperWrite(BookDtos.BookDetail d) {
        return new BookDtos.BookWrite(d.title(),d.isbn(),d.publisher(),d.author(),d.language(),d.binding(),d.conditionGrade(),d.conditionNote(),
                d.priceMinVnd(),d.priceMaxVnd(),d.weightG(),d.description(),d.categoryCode(),d.ageGroups(),d.readingLevel(),d.readingVideoUrl(),d.collectionIds(),List.of());
    }

    @Test void unknownTrashedAndDuplicateTitleRules() throws Exception {
        var a=book("Alpha");var b=book("Beta");var trashed=book("Gone");
        var file=export();
        jdbc.update("update book_copy set deleted_at=now() where id=?",Long.parseLong(trashed.id()));
        file=edit(file,a.bookCode(),Map.of("ten_sach","beta "));
        file=edit(file,null,Map.of("ma_sach","MM-999999","ten_sach","Lạ","the_loai","Chapter","trong_luong_g","200"));
        file=edit(file,null,Map.of("ten_sach","Beta","the_loai","Chapter","kieu_bia","Paperback","trong_luong_g","200"));
        file=edit(file,null,Map.of("ten_sach","Sách mới","the_loai","Chapter","kieu_bia","Paperback","trong_luong_g","200","ton_kho","2"));
        var doc=preview(file);
        assertThat(issueCodes(doc)).containsExactlyInAnyOrder("ma_sach/trashed@4","ma_sach/not_found@5","ten_sach/duplicate@6");
        var renamed=item(doc,a.bookCode());
        assertThat(renamed.path("kind").asString()).isEqualTo("UPDATE");
        assertThat(renamed.path("warnings").size()).isEqualTo(1);
        assertThat(kinds(doc)).contains("NEW");
        assertThat(count("book_copy")).isEqualTo(3);
    }

    @Test void recomputesPricesWhenUnitChangesAlone() throws Exception {
        var a=book("Alpha");
        jdbc.update("update book_copy set weight_g=450 where id=?",Long.parseLong(a.id()));
        var file=export();
        var doc=preview(edit(file,a.bookCode(),Map.of("don_gia_kg","80000")));
        assertThat(doc.path("issues").size()).as(doc.toString()).isZero();
        assertThat(changes(item(doc,a.bookCode()))).containsEntry("don_gia_kg",List.of("","80000"))
                .containsEntry("gia_tu",List.of("10000","36000")).containsEntry("gia_den",List.of("10000","42000"));
        var kept=preview(edit(file,a.bookCode(),Map.of("don_gia_kg","80000","gia_tu","20000","gia_den","30000")));
        assertThat(changes(item(kept,a.bookCode()))).containsEntry("gia_tu",List.of("10000","20000")).containsEntry("gia_den",List.of("10000","30000"));
    }

    @Test void validatesChangedCellsAndPublishedSaveRules() throws Exception {
        var pub=ready();var a=book("Alpha");
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=now() where book_copy_id=?",Long.parseLong(pub.id()));
        jdbc.update("insert into collection(name,slug,active) values('Tắt','tat',false)");
        var file=export(); // bo_suu_tap is retired: any value there is ignored
        file=edit(file,pub.bookCode(),Map.of("gia_tu","","gia_den",""));
        file=edit(file,a.bookCode(),Map.of("thung","99","bo_suu_tap","tat","tinh_trang","VERY_GOOD","dac_diem","Không có"));
        var doc=preview(file);
        assertThat(issueCodes(doc)).containsExactlyInAnyOrder("gia_tu/invalid@2","thung/invalid@3","tinh_trang/invalid@3","dac_diem/invalid@3");
        assertThat(item(doc,pub.bookCode()).path("published").asBoolean()).isTrue();
        assertThat(count("audit_event")).isEqualTo(2);
    }

    @Test void anOldPublishedBookWithoutWeightOrBindingKeepsThemEmptyWhileOtherCellsChange() throws Exception {
        var old=ready();var full=ready();
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=now()");
        jdbc.update("update book_copy set title='Cũ',weight_g=null,binding=null where id=?",Long.parseLong(old.id()));
        jdbc.update("update book_copy set title='Đủ' where id=?",Long.parseLong(full.id()));
        var file=edit(export(),old.bookCode(),Map.of("ton_kho","3"));
        assertThat(issueCodes(preview(file))).isEmpty();
        file=edit(file,full.bookCode(),Map.of("trong_luong_g","","kieu_bia",""));
        assertThat(issueCodes(preview(file))).contains("trong_luong_g/required@3","kieu_bia/invalid@3").noneMatch(c->c.endsWith("@2"));
    }

    @Test void plansStoredValuesForUnchangedFieldsAndNewRowExtras() throws Exception {
        var a=book("Alpha");
        jdbc.update("insert into book_storage_box(number) values(5) on conflict do nothing");
        var file=edit(export(),a.bookCode(),Map.of("ton_kho","4"));
        file=edit(file,null,Map.of("ten_sach","Mới","the_loai","Chapter","kieu_bia","Paperback","trong_luong_g","300","don_gia_kg","80000","ton_kho","2","thung","5","dac_diem","Pop-up","ghi_chu_noi_bo","Gáy cong"));
        var document=service.readV5(new BookImportParser().parse("a.xlsx",file));
        assertThat(document.issues()).isEmpty();
        var result=plan.build(document,false);
        assertThat(result.issues()).isEmpty();
        var write=result.writes().get(2);
        assertThat(write.id()).isEqualTo(Long.parseLong(a.id()));assertThat(write.version()).isEqualTo(a.version());
        assertThat(write.write().title()).isEqualTo("Alpha");assertThat(write.write().priceMinVnd()).isEqualTo(10000L);
        assertThat(write.write().conditionNote()).isEqualTo("Ghi chú thực tế");
        var o=write.options();
        assertThat(o.stockSupplied()).isTrue();assertThat(o.stock()).isEqualTo(4L);
        assertThat(o.noteSupplied()||o.gradeSupplied()||o.unitSupplied()||o.variantsSupplied()||o.featuresSupplied()||o.storageBoxSupplied()).isFalse();
        var create=result.creates().get(3);
        assertThat(create.group().write().language()).isEqualTo("Tiếng Anh");
        assertThat(create.group().write().priceMinVnd()).isEqualTo(24000L);assertThat(create.group().unitPricePerKgVnd()).isEqualTo(80000L);
        assertThat(create.group().write().variants()).extracting(BookDtos.VariantWrite::stock).containsExactly(2L);
        assertThat(create.group().write().conditionNote()).isEqualTo("Gáy cong");
        assertThat(create.options().featureCodes()).containsExactly("POP_UP");assertThat(create.options().storageBoxNumber()).isEqualTo(5);
        assertThat(result.items()).extracting(BookImportDtos.V5Item::kind).containsExactly(BookImportDtos.V5Kind.UPDATE,BookImportDtos.V5Kind.NEW);
    }
}
