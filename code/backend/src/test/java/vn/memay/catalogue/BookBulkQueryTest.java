package vn.memay.catalogue;

import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

/** Bulk writes must not send a pile of statements per book: each one is a round trip while the rows stay locked. */
class BookBulkQueryTest extends CatalogueTestSupport {
    @Value("${local.server.port}") int port;
    AdminHttpClient api;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    private int soldOut(int books) throws Exception {
        var items = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < books; i++) {
            var b = ready();
            items.add(Map.of("id", b.id(), "version", b.version()));
        }
        try (var sql = new SqlCount()) {
            var r = api.send("POST", "/api/v1/admin/books/sold-out", json(Map.of("items", items)), true);
            assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
            return sql.statements().size();
        }
    }

    @Test void soldOutSendsTheSameStatementsForAnyNumberOfBooks() throws Exception {
        assertThat(soldOut(12)).isEqualTo(soldOut(2));
    }

    private List<String> importBooks(int books, boolean update) throws Exception {
        byte[] file = api.download("/api/v1/admin/book-imports/export").body();
        var codes = update ? jdbc.queryForList("select book_code from book_copy order by id limit " + books, String.class) : null;
        for (int i = 0; i < books; i++) {
            var row = new HashMap<>(Map.of("ten_sach", (update ? "Sửa " : "Mới ") + books + "-" + i, "the_loai", "Chapter", "kieu_bia", "Paperback",
                    "ngon_ngu", "Tiếng Anh", "trong_luong_g", "250", "don_gia_kg", "80000", "ton_kho", "2", "chu_de", "Thể thao;Công chúa"));
            row.put("do_tuoi", update ? "0-3" : "4-6");
            file = BookImportV5PreviewIntegrationTest.edit(file, update ? codes.get(i) : null, row);
        }
        var p = tree(api.multipart("/api/v1/admin/book-imports/preview", "sach.xlsx", file, Map.of(), true)).path("document");
        assertThat(p.path("issues").size()).as(p.path("issues").toString()).isZero();
        try (var sql = new SqlCount()) {
            var r = api.multipart("/api/v1/admin/book-imports/confirm", "sach.xlsx", file, Map.of("fingerprint", p.path("fingerprint").asString()), true);
            assertThat(r.statusCode()).as(r.body()).isEqualTo(201);
            return sql.statements();
        }
    }

    @Test void importKeepsTheStatementsPerBookLow() throws Exception {
        jdbc.update("insert into topic(name,slug,active) values('Thể thao','the-thao',true),('Công chúa','cong-chua',true)");
        for (boolean update : List.of(false, true)) {
            int few = importBooks(2, update).size(), many = importBooks(6, update).size();
            assertThat((many - few) / 4.0).as(update ? "update" : "create").isLessThanOrEqualTo(17);
        }
    }
}
