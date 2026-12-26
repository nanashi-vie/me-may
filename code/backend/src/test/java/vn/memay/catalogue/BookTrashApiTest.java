package vn.memay.catalogue;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import static vn.memay.support.AdminHttpClient.*;
import static org.assertj.core.api.Assertions.*;

class BookTrashApiTest extends CatalogueTestSupport {
    @Value("${local.server.port}") int port;
    @Autowired BookTrashService trash;

    @Test void bulkPurgeChecksEveryVersionAndNeverIncludesLaterBooks() throws Exception {
        var api=new AdminHttpClient(port);
        api.login("owner@catalogue.test");
        var first=ready();
        var second=ready();
        var later=ready();
        String root="/api/v1/admin/books/trash";
        var selected=java.util.List.of(Map.of("id",first.id(),"version",first.version()),
                Map.of("id",second.id(),"version",second.version()));
        assertThat(api.send("POST",root+"/bulk",json(Map.of("items",selected,"permanent",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(409);
        assertThat(api.send("POST",root+"/bulk",json(Map.of("items",selected,"permanent",false, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(204);
        var snapshot=tree(api.send("GET",root+"/selection",null,false));
        assertThat(snapshot.size()).isEqualTo(2);
        assertThat(api.send("POST",root+"/bulk",json(Map.of("items",selected,"permanent",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(409);
        assertThat(api.send("PATCH","/api/v1/admin/books/"+later.id()+"/trash",
                json(Map.of("version",later.version(),"trashed",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(204);
        api.login("staff@catalogue.test");
        assertThat(api.send("POST",root+"/bulk",json(Map.of("items",snapshot,"permanent",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(403);
        api.login("owner@catalogue.test");
        assertThat(api.send("POST",root+"/bulk",json(Map.of("items",snapshot,"permanent",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForList("select id::text from book_copy",String.class)).containsExactly(later.id());
        assertThat(jdbc.queryForObject("select count(*) from book_media where book_copy_id is null and state='DELETE_PENDING'",Long.class)).isEqualTo(6);
    }

    @Test void hidesRestoresAndPurgesWithDurableImageCleanupAndReceipt() throws Exception {
        var api=new AdminHttpClient(port);
        api.login("owner@catalogue.test");
        var book=ready();
        long id=Long.parseLong(book.id());
        String path="/api/v1/admin/books/"+id;
        var published=api.send("PATCH",path+"/publication",
                json(Map.of("version",book.version(),"status","PUBLISHED","confirmedActualCopy",true)),true);
        assertThat(published.statusCode()).isEqualTo(200);
        var version=tree(published).path("version").asLong();
        api.login("staff@catalogue.test");
        assertThat(api.send("PATCH",path+"/trash",json(Map.of("version",version,"trashed",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(403);
        api.login("owner@catalogue.test");
        assertThat(api.send("PATCH",path+"/trash",json(Map.of("version",version,"trashed",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(204);
        assertThat(api.send("GET",path,null,false).statusCode()).isEqualTo(404);
        assertThat(api.send("GET","/api/v1/books/"+book.slug(),null,false).statusCode()).isEqualTo(404);
        assertThat(api.send("GET","/api/v1/books/"+book.slug()+"/media/FRONT",null,false).statusCode()).isEqualTo(404);
        var trashed=tree(api.send("GET","/api/v1/admin/books/trash",null,false)).path("items").get(0);
        assertThat(trashed.path("id").asString()).isEqualTo(book.id());
        assertThat(api.send("PATCH",path+"/trash",json(Map.of("version",version,"trashed",false)),true).statusCode()).isEqualTo(409);
        assertThat(api.send("PATCH",path+"/trash",json(Map.of("version",version+1,"trashed",false)),true).statusCode()).isEqualTo(204);
        var restored=tree(api.send("GET",path,null,false));
        assertThat(restored.path("publishedAt")).isEqualTo(tree(published).path("publishedAt"));
        assertThat(restored.path("publication").asString()).isEqualTo("ARCHIVED");
        assertThat(api.send("PATCH",path+"/trash",json(Map.of("version",version+2,"trashed",true, "ownerPin", OWNER_PIN)),true).statusCode()).isEqualTo(204);
        var deleted=Instant.parse("2020-01-01T00:00:00Z");
        jdbc.update("update book_copy set deleted_at=? where id=?",Timestamp.from(deleted),id);
        var batch=java.util.UUID.randomUUID();
        jdbc.update("insert into book_import_batch(id,fingerprint,schema_version,owner_id) values(?,?,?,?)",
                batch,"a".repeat(64),4,owner.getId());
        jdbc.update("insert into book_import_item(batch_id,group_key,book_id,book_code,title) values(?,?,?,?,?)",
                batch,"R001",id,book.bookCode(),book.title());
        trash.purgeExpired(deleted.plusSeconds(604799));
        assertThat(jdbc.queryForObject("select count(*) from book_copy where id=?",Long.class,id)).isEqualTo(1);
        assertThat(api.send("PATCH",path+"/trash",json(Map.of("version",version+3,"trashed",false)),true).statusCode()).isEqualTo(409);
        trash.purgeExpired(deleted.plusSeconds(604800));
        trash.purgeExpired(deleted.plusSeconds(604801));
        assertThat(jdbc.queryForObject("select count(*) from book_copy where id=?",Long.class,id)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from book_media where book_copy_id is null and state='DELETE_PENDING'",Long.class)).isEqualTo(3);
        var receipt=new BookImportStore(jdbc).find("a".repeat(64)).orElseThrow();
        assertThat(receipt.books().getFirst().purged()).isTrue();
        assertThat(receipt.books().getFirst().bookCode()).isEqualTo(book.bookCode());
    }

    @Test void purgeRefusesABookInACombo() throws Exception {
        var api=new AdminHttpClient(port);
        api.login("owner@catalogue.test");
        var inCombo=ready();
        var free=ready();
        long combo=jdbc.queryForObject("insert into combo(code,name,status,request_id,created_by) values('CB-000001','Combo','HIDDEN',gen_random_uuid(),?) returning id",Long.class,owner.getId());
        jdbc.update("insert into combo_item(combo_id,book_copy_id,position) values(?,?,0)",combo,Long.parseLong(inCombo.id()));
        var deleted=Instant.parse("2020-01-01T00:00:00Z");
        jdbc.update("update book_copy set deleted_at=?",Timestamp.from(deleted));
        var r=api.send("POST","/api/v1/admin/books/trash/bulk",json(Map.of("items",java.util.List.of(Map.of("id",inCombo.id(),"version",inCombo.version())),"permanent",true,"ownerPin",OWNER_PIN)),true);
        assertThat(r.statusCode()).isEqualTo(409);
        assertThat(tree(r).path("error").asString()).isEqualTo("book_in_combo");
        trash.purgeExpired(deleted.plusSeconds(604801));
        assertThat(jdbc.queryForList("select id::text from book_copy",String.class)).containsExactly(inCombo.id());
    }

    @Test void purgesABookThatVisitorsHaveViewed() throws Exception {
        var api=new AdminHttpClient(port);
        api.login("owner@catalogue.test");
        var byOwner=ready();
        var bySchedule=ready();
        var kept=ready();
        for (var book:java.util.List.of(byOwner,bySchedule,kept))
            jdbc.update("insert into book_view_daily(day,book_copy_id,views) values('2020-01-01',?,3)",Long.parseLong(book.id()));
        var deleted=Instant.parse("2020-01-01T00:00:00Z");
        jdbc.update("update book_copy set deleted_at=? where id<>?",Timestamp.from(deleted),Long.parseLong(kept.id()));
        assertThat(api.send("POST","/api/v1/admin/books/trash/bulk",json(Map.of("items",java.util.List.of(Map.of("id",byOwner.id(),"version",byOwner.version())),"permanent",true,"ownerPin",OWNER_PIN)),true).statusCode()).isEqualTo(204);
        trash.purgeExpired(deleted.plusSeconds(604801));
        assertThat(jdbc.queryForList("select id::text from book_copy",String.class)).containsExactly(kept.id());
        assertThat(jdbc.queryForList("select book_copy_id::text from book_view_daily",String.class)).containsExactly(kept.id());
    }

    @Test void oneBookThatCannotBeDeletedDoesNotStopTheScheduledPurge() {
        var stuck=ready();
        var free=ready();
        var deleted=Instant.parse("2020-01-01T00:00:00Z");
        jdbc.update("update book_copy set deleted_at=?",Timestamp.from(deleted));
        // Stands for a later table that points at a book and that the purge does not know yet.
        jdbc.execute("create table purge_blocker(book_copy_id bigint references book_copy(id))");
        try {
            jdbc.update("insert into purge_blocker values(?)",Long.parseLong(stuck.id()));
            trash.purgeExpired(deleted.plusSeconds(604801));
            assertThat(jdbc.queryForList("select id::text from book_copy",String.class)).containsExactly(stuck.id());
            assertThat(jdbc.queryForObject("select count(*) from book_media where book_copy_id=?",Long.class,Long.parseLong(stuck.id()))).isEqualTo(3);
        } finally {
            jdbc.execute("drop table purge_blocker");
        }
    }
}
