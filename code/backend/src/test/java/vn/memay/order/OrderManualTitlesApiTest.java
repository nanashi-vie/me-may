package vn.memay.order;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import tools.jackson.databind.JsonNode;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.OrderTestSupport;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

class OrderManualTitlesApiTest extends OrderTestSupport {
    private static final String BASE = "/api/v1/admin/orders/manual-titles";
    @Value("${local.server.port}") int port;
    private AdminHttpClient api;
    private int minute;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    /** Every line is added one minute after the one before. */
    private long line(long order, String title, long price, long weight, String lot, String category) {
        long id = manual(order, price, 1, weight);
        jdbc.update("update order_items set title_snapshot=?,lot_label=?,category_id=(select id from category where code=?),added_at=cast(? as timestamptz) where id=?",
                title, lot, category, String.format("2026-12-01T00:%02d:00Z", ++minute), id);
        return id;
    }

    private JsonNode get(String q) throws Exception {
        var response = api.send("GET", BASE + "?q=" + URLEncoder.encode(q, StandardCharsets.UTF_8), null, false);
        assertThat(response.statusCode()).as(q).isEqualTo(200);
        return tree(response);
    }

    private List<String> titles(String q) throws Exception {
        var out = new ArrayList<String>();
        for (var item : get(q)) out.add(item.path("title").asString());
        return out;
    }

    @Test void emptyQueryGivesTenNewestTitles() throws Exception {
        long id = draft();
        for (int i = 1; i <= 12; i++) line(id, "Book " + i, 1000, 100, null, null);
        assertThat(titles("")).hasSize(10).startsWith("Book 12", "Book 11").endsWith("Book 3");
        assertThat(api.send("GET", BASE, null, false).statusCode()).isEqualTo(200);
    }

    @Test void oneRowPerTitleWithItsLatestLine() throws Exception {
        line(draft(), "Bé Học Chữ", 50000, 200, "Lô A", "BOARD_BOOK");
        line(draft(), "be hoc chu!", 45000, 250, "Lô B", "PICTURE_BOOK");
        var all = get("");
        assertThat(all).hasSize(1);
        var t = all.get(0);
        assertThat(t.path("title").asString()).isEqualTo("be hoc chu!");
        assertThat(t.path("unitPriceVnd").asLong()).isEqualTo(45000);
        assertThat(t.path("unitWeightGrams").asLong()).isEqualTo(250);
        assertThat(t.path("lotLabel").asString()).isEqualTo("Lô B");
        assertThat(t.path("categoryCode").asString()).isEqualTo("PICTURE_BOOK");
        assertThat(t.path("categoryName").asString()).isEqualTo("Picture book");
    }

    @Test void everyTypedWordStartsATitleWord() throws Exception {
        long id = draft();
        line(id, "Bé Học Chữ", 50000, 200, null, null);
        line(id, "Đố vui 100 câu", 50000, 200, null, null);
        assertThat(titles("hoc ch")).containsExactly("Bé Học Chữ");
        assertThat(titles("CHỮ học")).containsExactly("Bé Học Chữ");
        assertThat(titles("do 100%")).containsExactly("Đố vui 100 câu");
        assertThat(titles("oc")).isEmpty();
        assertThat(titles("be vui")).isEmpty();
    }

    @Test void skipsWebsiteBooksAndTrashedOrdersButKeepsCancelledOnes() throws Exception {
        long trashed = draft(), cancelled = draft(), website = draft();
        line(trashed, "Trashed", 1000, 100, null, null);
        line(cancelled, "Cancelled", 1000, 100, null, null);
        jdbc.update("update orders set deleted_at=current_timestamp where id=?", trashed);
        jdbc.update("update orders set status='CANCELLED' where id=?", cancelled);
        var book = ready();
        jdbc.update("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) select ?,'CATALOG',b.id,l.id,b.book_code,b.title,1000,1,100,? from book_copy b join listing l on l.book_copy_id=b.id where b.id=?",
                website, owner.getId(), Long.parseLong(book.id()));
        assertThat(titles("")).containsExactly("Cancelled");
    }

    @Test void onlyPunctuationGivesNothing() throws Exception {
        line(draft(), "Book", 1000, 100, null, null);
        line(draft(), "???", 1000, 100, null, null);
        assertThat(titles("???")).isEmpty();
        assertThat(titles("")).containsExactly("Book");
    }

    @Test void guardsLengthAndRole() throws Exception {
        var tooLong = api.send("GET", BASE + "?q=" + "x".repeat(301), null, false);
        assertThat(tooLong.statusCode()).isEqualTo(400);
        assertThat(tree(tooLong).path("fieldErrors").has("q")).isTrue();
        var staff = new AdminHttpClient(port);
        staff.login("staff@catalogue.test");
        assertThat(staff.send("GET", BASE, null, false).statusCode()).isEqualTo(403);
    }
}
