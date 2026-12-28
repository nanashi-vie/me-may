package vn.memay.order;

import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;

import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderShippingTestSupport;

/** Owner 14/12/2026: a completed order is corrected in one save (missing, extra or swapped books), stock follows. */
class OrderCorrectionTest extends OrderShippingTestSupport {
    @Autowired OrderCorrectionService corrections;
    @Autowired OrderKeepService keeps;

    private OrderDetail order(long id) { return orders.require(id, false); }

    private long book(long stock) {
        var b = ready();
        jdbc.update("update book_variant set stock=? where book_copy_id=?", stock, Long.parseLong(b.id()));
        return Long.parseLong(b.id());
    }

    private long stock(long book) {
        return jdbc.queryForObject("select coalesce(sum(stock),0) from book_variant where book_copy_id=?", Long.class, book);
    }

    private Map<Long, Long> consumed(long id) {
        var result = new TreeMap<Long, Long>();
        for (var r : jdbc.queryForList("select book_copy_id,quantity from order_reservation where order_id=? and state='CONSUMED'", id))
            result.put(((Number) r.get("book_copy_id")).longValue(), ((Number) r.get("quantity")).longValue());
        return result;
    }

    private static ItemRequest line(long book, long price, long quantity) {
        return new ItemRequest(null, null, "CATALOG", Long.toString(book), null, price, quantity, 250L, null, null, null, "L");
    }

    private static ItemRequest same(OrderItem i, long price, long quantity) {
        return new ItemRequest(null, null, null, null, i.sourceType().equals("MANUAL") ? i.titleSnapshot() : null, price, quantity, i.unitWeightGrams(), null, null,
                i.soldOn().toString(), i.lotLabel(), i.categoryCode());
    }

    private static CorrectionChange add(ItemRequest l) { return new CorrectionChange("ADD", null, l); }
    private static CorrectionChange update(OrderItem i, ItemRequest l) { return new CorrectionChange("UPDATE", i.id(), l); }
    private static CorrectionChange remove(OrderItem i) { return new CorrectionChange("REMOVE", i.id(), null); }

    private MutationResult correct(long id, String reason, CorrectionChange... changes) {
        return corrections.correct(id, new CorrectionRequest(order(id).version(), UUID.randomUUID(), reason, List.of(changes)), owner);
    }

    /** A J&T order handed over with one line per (book, quantity) pair. */
    private long completed(long... bookQuantity) {
        long id = draft();
        for (int i = 0; i < bookQuantity.length; i += 2)
            drafts.addItem(id, new ItemRequest(order(id).version(), UUID.randomUUID(), "CATALOG", Long.toString(bookQuantity[i]), null, 100000L, bookQuantity[i + 1], 250L, null, null, null, "L"), owner);
        checkAll(id);
        shipping.finalizeOrder(id, shipping(order(id).version(), 30000L, 300L, 0), owner);
        shipping.ship(id, new ShipRequest(order(id).version(), UUID.randomUUID(), "TRACKFIX01", null), owner);
        return id;
    }

    private long pickedUp(long book) {
        long id = draft();
        drafts.addItem(id, new ItemRequest(0L, UUID.randomUUID(), "CATALOG", Long.toString(book), null, 100000L, 1L, 250L, null, null, null, "L"), owner);
        checkAll(id);
        shipping.finalizeOrder(id, new ShippingRequest(order(id).version(), UUID.randomUUID(), "Synthetic receiver", "0901234567", null, null, null,
                true, true, 0L, true, "PP_CASH", null, null, 0L, null, "PICKUP"), owner);
        payments.record(id, new PaymentRequest(order(id).version(), UUID.randomUUID(), PaymentType.DEPOSIT, 100000L, "Paid in cash", false), null, owner);
        shipping.ship(id, new ShipRequest(order(id).version(), UUID.randomUUID(), null, null), owner);
        return id;
    }

    private static AdminApiException error(Throwable e) { return (AdminApiException) e; }

    @Test
    void removingALineReturnsItsStockAndShrinksTheConsumedReservation() {
        long a = book(2), b = book(1);
        long id = completed(a, 2, b, 1);
        var before = order(id);
        var lineA = before.items().stream().filter(i -> i.bookCopyId().equals(Long.toString(a))).findFirst().orElseThrow();

        var result = correct(id, "Forgot to pack book A", remove(lineA));

        var d = order(id);
        assertThat(result.status()).isEqualTo(Status.COMPLETED);
        assertThat(d.items()).hasSize(1);
        assertThat(stock(a)).isEqualTo(2);
        assertThat(stock(b)).isZero();
        assertThat(consumed(id)).isEqualTo(Map.of(b, 1L));
        assertThat(d.completedAt()).isEqualTo(before.completedAt());
        assertThat(d.trackingCode()).isEqualTo("TRACKFIX01");
        assertThat(d.payments()).isEqualTo(before.payments());
        assertThat(d.codNeedsReview()).isEqualTo(before.codNeedsReview());
        assertThat(d.parcelWeightGrams()).isEqualTo(before.parcelWeightGrams());
    }

    @Test
    void reducingQuantityReturnsOnlyTheDifference() {
        long a = book(2);
        long id = completed(a, 2);
        var line = order(id).items().getFirst();
        correct(id, "Only one copy was packed", update(line, same(line, 100000L, 1)));
        assertThat(stock(a)).isEqualTo(1);
        assertThat(consumed(id)).isEqualTo(Map.of(a, 1L));
        assertThat(order(id).items().getFirst().quantity()).isEqualTo(1);
    }

    @Test
    void addingAWebsiteBookTakesStockAndIsMarkedChecked() {
        long a = book(1), c = book(3);
        long id = completed(a, 1);
        correct(id, "Packed one extra, customer keeps it", add(line(c, 80000L, 1)));
        var added = order(id).items().stream().filter(i -> i.bookCopyId().equals(Long.toString(c))).findFirst().orElseThrow();
        assertThat(stock(c)).isEqualTo(2);
        assertThat(consumed(id)).isEqualTo(Map.of(a, 1L, c, 1L));
        assertThat(added.checkedAt()).isNotNull();
        assertThat(added.flashSaleCampaignId()).isNull();
        assertThat(order(id).totals().goodsTotal()).isEqualTo(180000);
    }

    @Test
    void correctionWithAnUnknownLotChangesNothing() {
        long a = book(2), c = book(3);
        long id = completed(a, 1);
        var before = order(id);
        var bad = new ItemRequest(null, null, "CATALOG", Long.toString(c), null, 80000L, 1L, 250L, null, null, null, "Lô lạ");
        assertThatThrownBy(() -> correct(id, "Extra copy", add(bad)))
                .satisfies(e -> assertThat(error(e).fieldErrors).containsOnlyKeys("changes[0].lotLabel"));
        assertThat(order(id).version()).isEqualTo(before.version());
        assertThat(order(id).items()).isEqualTo(before.items());
        assertThat(stock(c)).isEqualTo(3);
    }

    @Test
    void addingWithoutStockIsRefusedAndChangesNothing() {
        long a = book(1), c = book(0);
        long id = completed(a, 1);
        long version = order(id).version();
        assertThatThrownBy(() -> correct(id, "Extra copy", add(line(c, 80000L, 1)))).satisfies(e -> {
            assertThat(error(e).status).isEqualTo(409);
            assertThat(error(e).error).isEqualTo("stock_conflict");
            assertThat(error(e).fieldErrors).containsKey("changes[0].quantity");
        });
        assertThat(order(id).version()).isEqualTo(version);
        assertThat(order(id).items()).hasSize(1);
        assertThat(stock(c)).isZero();
    }

    @Test
    void quickRestockLetsASoldOutBookBeAdded() {
        long a = book(1), c = book(0);
        long id = completed(a, 1);
        long reserved = jdbc.queryForObject("select coalesce(sum(quantity),0) from order_reservation where book_copy_id=? and state='ACTIVE'", Long.class, c);
        var wrong = new ItemRequest(null, null, "CATALOG", Long.toString(c), null, 80000L, 1L, 250L, null, null, null, "L", null, 1L, 5L, reserved);
        assertThatThrownBy(() -> correct(id, "Extra copy", add(wrong))).satisfies(e -> assertThat(error(e).error).isEqualTo("stock_changed"));

        var restock = new ItemRequest(null, null, "CATALOG", Long.toString(c), null, 80000L, 1L, 250L, null, null, null, "L", null, 1L, 0L, reserved);
        correct(id, "Extra copy", add(restock));
        assertThat(stock(c)).isZero();
        assertThat(consumed(id)).containsEntry(c, 1L);
    }

    @Test
    void raisingTheQuantityOfAnOldLineCanRestockToo() {
        long a = book(1);
        long id = completed(a, 1);
        var line = order(id).items().getFirst();
        var more = new ItemRequest(null, null, null, null, null, 100000L, 2L, 250L, null, null, line.soldOn().toString(), "L", null, 1L, 0L, 0L);
        correct(id, "Two copies went out", update(line, more));
        assertThat(stock(a)).isZero();
        assertThat(consumed(id)).isEqualTo(Map.of(a, 2L));
    }

    @Test
    void twoRestocksOfOneBookAreAddedTogether() {
        long a = book(1), c = book(0);
        long id = completed(a, 1);
        var first = new ItemRequest(null, null, "CATALOG", Long.toString(c), null, 80000L, 1L, 250L, null, null, null, "L", null, 1L, 0L, 0L);
        var second = new ItemRequest(null, null, "CATALOG", Long.toString(c), null, 90000L, 1L, 250L, null, null, null, "L", null, 1L, 0L, 0L);
        correct(id, "Two extra copies found", add(first), add(second));
        assertThat(stock(c)).isZero();
        assertThat(consumed(id)).containsEntry(c, 2L);
    }

    @Test
    void restockOnAnOutsideBookIsAFieldError() {
        long a = book(1);
        long id = completed(a, 1);
        var outside = new ItemRequest(null, null, "MANUAL", null, "Synthetic outside book", 1000L, 1L, 100L, null, null, null, "L", "PICTURE_BOOK", 1L, 0L, 0L);
        assertThatThrownBy(() -> correct(id, "Extra", add(outside))).satisfies(e -> {
            assertThat(error(e).status).isEqualTo(400);
            assertThat(error(e).fieldErrors).containsKey("changes[0].addStock");
        });
    }

    @Test
    void stockOverTheLimitNamesTheBook() {
        long a = book(2);
        long id = completed(a, 1);
        jdbc.update("update book_variant set stock=999999 where book_copy_id=?", a);
        var line = order(id).items().getFirst();
        var other = add(new ItemRequest(null, null, "MANUAL", null, "Synthetic outside book", 1000L, 1L, 100L, null, null, null, "L", "PICTURE_BOOK"));
        assertThatThrownBy(() -> correct(id, "Not sent", other, remove(line))).satisfies(e -> {
            assertThat(error(e).error).isEqualTo("stock_capacity_conflict");
            assertThat(error(e).fieldErrors.get("changes[1].quantity").getFirst()).contains(order(id).items().getFirst().bookCodeSnapshot());
        });
    }

    @Test
    void swapInOneSaveWritesOneNote() {
        long a = book(1), b = book(1);
        long id = completed(a, 1);
        int notes = order(id).notes().size();
        var lineA = order(id).items().getFirst();
        correct(id, "Sent the wrong book, customer keeps it", remove(lineA), add(line(b, 90000L, 1)));
        var d = order(id);
        assertThat(d.notes()).hasSize(notes + 1);
        var note = d.notes().getLast();
        assertThat(note.operation()).isEqualTo("ORDER_CORRECTED");
        assertThat(note.reason()).startsWith("Lý do: Sent the wrong book, customer keeps it").contains("Bỏ ", "Thêm ");
        assertThat(stock(a)).isEqualTo(1);
        assertThat(stock(b)).isZero();
    }

    @Test
    void sameBookRemovedAndAddedMovesOnlyTheNetStock() {
        long a = book(2);
        long id = completed(a, 1);
        var lineA = order(id).items().getFirst();
        correct(id, "Wrong price line replaced", remove(lineA), add(line(a, 120000L, 1)));
        assertThat(stock(a)).isEqualTo(1);
        assertThat(consumed(id)).isEqualTo(Map.of(a, 1L));
        assertThat(order(id).items().getFirst().unitPriceVnd()).isEqualTo(120000);
    }

    @Test
    void sameRequestIdAppliesOnce() {
        long a = book(3);
        long id = completed(a, 2);
        var line = order(id).items().getFirst();
        var request = new CorrectionRequest(order(id).version(), UUID.randomUUID(), "One copy missing", List.of(update(line, same(line, 100000L, 1))));
        var first = corrections.correct(id, request, owner);
        assertThat(corrections.correct(id, request, owner)).isEqualTo(first);
        assertThat(stock(a)).isEqualTo(2);
    }

    @Test
    void trashedBookCanBeReturnedButNotTakenAgain() {
        long a = book(2);
        long id = completed(a, 2);
        jdbc.update("update book_copy set deleted_at=current_timestamp where id=?", a);
        var line = order(id).items().getFirst();
        assertThatThrownBy(() -> correct(id, "More", update(line, same(line, 100000L, 3))))
                .satisfies(e -> assertThat(error(e).error).isEqualTo("book_trashed"));
        correct(id, "One missing", update(line, same(line, 100000L, 1)));
        assertThat(stock(a)).isEqualTo(1);
    }

    @Test
    void returnStillMatchesAfterCorrection() {
        long a = book(2), b = book(1);
        long id = completed(a, 2, b, 1);
        var lineA = order(id).items().stream().filter(i -> i.bookCopyId().equals(Long.toString(a))).findFirst().orElseThrow();
        correct(id, "One copy missing", update(lineA, same(lineA, 100000L, 1)));
        var items = order(id).items().stream().map(i -> new ReturnItem(i.id(), i.quantity(), i.quantity(), "Received")).toList();
        shipping.returnOrder(id, new ReturnRequest(order(id).version(), UUID.randomUUID(), "Customer returned", true, items), owner);
        assertThat(order(id).status()).isEqualTo(Status.CANCELLED);
        assertThat(stock(a)).isEqualTo(2);
        assertThat(stock(b)).isEqualTo(1);
    }

    @Test
    void reopenStillMatchesAfterCorrection() {
        long a = book(2);
        long id = completed(a, 2);
        var line = order(id).items().getFirst();
        correct(id, "One copy missing", update(line, same(line, 100000L, 1)));
        keeps.reopen(id, new ReasonRequest(order(id).version(), UUID.randomUUID(), "Parcel still at the shop"), owner);
        assertThat(order(id).status()).isEqualTo(Status.KEEPING);
    }

    @Test
    void refusals() {
        long a = book(3);
        long id = completed(a, 1);
        var line = order(id).items().getFirst();
        var ok = update(line, same(line, 100000L, 2));
        assertThatThrownBy(() -> correct(id, " ", ok)).satisfies(e -> assertThat(error(e).fieldErrors).containsKey("reason"));
        assertThatThrownBy(() -> correct(id, "x".repeat(301), ok)).satisfies(e -> assertThat(error(e).fieldErrors).containsKey("reason"));
        assertThatThrownBy(() -> correct(id, "Nothing")).satisfies(e -> assertThat(error(e).fieldErrors).containsKey("reason"));
        assertThatThrownBy(() -> correct(id, "Nothing", update(line, same(line, 100000L, 1)))).satisfies(e -> assertThat(error(e).fieldErrors).containsKey("reason"));
        assertThatThrownBy(() -> correct(id, "All gone", remove(line))).satisfies(e -> assertThat(error(e).fieldErrors).containsKey("changes"));
        assertThatThrownBy(() -> correct(id, "Twice", ok, remove(line))).satisfies(e -> assertThat(error(e).fieldErrors).containsKey("changes"));
        assertThatThrownBy(() -> correct(id, "Unknown", new CorrectionChange("REMOVE", "999999999", null))).satisfies(e -> assertThat(error(e).status).isEqualTo(404));
        assertThatThrownBy(() -> correct(id, "Bad price", update(line, same(line, -1L, 1)))).satisfies(e -> assertThat(error(e).fieldErrors).containsKey("changes[0].unitPriceVnd"));
        var stale = new CorrectionRequest(order(id).version() - 1, UUID.randomUUID(), "Stale", List.of(ok));
        assertThatThrownBy(() -> corrections.correct(id, stale, owner)).satisfies(e -> assertThat(error(e).error).isEqualTo("version_conflict"));

        long open = draft();
        drafts.addItem(open, new ItemRequest(0L, UUID.randomUUID(), "MANUAL", null, "Synthetic outside book", 1000L, 1L, 100L, null, null, null, "L", "PICTURE_BOOK"), owner);
        var draftLine = order(open).items().getFirst();
        assertThatThrownBy(() -> correct(open, "Not completed", update(draftLine, same(draftLine, 2000L, 1))))
                .satisfies(e -> assertThat(error(e).error).isEqualTo("transition_conflict"));
        assertThat(stock(a)).isEqualTo(2);
    }

    @Test
    void pickupOrderCanChangeQuantityToo() {
        long a = book(2);
        long id = pickedUp(a);
        var line = order(id).items().getFirst();
        jdbc.update("update order_items set checked_at=null where id=?", Long.parseLong(line.id()));
        correct(id, "Customer took two", update(line, same(line, 100000L, 2)));
        assertThat(stock(a)).isZero();
        assertThat(order(id).items().getFirst().checkedAt()).isNotNull();
        assertThat(order(id).totals().balance()).isEqualTo(100000);
    }

    @Test
    void patchOnACompletedOrderIsRefused() {
        long id = pickedUp(book(1));
        var line = order(id).items().getFirst();
        assertThatThrownBy(() -> drafts.updateItem(id, Long.parseLong(line.id()), new ItemRequest(order(id).version(), UUID.randomUUID(), null, null, null, 90000L, 1L, 250L, null, "Typo", null, "L"), owner))
                .satisfies(e -> assertThat(error(e).error).isEqualTo("transition_conflict"));
    }

    @Test
    void outsideBookFieldsAreCorrectedAndListedInTheNote() {
        lots("Lot 11");
        long id = draft();
        drafts.addItem(id, new ItemRequest(0L, UUID.randomUUID(), "MANUAL", null, "Wrogn title", 100000L, 1L, 250L, null, null, null, "L", "PICTURE_BOOK"), owner);
        checkAll(id);
        shipping.finalizeOrder(id, shipping(order(id).version(), 30000L, 300L, 0), owner);
        shipping.ship(id, new ShipRequest(order(id).version(), UUID.randomUUID(), "TRACKFIX02", null), owner);
        var line = order(id).items().getFirst();
        var fixed = new ItemRequest(null, null, null, null, "Wrong title fixed", 100000L, 1L, 250L, null, null, line.soldOn().toString(), "Lot 11", "PICTURE_BOOK");
        correct(id, "Typing mistake", update(line, fixed));
        assertThat(order(id).items().getFirst().titleSnapshot()).isEqualTo("Wrong title fixed");
        assertThat(order(id).notes().getLast().reason()).contains("Tên Wrogn title → Wrong title fixed", "Lô hàng L → Lot 11");
    }

    @Test
    void aCorrectedLineNeedsALot() {
        long a = book(3);
        long id = completed(a, 1, a, 1);
        jdbc.update("update order_items set lot_label=null where order_id=?", id);
        var first = order(id).items().getFirst();
        assertThatThrownBy(() -> correct(id, "Price typo", update(first, same(first, 90000L, 1)))).satisfies(e -> {
            assertThat(error(e).status).isEqualTo(400);
            assertThat(error(e).fieldErrors).containsOnlyKeys("changes[0].lotLabel");
        });
        assertThat(order(id).items().getFirst().unitPriceVnd()).isEqualTo(100000L);
    }

    @Test
    void updatedPriceDropsFlashSaleLink() {
        long a = book(3);
        long id = completed(a, 1, a, 1);
        long campaign = jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values('Synthetic sale',now()-interval '2 day',now()-interval '1 day',?) returning id", Long.class, owner.getId());
        jdbc.update("update order_items set flash_sale_campaign_id=? where order_id=?", campaign, id);
        var first = order(id).items().get(0);
        var second = order(id).items().get(1);
        correct(id, "Price typo", update(first, same(first, 90000L, 1)), update(second, new ItemRequest(null, null, null, null, null, 100000L, 1L, 300L, null, null, second.soldOn().toString(), "L", null)));
        var d = order(id);
        assertThat(d.items().stream().filter(i -> i.id().equals(first.id())).findFirst().orElseThrow().flashSaleCampaignId()).isNull();
        assertThat(d.items().stream().filter(i -> i.id().equals(second.id())).findFirst().orElseThrow().flashSaleCampaignId()).isEqualTo(Long.toString(campaign));
    }
}
