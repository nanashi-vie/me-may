package vn.memay.order;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import tools.jackson.databind.JsonNode;
import vn.memay.common.AdminApiException;
import vn.memay.dashboard.DashboardService;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.OrderShippingTestSupport;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.support.AdminHttpClient.*;

/** Checking the books of an order: kept on the server, required before hand-over (owner 10/12/2026). */
class OrderCheckTest extends OrderShippingTestSupport {
    private static final String BASE = "/api/v1/admin/orders";
    @Value("${local.server.port}") int port;
    @Autowired OrderKeepService keeps;
    private AdminHttpClient api;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    /** Two outside books, nothing checked. */
    private long twoBooks() {
        long id = draft();
        drafts.addItem(id, new ItemRequest(0L, UUID.randomUUID(), "MANUAL", null, "First", 100000L, 2L, 200L, null, null, null, "L", "PICTURE_BOOK"), owner);
        drafts.addItem(id, new ItemRequest(1L, UUID.randomUUID(), "MANUAL", null, "Second", 100000L, 1L, 200L, null, null, null, "L", "PICTURE_BOOK"), owner);
        return id;
    }

    private long packing() {
        long id = twoBooks();
        shipping.finalizeOrder(id, shipping(version(id), 0L, 900L, 0), owner);
        return id;
    }

    private long version(long id) { return orders.require(id, false).version(); }
    private OrderItem item(long id, int index) { return orders.require(id, false).items().get(index); }
    private List<Boolean> checks(long id) { return orders.require(id, false).items().stream().map(i -> i.checkedAt() != null).toList(); }

    private java.net.http.HttpResponse<String> check(long id, int index, long version, boolean checked) throws Exception {
        return api.send("PUT", BASE + "/" + id + "/items/" + item(id, index).id() + "/check", json(Map.of("version", version, "checked", checked)), true);
    }

    private void edit(long id, int index, String title, long price, long quantity, long weight) {
        drafts.updateItem(id, Long.parseLong(item(id, index).id()),
                new ItemRequest(version(id), UUID.randomUUID(), "MANUAL", null, title, price, quantity, weight, null, "Synthetic", null, "L", "PICTURE_BOOK"), owner);
    }

    private JsonNode row(String query, long id) throws Exception {
        for (var item : tree(api.send("GET", BASE + query, null, false)).path("items"))
            if (item.path("id").asString().equals(Long.toString(id))) return item;
        throw new AssertionError("missing " + id);
    }

    private List<Long> listed(String query) throws Exception {
        var ids = new java.util.ArrayList<Long>();
        for (var item : tree(api.send("GET", BASE + query, null, false)).path("items")) ids.add(Long.parseLong(item.path("id").asString()));
        return ids;
    }

    @Test void checksAreStoredWithWhoAndWhenWithoutChangingTheOrderVersion() throws Exception {
        long id = twoBooks(), version = version(id);
        assertThat(check(id, 0, version, true).statusCode()).isEqualTo(204);
        assertThat(checks(id)).containsExactly(true, false);
        assertThat(version(id)).isEqualTo(version);
        assertThat(jdbc.queryForObject("select checked_by from order_items where id=?", Long.class, Long.parseLong(item(id, 0).id()))).isEqualTo(owner.getId());
        var first = item(id, 0).checkedAt();
        assertThat(check(id, 0, version, true).statusCode()).isEqualTo(204);
        assertThat(item(id, 0).checkedAt()).as("checking twice keeps the first time").isEqualTo(first);
        assertThat(tree(api.send("GET", BASE + "/" + id, null, false)).path("items").get(0).path("checkedAt").isNull()).isFalse();
        assertThat(check(id, 0, version, false).statusCode()).isEqualTo(204);
        assertThat(checks(id)).containsExactly(false, false);
    }

    @Test void refusesStaleOrdersOtherOrdersItemsStaffAndFinishedOrders() throws Exception {
        long id = twoBooks(), other = twoBooks();
        assertThat(check(id, 0, version(id) - 1, true).statusCode()).isEqualTo(409);
        assertThat(api.send("PUT", BASE + "/" + id + "/items/" + item(other, 0).id() + "/check", json(Map.of("version", version(id), "checked", true)), true).statusCode()).isEqualTo(404);
        assertThat(api.send("PUT", BASE + "/" + id + "/items/" + item(id, 0).id() + "/check", json(Map.of("version", version(id))), true).statusCode()).isEqualTo(400);
        for (String status : List.of("COMPLETED", "CANCELLED")) {
            jdbc.update("update orders set status=? where id=?", status, other);
            assertThat(check(other, 0, version(other), true).statusCode()).as(status).isEqualTo(409);
        }
        api.login("staff@catalogue.test");
        assertThat(check(id, 0, version(id), true).statusCode()).isEqualTo(403);
        assertThat(checks(id)).containsExactly(false, false);
    }

    @Test void onlyARealChangeToALineClearsItsCheck() {
        long id = twoBooks();
        checkAll(id);
        edit(id, 0, "First", 90000, 2, 250);
        edit(id, 0, "First", 90000, 1, 250);
        assertThat(checks(id)).as("price, weight or fewer copies").containsExactly(true, true);
        edit(id, 0, "First", 90000, 2, 250);
        assertThat(checks(id)).as("more copies").containsExactly(false, true);
        checkAll(id);
        edit(id, 1, "Renamed", 100000, 1, 200);
        assertThat(checks(id)).as("another title").containsExactly(true, false);
        checkAll(id);
        drafts.addItem(id, new ItemRequest(version(id), UUID.randomUUID(), "MANUAL", null, "Third", 100000L, 1L, 200L, null, null, null, "L", "PICTURE_BOOK"), owner);
        assertThat(checks(id)).as("new line").containsExactly(true, true, false);
    }

    @Test void packingMayStartUncheckedButHandOverNeedsEveryBookChecked() throws Exception {
        long id = packing();
        assertThat(orders.require(id, false).status()).isEqualTo(Status.READY_TO_SHIP);
        assertThat(check(id, 0, version(id), true).statusCode()).isEqualTo(204);
        var ship = new ShipRequest(version(id), UUID.randomUUID(), "TRACKCHECK01");
        assertThatThrownBy(() -> shipping.ship(id, ship, owner)).isInstanceOfSatisfying(AdminApiException.class, e -> {
            assertThat(e.status).isEqualTo(409);
            assertThat(e.error).isEqualTo("books_unchecked");
        });
        assertThat(orders.require(id, false).status()).isEqualTo(Status.READY_TO_SHIP);
        assertThat(check(id, 1, version(id), true).statusCode()).isEqualTo(204);
        assertThat(shipping.ship(id, ship, owner).status()).isEqualTo(Status.COMPLETED);
    }

    @Test void pickupAlsoNeedsEveryBookChecked() {
        long id = twoBooks();
        deposit(id, version(id), 300000);
        shipping.finalizeOrder(id, new ShippingRequest(version(id), UUID.randomUUID(), "Receiver", "0901234567", null, null, null, false, false, null, false, "PP_CASH", null, null, 0L, null, "PICKUP"), owner);
        assertThatThrownBy(() -> shipping.ship(id, new ShipRequest(version(id), UUID.randomUUID(), null), owner))
                .isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.error).isEqualTo("books_unchecked"));
        checkAll(id);
        assertThat(shipping.ship(id, new ShipRequest(version(id), UUID.randomUUID(), null), owner).status()).isEqualTo(Status.COMPLETED);
    }

    @Test void checksSurvivePackingAndReopening() {
        long id = twoBooks();
        checkAll(id);
        shipping.finalizeOrder(id, shipping(version(id), 0L, 900L, 0), owner);
        assertThat(checks(id)).containsExactly(true, true);
        keeps.reopen(id, new ReasonRequest(version(id), UUID.randomUUID(), "Add a book"), owner);
        assertThat(checks(id)).containsExactly(true, true);
    }

    private void packedAt(long id, String instant) {
        jdbc.update("update order_shipments set created_at=cast(? as timestamptz) where order_id=?", instant, id);
    }

    @Test void packingTabPutsUncheckedOrdersFirstThenTheLongestWaiting() throws Exception {
        long checkedOld = packing(), checkedNew = packing(), partly = packing(), untouched = packing();
        checkAll(checkedOld);
        checkAll(checkedNew);
        check(partly, 0, version(partly), true);
        packedAt(checkedOld, "2026-12-01T00:00:00Z");
        packedAt(checkedNew, "2026-12-05T00:00:00Z");
        packedAt(partly, "2026-12-04T00:00:00Z");
        packedAt(untouched, "2026-12-03T00:00:00Z");
        // An old keep that moved to packing late must not jump ahead.
        jdbc.update("update orders set created_at='2026-01-01T00:00:00Z' where id=?", partly);
        assertThat(listed("?group=PACKING")).containsExactly(untouched, partly, checkedOld, checkedNew);
        assertThat(listed("?group=PACKING&packing=UNCHECKED")).containsExactly(untouched, partly);
        assertThat(listed("?group=PACKING&packing=CHECKED")).containsExactly(checkedOld, checkedNew);

        var row = row("?group=ALL", partly);
        assertThat(row.path("itemLines").asInt()).isEqualTo(2);
        assertThat(row.path("checkedLines").asInt()).isEqualTo(1);
        assertThat(row.path("packingSince").asString()).startsWith("2026-12-04T00:00:00");
        assertThat(row("?group=ACTION", twoBooks()).path("packingSince").isNull()).isTrue();
        assertThat(api.send("GET", BASE + "?packing=BAD", null, false).statusCode()).isEqualTo(400);
    }

    @Autowired DashboardService dashboard;

    @Test void statsAndDashboardCountPackingOrdersStillUnchecked() throws Exception {
        checkAll(packing());
        packing();
        twoBooks();
        var stats = tree(api.send("GET", BASE + "/stats?group=PACKING&packing=CHECKED", null, false));
        assertThat(stats.path("readyToShip").asInt()).isEqualTo(2);
        assertThat(stats.path("readyUnchecked").asInt()).isEqualTo(1);
        var todo = tree(api.send("GET", "/api/v1/admin/dashboard?from=2026-12-01&to=2026-12-10", null, false)).path("todo");
        assertThat(todo.path("readyToShip").asInt()).isEqualTo(2);
        assertThat(todo.path("readyUnchecked").asInt()).isEqualTo(1);
    }
}
