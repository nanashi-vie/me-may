package vn.memay.order;

import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderShippingTestSupport;

/** Owner 11/12/2026: typing mistakes on a completed pickup order are fixed in place, without moving stock, money or dates. */
class OrderPickupCorrectionTest extends OrderShippingTestSupport {
    private OrderDetail order(long id) {
        return orders.require(id, false);
    }

    private long pickedUp() {
        long id = sale(1);
        return handOver(id, 500000);
    }

    private long handOver(long id, long paid) {
        shipping.finalizeOrder(id, new ShippingRequest(order(id).version(), UUID.randomUUID(), "Synthetic receiver", "0901234567", null, null, null,
                true, true, 0L, true, "PP_CASH", null, null, 0L, null, "PICKUP"), owner);
        payments.record(id, new PaymentRequest(order(id).version(), UUID.randomUUID(), PaymentType.DEPOSIT, paid, "Paid in cash at the shop", false), null, owner);
        shipping.ship(id, new ShipRequest(order(id).version(), UUID.randomUUID(), null), owner);
        return id;
    }

    private MutationResult correct(long id, Long price, Long quantity, Long weight, String reason) {
        var line = order(id).items().getFirst();
        return drafts.updateItem(id, Long.parseLong(line.id()), new ItemRequest(order(id).version(), UUID.randomUUID(), null, null, null, price, quantity, weight, null, reason), owner);
    }

    private List<Map<String, Object>> reservations(long id) {
        return jdbc.queryForList("select state,quantity from order_reservation where order_id=?", id);
    }

    private static String field(Throwable e) {
        return ((AdminApiException) e).fieldErrors.keySet().iterator().next();
    }

    @Test
    void correctsPriceAndWeightWithoutTouchingStockPaymentsOrCompletionDate() {
        long id = pickedUp();
        var before = order(id);
        long book = Long.parseLong(before.items().getFirst().bookCopyId());
        long stock = queries.detail(book, owner).totalStock();
        var held = reservations(id);

        correct(id, 520000L, 1L, 300L, "Typed the wrong price");

        var d = order(id);
        assertThat(d.status()).isEqualTo(Status.COMPLETED);
        assertThat(d.completedAt()).isEqualTo(before.completedAt());
        assertThat(d.items().getFirst().unitPriceVnd()).isEqualTo(520000);
        assertThat(d.items().getFirst().unitWeightGrams()).isEqualTo(300);
        assertThat(d.items().getFirst().checkedAt()).isNotNull();
        assertThat(d.totals().balance()).isEqualTo(20000);
        assertThat(d.payments()).isEqualTo(before.payments());
        assertThat(d.parcelWeightGrams()).isNull();
        assertThat(d.codNeedsReview()).isEqualTo(before.codNeedsReview());
        assertThat(queries.detail(book, owner).totalStock()).isEqualTo(stock);
        assertThat(reservations(id)).isEqualTo(held);
    }

    @Test
    void historyShowsOldAndNewValuesWithTheReason() {
        long id = pickedUp();
        correct(id, 520000L, 1L, 300L, "Typed the wrong price");
        var note = order(id).notes().getLast();
        assertThat(note.operation()).isEqualTo("ITEM_CORRECTED");
        assertThat(note.reason()).contains("Đơn giá 500.000đ → 520.000đ", "Trọng lượng 250 g → 300 g", "Lý do: Typed the wrong price")
                .contains(order(id).items().getFirst().titleSnapshot()).doesNotContain("Ngày bán");
    }

    @Test
    void correctsEveryDescriptiveFieldOfAnOutsideBook() {
        long id = draft();
        drafts.addItem(id, new ItemRequest(0L, UUID.randomUUID(), "MANUAL", null, "Wrogn title", 100000L, 1L, 250L, null), owner);
        checkAll(id);
        handOver(id, 100000);
        var line = order(id).items().getFirst();
        String category = jdbc.queryForObject("select code from category order by id limit 1", String.class);
        String day = line.soldOn().minusDays(3).toString();

        drafts.updateItem(id, Long.parseLong(line.id()), new ItemRequest(order(id).version(), UUID.randomUUID(), "MANUAL", null, "Wrong title fixed", 100000L, 1L, 250L, null, "Typing mistake", day, "Lot 11", category), owner);

        var fixed = order(id).items().getFirst();
        assertThat(fixed.titleSnapshot()).isEqualTo("Wrong title fixed");
        assertThat(fixed.soldOn()).isEqualTo(LocalDate.parse(day));
        assertThat(fixed.lotLabel()).isEqualTo("Lot 11");
        assertThat(fixed.categoryCode()).isEqualTo(category);
        assertThat(fixed.checkedAt()).isNotNull();
        assertThat(order(id).notes().getLast().reason()).contains("Tên Wrogn title → Wrong title fixed", "Ngày bán", "Lô hàng (trống) → Lot 11", "Thể loại (trống) → ");
    }

    @Test
    void websiteLineLotCanBeCorrected() {
        long id = pickedUp();
        var line = order(id).items().getFirst();
        jdbc.update("update order_items set lot_label='Lô 3' where id=?", Long.parseLong(line.id()));
        drafts.updateItem(id, Long.parseLong(line.id()), new ItemRequest(order(id).version(), UUID.randomUUID(), null, null, null, 500000L, 1L, 250L, null, "Wrong lot", null, "Lô 5"), owner);
        assertThat(order(id).items().getFirst().lotLabel()).isEqualTo("Lô 5");
        assertThat(order(id).notes().getLast().reason()).contains("Lô hàng Lô 3 → Lô 5");
    }

    @Test
    void needsAReasonARealChangeAndTheSameQuantity() {
        long id = pickedUp();
        assertThatThrownBy(() -> correct(id, 520000L, 1L, 250L, " ")).satisfies(e -> assertThat(field(e)).isEqualTo("reason"));
        assertThatThrownBy(() -> correct(id, 500000L, 1L, 250L, "Nothing changed")).satisfies(e -> assertThat(field(e)).isEqualTo("reason"));
        assertThatThrownBy(() -> correct(id, 500000L, 2L, 250L, "One more")).satisfies(e -> assertThat(field(e)).isEqualTo("quantity"));
        assertThatThrownBy(() -> correct(id, 500000L, 1L, null, "No weight")).satisfies(e -> assertThat(field(e)).isEqualTo("unitWeightGrams"));
        assertThat(order(id).items().getFirst().unitPriceVnd()).isEqualTo(500000);
    }

    @Test
    void stillWorksAfterTheWebsiteBookIsTrashed() {
        long id = pickedUp();
        jdbc.update("update book_copy set deleted_at=current_timestamp where id=?", Long.parseLong(order(id).items().getFirst().bookCopyId()));
        correct(id, 480000L, 1L, 250L, "Typed the wrong price");
        assertThat(order(id).totals().balance()).isEqualTo(-20000);
    }

    @Test
    void otherCompletedAndReturnedOrdersStayLockedAndBooksCannotBeAddedOrRemoved() {
        long shipped = shippedOrder();
        assertThatThrownBy(() -> correct(shipped, 520000L, 1L, 250L, "Typed the wrong price")).isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.error).isEqualTo("transition_conflict"));

        long id = pickedUp();
        var line = order(id).items().getFirst();
        long version = order(id).version();
        assertThatThrownBy(() -> drafts.addItem(id, new ItemRequest(version, UUID.randomUUID(), "MANUAL", null, "One more", 1000L, 1L, 100L, null), owner)).isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.error).isEqualTo("transition_conflict"));
        assertThatThrownBy(() -> drafts.removeItem(id, Long.parseLong(line.id()), new ReasonRequest(version, UUID.randomUUID(), "Remove"), owner)).isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.error).isEqualTo("transition_conflict"));

        shipping.returnOrder(id, new ReturnRequest(version, UUID.randomUUID(), "Customer returned", true, List.of(new ReturnItem(line.id(), 1L, 1L, "Received"))), owner);
        assertThatThrownBy(() -> correct(id, 520000L, 1L, 250L, "Typed the wrong price")).isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.error).isEqualTo("transition_conflict"));
    }
}
