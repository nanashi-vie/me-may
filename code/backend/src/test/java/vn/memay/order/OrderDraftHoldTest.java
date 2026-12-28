package vn.memay.order;

import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;

import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderTestSupport;

/** Owner 17/12/2026: a website book leaves the sellable stock as soon as a draft lists it. */
class OrderDraftHoldTest extends OrderTestSupport {
    @Autowired OrderDraftService drafts;
    @Autowired OrderKeepService keeps;
    @Autowired OrderShippingService shipping;
    @Autowired OrderSplitService splits;
    @Autowired OrderTrashService trash;

    private long book(long stock) {
        long id = Long.parseLong(ready().id());
        stock(id, stock);
        return id;
    }
    private void stock(long book, long stock) {
        jdbc.update("update book_variant set stock=? where book_copy_id=?", stock, book);
    }
    private long left(long book) {
        return jdbc.queryForObject("select sum(stock) from book_variant where book_copy_id=?", Long.class, book);
    }
    private long held(long order, long book) {
        return jdbc.queryForObject("select coalesce(sum(quantity),0) from order_reservation where order_id=? and book_copy_id=? and state='ACTIVE'", Long.class, order, book);
    }
    private long version(long order) {
        return jdbc.queryForObject("select version from orders where id=?", Long.class, order);
    }
    private ItemRequest line(long order, long book, long quantity) {
        return new ItemRequest(version(order), UUID.randomUUID(), "CATALOG", Long.toString(book), null, 1000L, quantity, 100L, null, null, null, "L");
    }
    private long add(long order, long book, long quantity) {
        drafts.addItem(order, line(order, book, quantity), owner);
        return jdbc.queryForObject("select max(id) from order_items where order_id=?", Long.class, order);
    }
    private void outside(long order, String title) {
        drafts.addItem(order, new ItemRequest(version(order), UUID.randomUUID(), "MANUAL", null, title, 1000L, 1L, 100L, null, null, null, "L", "PICTURE_BOOK"), owner);
    }
    private ReasonRequest reason(long order) {
        return new ReasonRequest(version(order), UUID.randomUUID(), "synthetic");
    }
    private boolean isShort(long order, long book) {
        return orders.require(order, false).items().stream().filter(i -> Long.toString(book).equals(i.bookCopyId())).allMatch(OrderItem::stockShort);
    }
    private static void refused(String error, org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.error).isEqualTo(error));
    }
    /** A draft listing a book whose copies went elsewhere. */
    private long shortDraft(long book, long quantity) {
        long id = draft();
        stock(book, quantity);
        add(id, book, quantity);
        jdbc.update("update order_reservation set state='RELEASED' where order_id=?", id);
        stock(book, 0);
        return id;
    }

    @Test void addingTakesTheCopyAtOnce() {
        long b = book(2), id = draft(), item = add(id, b, 1);
        assertThat(List.of(left(b), held(id, b))).containsExactly(1L, 1L);
        assertThat(isShort(id, b)).isFalse();
        refused("stock_conflict", () -> drafts.updateItem(id, item, line(id, b, 3), owner));
        assertThat(List.of(left(b), held(id, b))).containsExactly(1L, 1L);
    }

    @Test void twoDraftsRaceForTheLastCopy() throws Exception {
        long b = book(1), one = draft(), two = draft();
        var barrier = new CyclicBarrier(2);
        var won = new ArrayList<Boolean>();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var calls = new ArrayList<Callable<Boolean>>();
            for (long id : List.of(one, two)) {
                var request = line(id, b, 1);
                calls.add(() -> {
                    barrier.await();
                    try {
                        drafts.addItem(id, request, owner);
                        return true;
                    } catch (AdminApiException e) {
                        assertThat(e.error).isEqualTo("stock_conflict");
                        return false;
                    }
                });
            }
            for (var f : pool.invokeAll(calls)) won.add(f.get());
        }
        assertThat(won).containsExactlyInAnyOrder(true, false);
        assertThat(List.of(left(b), held(one, b) + held(two, b))).containsExactly(0L, 1L);
    }

    @Test void reducingRemovingAndCancellingGiveCopiesBackOnce() {
        long b = book(5), id = draft(), item = add(id, b, 3);
        drafts.updateItem(id, item, line(id, b, 1), owner);
        assertThat(List.of(left(b), held(id, b))).containsExactly(4L, 1L);
        drafts.removeItem(id, item, reason(id), owner);
        assertThat(List.of(left(b), held(id, b))).containsExactly(5L, 0L);
        add(id, b, 2);
        keeps.cancel(id, reason(id), owner);
        assertThat(List.of(left(b), held(id, b))).containsExactly(5L, 0L);
    }

    @Test void keepAndFinalizeDoNotTakeTwice() {
        long b = book(3), kept = draft(), packed = draft();
        add(kept, b, 1);
        keeps.keep(kept, new KeepRequest(version(kept), UUID.randomUUID(), true, "synthetic"), owner);
        assertThat(List.of(left(b), held(kept, b))).containsExactly(2L, 1L);
        add(packed, b, 1);
        shipping.finalizeOrder(packed, new ShippingRequest(version(packed), UUID.randomUUID(), "Receiver", "0901234567", null, null, null, false, false, null, false, "PP_CASH", null, null, 0L, null, "PICKUP"), owner);
        assertThat(List.of(left(b), held(packed, b))).containsExactly(1L, 1L);
    }

    @Test void trashReleasesAndRestoreHoldsAgain() {
        long b = book(2), id = draft();
        add(id, b, 2);
        trash.change(owner, id, version(id), true);
        assertThat(List.of(left(b), held(id, b))).containsExactly(2L, 0L);
        trash.change(owner, id, version(id), false);
        assertThat(List.of(left(b), held(id, b))).containsExactly(0L, 2L);
        trash.change(owner, id, version(id), true);
        stock(b, 1);
        trash.change(owner, id, version(id), false);
        assertThat(List.of(left(b), held(id, b))).containsExactly(1L, 0L);
        assertThat(isShort(id, b)).isTrue();
        trash.change(owner, id, version(id), true);
        stock(b, 2);
        jdbc.update("update book_copy set deleted_at=now() where id=?", b);
        trash.change(owner, id, version(id), false);
        assertThat(List.of(left(b), held(id, b))).containsExactly(2L, 0L);
    }

    @Test void shortBookStaysEditable() {
        long b = book(0), id = shortDraft(b, 3);
        long item = jdbc.queryForObject("select id from order_items where order_id=?", Long.class, id);
        assertThat(isShort(id, b)).isTrue();
        outside(id, "Outside one");
        add(id, book(1), 1);
        stock(b, 1);
        drafts.updateItem(id, item, line(id, b, 2), owner);
        assertThat(List.of(left(b), held(id, b))).containsExactly(1L, 0L);
        assertThat(isShort(id, b)).isTrue();
        refused("stock_conflict", () -> keeps.keep(id, new KeepRequest(version(id), UUID.randomUUID(), true, "synthetic"), owner));
        refused("stock_conflict", () -> add(id, b, 1));
        stock(b, 2);
        outside(id, "Outside two");
        assertThat(List.of(left(b), held(id, b))).containsExactly(0L, 2L);
        assertThat(isShort(id, b)).isFalse();
    }

    @Test void splitMovesHeldCopies() {
        long b = book(3), id = draft(), item = add(id, b, 2);
        outside(id, "Outside");
        long created = split(id, item);
        assertThat(List.of(left(b), held(id, b), held(created, b))).containsExactly(1L, 1L, 1L);
        long none = book(0), poor = shortDraft(none, 2);
        long line = jdbc.queryForObject("select id from order_items where order_id=?", Long.class, poor);
        long other = split(poor, line);
        assertThat(List.of(left(none), held(poor, none), held(other, none))).containsExactly(0L, 0L, 0L);
        assertThat(isShort(poor, none) && isShort(other, none)).isTrue();
    }
    @Test void splitNeverLeavesMoreHeldThanListed() {
        long b = book(2), id = draft();
        long item = jdbc.queryForObject("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) select ?,'CATALOG',b.id,l.id,b.book_code,'Synthetic',1000,3,100,? from book_copy b join listing l on l.book_copy_id=b.id where b.id=? returning id", Long.class, id, owner.getId(), b);
        jdbc.update("insert into order_reservation(order_id,book_copy_id,quantity,state) values(?,?,2,'ACTIVE')", id, b);
        stock(b, 0);
        outside(id, "Outside");
        var result = splits.split(id, new SplitRequest(version(id), UUID.randomUUID(), List.of(new SplitItem(Long.toString(item), 2L)), 0L), owner);
        long other = Long.parseLong(result.createdOrder().id());
        assertThat(List.of(left(b), held(id, b), held(other, b))).containsExactly(0L, 1L, 1L);
        assertThat(isShort(id, b)).isFalse();
        assertThat(isShort(other, b)).isTrue();
    }
    private long split(long order, long item) {
        var result = splits.split(order, new SplitRequest(version(order), UUID.randomUUID(), List.of(new SplitItem(Long.toString(item), 1L)), 0L), owner);
        return Long.parseLong(result.createdOrder().id());
    }

    @Test void quickRestockCountsOnlyUnheldLines() {
        long b = book(1), id = draft();
        add(id, b, 1);
        drafts.addItem(id, new ItemRequest(version(id), UUID.randomUUID(), "CATALOG", Long.toString(b), null, 1000L, 1L, 100L, null, null, null, "L", null, 1L, 0L, 1L), owner);
        assertThat(List.of(left(b), held(id, b))).containsExactly(0L, 2L);
        long poor = shortDraft(b, 1);
        drafts.addItem(poor, new ItemRequest(version(poor), UUID.randomUUID(), "CATALOG", Long.toString(b), null, 1000L, 1L, 100L, null, null, null, "L", null, 2L, 0L, 2L), owner);
        assertThat(List.of(left(b), held(poor, b))).containsExactly(0L, 2L);
    }
}
