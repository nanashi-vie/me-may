package vn.memay.order;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderTestSupport;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;

/** Adding a website book that is sold out while one more copy was just found at the shop. */
class OrderRestockTest extends OrderTestSupport {
    @Autowired OrderDraftService drafts;
    private long book;

    @BeforeEach void soldOutBook() {
        book = Long.parseLong(ready().id());
        stock(0);
    }

    private void stock(long n) {
        jdbc.update("update book_variant set stock=? where book_copy_id=?", n, book);
        jdbc.update("update book_copy set availability=? where id=?", n > 0 ? "AVAILABLE" : "SOLD", book);
    }

    private long stock() {
        return jdbc.queryForObject("select sum(stock) from book_variant where book_copy_id=?", Long.class, book);
    }

    private long held(long order) {
        return jdbc.queryForObject("select coalesce(sum(quantity),0) from order_reservation where order_id=? and state='ACTIVE'", Long.class, order);
    }

    private long keeping() {
        long id = draft();
        jdbc.update("update orders set status='KEEPING' where id=?", id);
        return id;
    }

    private ItemRequest request(long order, long quantity, Long weight, Long add, Long expected) {
        return new ItemRequest(orders.require(order, false).version(), UUID.randomUUID(), "CATALOG", Long.toString(book), null, 50000L, quantity, weight, null, null, null, "L", null, add, expected, add == null && expected == null ? null : reserved());
    }

    private long reserved() {
        return jdbc.queryForObject("select coalesce(sum(quantity),0) from order_reservation where book_copy_id=? and state='ACTIVE'", Long.class, book);
    }

    private void add(long order, long quantity, Long add, Long expected) {
        drafts.addItem(order, request(order, quantity, 250L, add, expected), owner);
    }

    private static void refused(String error, org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.error).isEqualTo(error));
    }

    private static void refusedField(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(AdminApiException.class, e -> {
            assertThat(e.status).isEqualTo(400);
            assertThat(e.fieldErrors).containsKey("addStock");
        });
    }

    @Test void keepingOrderTakesTheRestockedCopy() {
        long id = keeping();
        add(id, 1, 1L, 0L);
        assertThat(stock()).isZero();
        assertThat(held(id)).isEqualTo(1);
        assertThat(orders.require(id, false).items()).hasSize(1);
    }

    @Test void draftOrderTakesTheRestockedCopyAndGivesItBackWithTheLine() {
        long id = draft();
        add(id, 1, 1L, 0L);
        assertThat(stock()).isZero();
        assertThat(held(id)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select availability from book_copy where id=?", String.class, book)).isEqualTo("SOLD");
        var d = orders.require(id, false);
        drafts.removeItem(id, Long.parseLong(d.items().getFirst().id()), new ReasonRequest(d.version(), UUID.randomUUID(), null), owner);
        assertThat(stock()).isEqualTo(1);
    }

    @Test void addsExactlyTheShortage() {
        stock(1);
        long draft = draft();
        add(draft, 1, null, null);
        refusedField(() -> add(draft, 3, 4L, 0L));
        add(draft, 3, 3L, 0L);
        assertThat(stock()).isZero();
        assertThat(held(draft)).isEqualTo(4);

        stock(3);
        long kept = keeping();
        add(kept, 2, null, null);
        assertThat(stock()).isEqualTo(1);
        refusedField(() -> add(kept, 3, 4L, 1L));
        add(kept, 3, 2L, 1L);
        assertThat(stock()).isZero();
        assertThat(held(kept)).isEqualTo(5);
    }

    @Test void refusesWhenNothingIsMissing() {
        stock(2);
        long id = draft();
        refusedField(() -> add(id, 1, 1L, 2L));
        assertThat(stock()).isEqualTo(2);
    }

    @Test void changedStockRefusesAndWritesNothing() {
        long id = keeping();
        stock(1);
        var before = orders.require(id, false);
        refused("stock_changed", () -> add(id, 1, 1L, 0L));
        assertThat(stock()).isEqualTo(1);
        assertThat(orders.require(id, false).version()).isEqualTo(before.version());
        assertThat(orders.require(id, false).items()).isEmpty();
    }

    @Test void failureAfterRestockRollsBack() {
        long id = keeping();
        jdbc.update("update book_copy set weight_g=null where id=?", book);
        assertThatThrownBy(() -> drafts.addItem(id, request(id, 1, null, 1L, 0L), owner))
                .isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.fieldErrors).containsKey("unitWeightGrams"));
        assertThat(stock()).isZero();
    }

    @Test void sameRequestRestocksOnce() {
        long id = draft();
        var r = request(id, 1, 250L, 1L, 0L);
        drafts.addItem(id, r, owner);
        drafts.addItem(id, r, owner);
        assertThat(stock()).isZero();
        assertThat(held(id)).isEqualTo(1);
        assertThat(orders.require(id, false).items()).hasSize(1);
    }

    @Test void twoDraftTabsRestockingTheSameBookHaveOneWinner() throws Exception {
        raceForOneCopy(draft(), draft());
        assertThat(stock()).isZero();
        assertThat(reserved()).isEqualTo(1);
    }

    /** The order takes the copy at once, so the sellable stock reads 0 again: the held copies must give it away. */
    @Test void twoKeepingTabsRestockingTheSameBookHaveOneWinner() throws Exception {
        raceForOneCopy(keeping(), keeping());
        assertThat(stock()).isZero();
        assertThat(reserved()).isEqualTo(1);
    }

    @Test void restockNeedsTheHeldCopiesTheOwnerSaw() {
        long id = draft();
        refusedField(() -> drafts.addItem(id, new ItemRequest(0L, UUID.randomUUID(), "CATALOG", Long.toString(book), null, 1000L, 1L, 100L, null, null, null, "L", null, 1L, 0L, null), owner));
        assertThat(stock()).isZero();
    }

    private void raceForOneCopy(long a, long b) throws Exception {
        var barrier = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var calls = List.of(a, b).stream().map(id -> (Callable<String>) () -> {
                var r = request(id, 1, 250L, 1L, 0L);
                barrier.await();
                try { drafts.addItem(id, r, owner); return "ok"; } catch (AdminApiException e) { return e.error; }
            }).toList();
            var results = pool.invokeAll(calls);
            assertThat(List.of(results.get(0).get(), results.get(1).get())).containsExactlyInAnyOrder("ok", "stock_changed");
        }
    }

    @Test void hiddenBookStaysHidden() {
        jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?", book);
        add(draft(), 1, 1L, 0L);
        assertThat(jdbc.queryForObject("select publication_status from listing where book_copy_id=?", String.class, book)).isEqualTo("ARCHIVED");
    }

    @Test void writesOwnAuditAndOrderNote() {
        long id = draft();
        add(id, 1, 1L, 0L);
        var audit = jdbc.queryForMap("select before_data::text b,after_data::text a from audit_event where target_type='BOOK' and target_id=? and action='ORDER_RESTOCK'", book);
        assertThat(audit.get("b").toString()).contains("\"totalStock\": 0");
        assertThat(audit.get("a").toString()).contains("\"totalStock\": 1");
        var note = orders.require(id, false).notes().getLast();
        assertThat(note.operation()).isEqualTo("ORDER_RESTOCK");
        assertThat(note.reason()).isEqualTo("Tăng tồn nhanh " + jdbc.queryForObject("select book_code from book_copy where id=?", String.class, book) + ": 0 → 1");
    }

    @Test void refusesRestockWhereItDoesNotBelong() {
        long id = draft();
        refusedField(() -> add(id, 1, 1L, null));
        refusedField(() -> add(id, 1, null, 0L));
        refusedField(() -> add(id, 1, 0L, 0L));
        refusedField(() -> add(id, 1, 1L, -1L));
        refusedField(() -> drafts.addItem(id, new ItemRequest(0L, UUID.randomUUID(), "MANUAL", null, "Outside", 1000L, 1L, 100L, null, null, null, "L", "PICTURE_BOOK", 1L, 0L, 0L), owner));
        stock(1);
        add(id, 1, null, null);
        var d = orders.require(id, false);
        refusedField(() -> drafts.updateItem(id, Long.parseLong(d.items().getFirst().id()), request(id, 2, 250L, 1L, 1L), owner));
        assertThat(stock()).isZero();
    }
}
