package vn.memay.catalogue;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import java.util.*;
import static vn.memay.support.AdminHttpClient.*;
import static org.assertj.core.api.Assertions.*;

class BookImportV5CommitIntegrationTest extends CatalogueTestSupport {
    @Value("${local.server.port}") int port;
    AdminHttpClient api;

    @BeforeEach void login() throws Exception { api=new AdminHttpClient(port);api.login("owner@catalogue.test"); }

    BookDtos.BookDetail book(String title) {
        return seed(owner,BookFixtures.write(title,"PICTURE_BOOK","HARDCOVER",10000L,null,null,List.of(),List.of()));
    }
    byte[] export() throws Exception {
        var r=api.download("/api/v1/admin/book-imports/export");assertThat(r.statusCode()).isEqualTo(200);return r.body();
    }
    static byte[] edit(byte[] x,String code,Map<String,String> v) throws Exception { return BookImportV5PreviewIntegrationTest.edit(x,code,v); }
    String fingerprint(byte[] xlsx) throws Exception {
        var r=api.multipart("/api/v1/admin/book-imports/preview","sach.xlsx",xlsx,Map.of(),true);
        assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
        var doc=tree(r).path("document");assertThat(doc.path("issues").size()).as(doc.toString()).isZero();
        return doc.path("fingerprint").asString();
    }
    java.net.http.HttpResponse<String> confirm(byte[] xlsx,String fp) throws Exception {
        return api.multipart("/api/v1/admin/book-imports/confirm","sach.xlsx",xlsx,Map.of("fingerprint",fp),true);
    }
    long count(String sql,Object... a) { return jdbc.queryForObject(sql,Long.class,a); }
    long version(BookDtos.BookDetail b) { return jdbc.queryForObject("select version from book_copy where id=?",Long.class,Long.parseLong(b.id())); }

    @Test void commitsUpdatesAndCreatesAtomically() throws Exception {
        var a=book("Alpha");var b=book("Beta");var c=book("Gamma");
        jdbc.update("insert into book_storage_box(number) values(5) on conflict do nothing");
        long va=version(a),vb=version(b),vc=version(c);
        var file=export();
        file=edit(file,a.bookCode(),Map.of("nha_xuat_ban","NXB A"));
        file=edit(file,b.bookCode(),Map.of("ton_kho","4"));
        file=edit(file,null,Map.of("ten_sach","Sách mới","the_loai","Chapter","kieu_bia","Paperback","trong_luong_g","300","don_gia_kg","80000","ton_kho","2","thung","5","dac_diem","Pop-up","ghi_chu_noi_bo","Gáy cong"));
        var r=confirm(file,fingerprint(file));
        assertThat(r.statusCode()).as(r.body()).isEqualTo(201);
        var receipt=tree(r);
        assertThat(receipt.path("books").size()).isEqualTo(3);
        var actions=new TreeMap<String,String>();receipt.path("books").forEach(x->actions.put(x.path("groupKey").asString(),x.path("action").asString()));
        assertThat(actions).containsExactly(Map.entry("R5","CREATE"),Map.entry("U2","UPDATE"),Map.entry("U3","UPDATE"));
        assertThat(jdbc.queryForObject("select publisher from book_copy where id=?",String.class,Long.parseLong(a.id()))).isEqualTo("NXB A");
        assertThat(count("select coalesce(sum(stock),0) from book_variant where book_copy_id=?",Long.parseLong(b.id()))).isEqualTo(4);
        assertThat(version(a)).isEqualTo(va+1);assertThat(version(b)).isEqualTo(vb+1);assertThat(version(c)).isEqualTo(vc);
        var created=jdbc.queryForMap("select b.id,b.storage_box_number,b.unit_price_per_kg_vnd,l.publication_status,l.id lid from book_copy b join listing l on l.book_copy_id=b.id where b.title='Sách mới'");
        assertThat(created.get("publication_status")).isEqualTo("ARCHIVED");assertThat(created.get("storage_box_number")).isEqualTo(5);
        assertThat(((Number)created.get("unit_price_per_kg_vnd")).longValue()).isEqualTo(80000L);
        assertThat(jdbc.queryForList("select feature_code from listing_feature where listing_id=?",String.class,created.get("lid"))).containsExactly("POP_UP");
        assertThat(jdbc.queryForList("select action||':'||(after_data->>'source') from audit_event where target_type='BOOK' and (after_data->>'source') is not null order by action,id",String.class))
                .containsExactly("CREATE:IMPORT","UPDATE:IMPORT","UPDATE:IMPORT");
        assertThat(count("select count(*) from audit_event where target_id=? and action='CREATE'",((Number)created.get("id")).longValue())).isEqualTo(1);
        assertThat(count("select count(*) from audit_event where target_id=? and action='UPDATE'",((Number)created.get("id")).longValue())).isZero();
        assertThat(count("select count(*) from audit_event where target_id=? and action='UPDATE'",Long.parseLong(c.id()))).isZero();
        assertThat(count("select count(*) from book_import_item")).isEqualTo(3);
    }

    @Test void publishedBookStaysValid() throws Exception {
        var pub=ready();long id=Long.parseLong(pub.id());
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=now() where book_copy_id=?",id);
        var file=edit(export(),pub.bookCode(),Map.of("gia_tu","","gia_den",""));
        var p=api.multipart("/api/v1/admin/book-imports/preview","sach.xlsx",file,Map.of(),true);
        assertThat(tree(p).path("document").path("issues").toString()).contains("gia_tu");
        var c=confirm(file,"0".repeat(64));
        assertThat(c.statusCode()).isIn(409,422);
        assertThat(jdbc.queryForObject("select publication_status from listing where book_copy_id=?",String.class,id)).isEqualTo("PUBLISHED");
        assertThat(jdbc.queryForObject("select price_min_vnd from listing where book_copy_id=?",Long.class,id)).isEqualTo(10000L);
    }

    @Test void failureMidBatchRollsBackAll() throws Exception {
        var a=book("Alpha");var b=ready();
        var file=edit(edit(export(),a.bookCode(),Map.of("nha_xuat_ban","NXB A")),b.bookCode(),Map.of("nha_xuat_ban","NXB B"));
        var fp=fingerprint(file);
        // Between preview and confirm, the second book is published and loses its photos (not in the file): the editor now rejects its save.
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=now() where book_copy_id=?",Long.parseLong(b.id()));
        jdbc.update("delete from book_media where book_copy_id=?",Long.parseLong(b.id()));
        var r=confirm(file,fp);
        assertThat(r.statusCode()).as(r.body()).isEqualTo(422);
        assertThat(tree(r).path("error").asString()).isEqualTo("import_validation_error");
        assertThat(tree(r).path("issues").get(0).path("row").asInt()).isEqualTo(3);
        assertThat(jdbc.queryForObject("select publisher from book_copy where id=?",String.class,Long.parseLong(a.id()))).isNull();
        assertThat(count("select count(*) from book_import_batch")).isZero();
        assertThat(count("select count(*) from audit_event where action='UPDATE'")).isZero();
    }

    @Test void retrySameFileReturnsReceipt() throws Exception {
        var a=book("Alpha");
        var file=edit(export(),a.bookCode(),Map.of("nha_xuat_ban","NXB A"));var fp=fingerprint(file);
        var first=confirm(file,fp);assertThat(first.statusCode()).isEqualTo(201);
        var second=confirm(file,fp);
        assertThat(second.statusCode()).isEqualTo(200);
        assertThat(tree(second).path("id").asString()).isEqualTo(tree(first).path("id").asString());
        assertThat(count("select count(*) from audit_event where action='UPDATE'")).isEqualTo(1);
    }

    @Test void staffForbidden() throws Exception {
        book("Alpha");var file=export();
        var staffApi=new AdminHttpClient(port);staffApi.login("staff@catalogue.test");
        assertThat(staffApi.multipart("/api/v1/admin/book-imports/preview","sach.xlsx",file,Map.of(),true).statusCode()).isEqualTo(403);
        assertThat(staffApi.multipart("/api/v1/admin/book-imports/confirm","sach.xlsx",file,Map.of("fingerprint","0".repeat(64)),true).statusCode()).isEqualTo(403);
    }

    @Test void hiddenBookStaysHidden() throws Exception {
        var a=book("Alpha");
        var slug=jdbc.queryForObject("select slug from listing where book_copy_id=?",String.class,Long.parseLong(a.id()));
        assertThat(count("select coalesce(sum(stock),0) from book_variant where book_copy_id=?",Long.parseLong(a.id()))).isGreaterThan(0);
        var file=edit(export(),a.bookCode(),Map.of("mo_ta_sach","Mô tả mới"));
        assertThat(confirm(file,fingerprint(file)).statusCode()).isEqualTo(201);
        assertThat(jdbc.queryForObject("select publication_status from listing where book_copy_id=?",String.class,Long.parseLong(a.id()))).isEqualTo("ARCHIVED");
        assertThat(api.send("GET","/api/v1/books/"+slug,null,false).statusCode()).isEqualTo(404);
    }
}
