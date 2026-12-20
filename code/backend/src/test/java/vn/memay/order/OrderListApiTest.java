package vn.memay.order;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import tools.jackson.databind.JsonNode;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.OrderTestSupport;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

class OrderListApiTest extends OrderTestSupport {
    private static final String BASE = "/api/v1/admin/orders";
    @Value("${local.server.port}") int port;
    private AdminHttpClient api;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    private long order(String status) {
        long id = draft();
        jdbc.update("update orders set status=? where id=?", status, id);
        return id;
    }

    private long returned() {
        long id = order("CANCELLED");
        jdbc.update("insert into order_returns(order_id,item_id,quantity_received,quantity_restocked,reason,created_by,created_at,request_id) values(?,?,0,0,'Synthetic',?,current_timestamp,?)",
                id, manual(id, 10000, 1, 100), owner.getId(), UUID.randomUUID());
        return id;
    }

    private void at(long id, String column, String instant) {
        jdbc.update("update orders set " + column + "=cast(? as timestamptz) where id=?", instant, id);
    }

    private JsonNode get(String query) throws Exception {
        var response = api.send("GET", BASE + query, null, false);
        assertThat(response.statusCode()).as(query).isEqualTo(200);
        return tree(response);
    }

    private List<Long> listed(String query) throws Exception {
        var ids = new ArrayList<Long>();
        for (var item : get(query).path("items")) ids.add(Long.parseLong(item.path("id").asString()));
        return ids;
    }

    @Test void everyOrderBelongsToExactlyOneGroup() throws Exception {
        long draft = order("DRAFT"), keep = order("KEEPING"), ready = order("READY_TO_SHIP"), done = order("COMPLETED");
        long cancelled = order("CANCELLED"), returned = returned(), trashed = order("DRAFT");
        jdbc.update("update orders set deleted_at=current_timestamp where id=?", trashed);
        assertThat(listed("?group=ACTION")).containsExactly(draft);
        assertThat(listed("?group=PACKING")).containsExactly(ready);
        assertThat(listed("?group=KEEPING")).containsExactly(keep);
        assertThat(listed("?group=COMPLETED")).containsExactly(done);
        assertThat(listed("?group=CLOSED")).containsExactlyInAnyOrder(cancelled, returned);
        assertThat(listed("?group=ALL")).hasSize(6).isEqualTo(listed("")).isEqualTo(listed("?group="));
        assertThat(listed("?group=CLOSED&status=RETURNED")).containsExactly(returned);
        assertThat(listed("?group=COMPLETED&status=DRAFT")).isEmpty();
    }

    @Test void packingGroupListsReadyOldestFirst() throws Exception {
        long newer = order("READY_TO_SHIP"), older = order("READY_TO_SHIP");
        at(newer, "created_at", "2026-02-02T00:00:00Z");
        at(older, "created_at", "2026-01-01T00:00:00Z");
        order("DRAFT");
        assertThat(listed("?group=PACKING")).containsExactly(older, newer);
    }

    @Test void unsuccessfulStatusIs400() throws Exception {
        assertThat(api.send("GET", BASE + "?status=UNSUCCESSFUL", null, false).statusCode()).isEqualTo(400);
    }

    private long withChannels(String tiktok, String threads, String zalo, String facebook, String instagram) {
        long id = draft();
        jdbc.update("update customer set tiktok_id=?,threads_id=?,zalo_name=?,facebook_name=?,instagram_id=? where id=(select customer_id from orders where id=?)", tiktok, threads, zalo, facebook, instagram, id);
        return id;
    }

    private JsonNode summary(long id) throws Exception {
        for (var item : get("?size=100").path("items")) if (item.path("id").asString().equals(Long.toString(id))) return item;
        throw new AssertionError("missing " + id);
    }

    @Test void customerChannelPrefersTiktokThenThreadsThenZaloThenFacebookThenInstagram() throws Exception {
        long all = withChannels("tt.reader", "th.reader", "Zalo Reader", "FB Reader", "IG Reader"),
                noTiktok = withChannels("  ", "th.only", "Zalo Only", "FB", "IG"),
                zaloOnly = withChannels(null, null, "Zalo Mẹ Bin", "FB", "IG"),
                fbOnly = withChannels(null, null, " ", "Hương Thi FB", "@huong.ig"),
                igOnly = withChannels(null, null, null, "", "@huong.ig"),
                none = withChannels(null, "", null, null, " ");
        assertThat(summary(all).path("customerChannel").path("type").asString()).isEqualTo("TIKTOK");
        assertThat(summary(all).path("customerChannel").path("value").asString()).isEqualTo("tt.reader");
        assertThat(summary(noTiktok).path("customerChannel").path("type").asString()).isEqualTo("THREADS");
        assertThat(summary(zaloOnly).path("customerChannel").path("value").asString()).isEqualTo("Zalo Mẹ Bin");
        assertThat(summary(fbOnly).path("customerChannel").path("type").asString()).isEqualTo("FACEBOOK");
        assertThat(summary(fbOnly).path("customerChannel").path("value").asString()).isEqualTo("Hương Thi FB");
        assertThat(summary(igOnly).path("customerChannel").path("type").asString()).isEqualTo("INSTAGRAM");
        assertThat(summary(igOnly).path("customerChannel").path("value").asString()).isEqualTo("@huong.ig");
        assertThat(summary(none).path("customerChannel").isNull()).isTrue();
        assertThat(listed("?q=H%C6%B0%C6%A1ng%20Thi")).containsExactly(fbOnly);
        assertThat(listed("?q=huong.ig")).containsExactlyInAnyOrder(fbOnly, igOnly);
    }

    @Test void channelFollowsCurrentProfile() throws Exception {
        long id = withChannels(null, null, "Old", null, null);
        jdbc.update("update customer set tiktok_id='new.handle' where id=(select customer_id from orders where id=?)", id);
        assertThat(summary(id).path("customerChannel").path("value").asString()).isEqualTo("new.handle");
    }

    @Test void rejectsUnknownGroups() throws Exception {
        for (String bad : List.of("UNKNOWN", "action"))
            for (String path : List.of("", "/stats"))
                assertThat(api.send("GET", BASE + path + "?group=" + bad, null, false).statusCode()).as(path + bad).isEqualTo(400);
    }

    @Test void staffCannotUseGroups() throws Exception {
        api.login("staff@catalogue.test");
        assertThat(api.send("GET", BASE + "?group=ACTION", null, false).statusCode()).isEqualTo(403);
    }

    @Test void ordersEachGroupByWhatNeedsAttention() throws Exception {
        for (var group : List.of(
                List.of("ACTION", "DRAFT", "created_at", "asc"),
                List.of("KEEPING", "KEEPING", "created_at", "desc"),
                List.of("COMPLETED", "COMPLETED", "completed_at", "desc"),
                List.of("CLOSED", "CANCELLED", "cancelled_at", "desc"))) {
            String column = group.get(2);
            boolean soonestFirst = group.get(3).equals("asc");
            long a = order(group.get(1)), b = order(group.get(1)), c = order(group.get(1)), d = order(group.get(1));
            // Creation order must not decide: b and c tie, d is last either way.
            at(a, column, "2026-11-20T00:00:00Z");
            at(b, column, "2026-11-10T00:00:00Z");
            at(c, column, "2026-11-10T00:00:00Z");
            at(d, column, column.equals("created_at")
                    ? (soonestFirst ? "2026-11-25T00:00:00Z" : "2026-11-05T00:00:00Z")
                    : null);
            var ids = new ArrayList<Long>();
            for (int page = 0; page < 4; page++) ids.addAll(listed("?group=" + group.get(0) + "&size=1&page=" + page));
            assertThat(ids).as(group.get(0)).isEqualTo(soonestFirst ? List.of(b, c, a, d) : List.of(a, c, b, d));
        }

        // KEEPING defaults to newest created_at even when keep_until is in reverse order or keepWarning is active.
        long olderCreatedSoonerDeadline = order("KEEPING");
        long newerCreatedLaterDeadline = order("KEEPING");
        at(olderCreatedSoonerDeadline, "created_at", "2026-11-01T00:00:00Z");
        at(newerCreatedLaterDeadline, "created_at", "2026-11-02T00:00:00Z");
        jdbc.update("update orders set keep_until=? where id=?", Timestamp.from(OrderValidation.keepUntil(Instant.now(), -2)), olderCreatedSoonerDeadline);
        jdbc.update("update orders set keep_until=? where id=?", Timestamp.from(OrderValidation.keepUntil(Instant.now(), -1)), newerCreatedLaterDeadline);
        assertThat(listed("?group=KEEPING&keepWarning=OVERDUE")).containsExactly(newerCreatedLaterDeadline, olderCreatedSoonerDeadline);
    }

    @Test void defaultListStaysNewestFirstWhateverTheStatus() throws Exception {
        long a = order("COMPLETED"), b = order("DRAFT"), c = order("KEEPING"), d = order("CANCELLED");
        at(a, "created_at", "2026-11-20T00:00:00Z");
        at(b, "created_at", "2026-11-10T00:00:00Z");
        at(c, "created_at", "2026-11-10T00:00:00Z");
        at(d, "created_at", "2026-11-25T00:00:00Z");
        for (String query : List.of("?", "?group=ALL&", "?group=&")) {
            var ids = new ArrayList<Long>();
            for (int page = 0; page < 4; page++) ids.addAll(listed(query + "size=1&page=" + page));
            assertThat(ids).as(query).isEqualTo(List.of(d, a, c, b));
        }
    }

    @Test void returnsClosingDates() throws Exception {
        long done = order("COMPLETED"), cancelled = order("CANCELLED");
        at(done, "completed_at", "2026-11-20T00:00:00Z");
        at(cancelled, "cancelled_at", "2026-11-21T00:00:00Z");
        var completedItem = get("?group=COMPLETED").path("items").get(0);
        assertThat(completedItem.path("completedAt").asString()).isEqualTo("2026-11-20T00:00:00Z");
        assertThat(completedItem.path("cancelledAt").isNull()).isTrue();
        var closedItem = get("?group=CLOSED").path("items").get(0);
        assertThat(closedItem.path("cancelledAt").asString()).isEqualTo("2026-11-21T00:00:00Z");
        assertThat(closedItem.path("completedAt").isNull()).isTrue();
    }

    private long keeping(int daysLeft) {
        long id = order("KEEPING");
        jdbc.update("update orders set keep_until=? where id=?", Timestamp.from(OrderValidation.keepUntil(Instant.now(), daysLeft)), id);
        return id;
    }

    /** One draft's id per row keeps the customer and code filters selective. */
    private long everyStatus() {
        long first = order("DRAFT");
        order("DRAFT");
        for (int days : new int[]{-1, 0, 2, 9}) keeping(days);
        order("READY_TO_SHIP");
        for (int i = 0; i < 3; i++) order("COMPLETED");
        order("CANCELLED");
        order("CANCELLED");
        returned();
        jdbc.update("update orders set deleted_at=current_timestamp where id=?", order("DRAFT"));
        return first;
    }

    @Test void countsEveryStatusOutsideTheTrash() throws Exception {
        everyStatus();
        var stats = get("/stats");
        Map.of("draft", 2, "keeping", 4, "overdue", 1, "due", 1, "soon", 1, "readyToShip", 1, "completed", 3, "cancelled", 2, "returned", 1)
                .forEach((field, count) -> assertThat(stats.path(field).asInt(-1)).as(field).isEqualTo(count));
    }

    @Test void countsIgnoreTheOpenTabSubFilterAndPage() throws Exception {
        everyStatus();
        var all = get("/stats");
        for (String query : List.of("group=COMPLETED", "status=DRAFT", "status=RETURNED", "keepWarning=OVERDUE", "page=5&size=1"))
            assertThat(get("/stats?" + query)).as(query).isEqualTo(all);
    }

    @Test void countsMatchTheListUnderSearchDatesAndCustomer() throws Exception {
        long first = everyStatus(), moved = order("COMPLETED"), alsoMoved = keeping(-1);
        at(moved, "created_at", "2026-01-05T00:00:00Z");
        at(alsoMoved, "created_at", "2026-01-06T00:00:00Z");
        String customer = jdbc.queryForObject("select customer_id::text from orders where id=?", String.class, first);
        String code = jdbc.queryForObject("select order_code from orders where id=?", String.class, moved);
        for (var scope : Map.of("size=20", 15L, "customerId=" + customer, 1L, "createdFrom=2026-01-05&createdTo=2026-01-06", 2L, "q=" + code, 1L).entrySet()) {
            String q = scope.getKey();
            var s = get("/stats?" + q);
            long action = 0, closed = 0;
            for (var status : List.of(List.of("CLOSED", "CANCELLED", "cancelled"), List.of("CLOSED", "RETURNED", "returned"))) {
                long count = s.path(status.get(2)).asLong(-1);
                assertThat(total(q + "&group=" + status.get(0) + "&status=" + status.get(1))).as(q + status).isEqualTo(count);
                closed += count;
            }
            for (var warning : List.of(List.of("OVERDUE", "overdue"), List.of("DUE", "due"), List.of("SOON", "soon")))
                assertThat(total(q + "&group=KEEPING&keepWarning=" + warning.get(0))).as(q + warning).isEqualTo(s.path(warning.get(1)).asLong(-1));
            action = s.path("draft").asLong(-1);
            long packing = s.path("readyToShip").asLong(-1), keeping = s.path("keeping").asLong(-1), completed = s.path("completed").asLong(-1);
            assertThat(List.of(total(q + "&group=ACTION"), total(q + "&group=PACKING"), total(q + "&group=KEEPING"), total(q + "&group=COMPLETED"), total(q + "&group=CLOSED")))
                    .as(q).isEqualTo(List.of(action, packing, keeping, completed, closed));
            assertThat(action + packing + keeping + completed + closed).as(q).isEqualTo(total(q + "&group=ALL")).isEqualTo(scope.getValue());
        }
    }

    private long total(String query) throws Exception {
        return get("?" + query).path("totalElements").asLong(-1);
    }

    @Test void statsStillRejectInvalidFilters() throws Exception {
        for (String bad : List.of("group=BAD", "status=BAD", "keepWarning=BAD", "size=0", "createdFrom=2026-02-30"))
            assertThat(api.send("GET", BASE + "/stats?" + bad, null, false).statusCode()).as(bad).isEqualTo(400);
    }

    @Test void listSummaryIncludesShippingFeeAndProvider() throws Exception {
        long provisional = draft(), paidShip = draft(), freeShip = draft(), pickup = draft();
        jdbc.update("update orders set shipping_fee=25000,shipping_provider='JNT' where id=?", paidShip);
        jdbc.update("update orders set shipping_fee=0,shipping_provider='SPX' where id=?", freeShip);
        jdbc.update("update orders set shipping_fee=0,shipping_provider='PICKUP' where id=?", pickup);
        assertThat(summary(provisional).path("shippingFee").isNull()).isTrue();
        assertThat(summary(provisional).path("shippingProvider").asString()).isEqualTo("JNT");
        assertThat(summary(paidShip).path("shippingFee").asLong()).isEqualTo(25000L);
        assertThat(summary(paidShip).path("shippingProvider").asString()).isEqualTo("JNT");
        assertThat(summary(freeShip).path("shippingFee").asLong()).isZero();
        assertThat(summary(freeShip).path("shippingProvider").asString()).isEqualTo("SPX");
        assertThat(summary(pickup).path("shippingFee").asLong()).isZero();
        assertThat(summary(pickup).path("shippingProvider").asString()).isEqualTo("PICKUP");
    }

    @Test void filtersAndSortsByHandoverDateInVietnamTimezone() throws Exception {
        // 2026-11-28T17:00:00Z is 2026-11-29 00:00:00+07 (start of 29/11 in Vietnam).
        long yesterdayCreatedTodayHanded = order("COMPLETED");
        at(yesterdayCreatedTodayHanded, "created_at", "2026-11-28T05:00:00Z");
        at(yesterdayCreatedTodayHanded, "completed_at", "2026-11-28T17:00:00Z");

        long pickupLater = order("COMPLETED");
        jdbc.update("update orders set shipping_provider='PICKUP' where id=?", pickupLater);
        at(pickupLater, "created_at", "2026-11-27T05:00:00Z");
        at(pickupLater, "completed_at", "2026-11-29T10:00:00Z");

        long returnedOrder = returned();
        at(returnedOrder, "created_at", "2026-11-26T05:00:00Z");
        at(returnedOrder, "completed_at", "2026-11-29T06:00:00Z");

        // Handed over 2026-11-28 23:59:59+07 (16:59:59Z) -> excluded from 29/11.
        long handedYesterday = order("COMPLETED");
        at(handedYesterday, "created_at", "2026-11-28T05:00:00Z");
        at(handedYesterday, "completed_at", "2026-11-28T16:59:59Z");

        // Created today 29/11 but not handed over -> excluded from handover filter.
        long unhandedToday = order("READY_TO_SHIP");
        at(unhandedToday, "created_at", "2026-11-29T04:00:00Z");

        String range = "completedFrom=2026-11-29&completedTo=2026-11-29";
        // group=ALL sorts newest handover first when filtering by handover date.
        assertThat(listed("?" + range)).containsExactly(pickupLater, returnedOrder, yesterdayCreatedTodayHanded);
        assertThat(listed("?group=COMPLETED&" + range)).containsExactly(pickupLater, yesterdayCreatedTodayHanded);
        assertThat(listed("?group=CLOSED&" + range)).containsExactly(returnedOrder);
        assertThat(listed("?group=PACKING&" + range)).isEmpty();

        var stats = get("/stats?" + range);
        Map.of("draft", 0, "keeping", 0, "readyToShip", 0, "completed", 2, "cancelled", 0, "returned", 1)
                .forEach((field, count) -> assertThat(stats.path(field).asInt(-1)).as(field).isEqualTo(count));
    }

    @Test void rejectsInvalidOrMixedHandoverDateFilters() throws Exception {
        for (String bad : List.of(
                "completedFrom=2026-02-30",
                "completedTo=2026-11-31",
                "completedFrom=2026-11-29&completedTo=2026-11-28",
                "createdFrom=2026-11-28&completedFrom=2026-11-29",
                "createdTo=2026-11-28&completedTo=2026-11-29")) {
            assertThat(api.send("GET", BASE + "?" + bad, null, false).statusCode()).as(bad).isEqualTo(400);
            assertThat(api.send("GET", BASE + "/stats?" + bad, null, false).statusCode()).as("/stats?" + bad).isEqualTo(400);
        }
    }

    @Test void supportsExplicitCreatedAndHandoverSortsAndRejectsUnknownSort() throws Exception {
        long oldDone = order("COMPLETED");
        long newDone = order("COMPLETED");
        long unhanded = order("KEEPING");
        at(oldDone, "created_at", "2026-11-10T00:00:00Z");
        at(oldDone, "completed_at", "2026-11-29T05:00:00Z");
        at(newDone, "created_at", "2026-11-20T00:00:00Z");
        at(newDone, "completed_at", "2026-11-29T01:00:00Z");
        at(unhanded, "created_at", "2026-11-15T00:00:00Z");

        assertThat(listed("?group=ALL&sort=created_asc")).containsExactly(oldDone, unhanded, newDone);
        assertThat(listed("?group=ALL&sort=created_desc")).containsExactly(newDone, unhanded, oldDone);
        assertThat(listed("?group=ALL&sort=completed_desc")).containsExactly(oldDone, newDone, unhanded);
        assertThat(listed("?group=ALL&sort=completed_asc")).containsExactly(newDone, oldDone, unhanded);
        assertThat(listed("?group=COMPLETED&sort=created_asc")).containsExactly(oldDone, newDone);
        assertThat(listed("?group=ALL&completedFrom=2026-11-29&completedTo=2026-11-29&sort=created_asc"))
                .containsExactly(oldDone, newDone);

        assertThat(api.send("GET", BASE + "/stats?sort=created_asc", null, false).statusCode()).isEqualTo(200);
        for (String bad : List.of("sort=keep_until", "sort=bad")) {
            assertThat(api.send("GET", BASE + "?" + bad, null, false).statusCode()).as(bad).isEqualTo(400);
            assertThat(api.send("GET", BASE + "/stats?" + bad, null, false).statusCode()).as("/stats?" + bad).isEqualTo(400);
        }
    }

    @Test void searchesOrdersByCatalogAndManualBooksWithAccentsMultiWordCodeAndLot() throws Exception {
        var book = ready();
        long orderA = order("KEEPING");
        long listingId = jdbc.queryForObject("select id from listing where book_copy_id=?", Long.class, Long.parseLong(book.id()));
        jdbc.update(
                "insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'CATALOG',?,?,?,?,10000,1,200,?)",
                orderA, Long.parseLong(book.id()), listingId, book.bookCode(), book.title(), owner.getId());
        jdbc.update("update book_copy set title=? where id=?", "Sách Ngoại Văn Đổi Tên", Long.parseLong(book.id()));
        jdbc.update(
                "insert into order_items(order_id,source_type,title_snapshot,lot_label,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'MANUAL','Mẹ Mây Truyện Cổ Tích','Lô Mỹ 11',50000,2,300,?)",
                orderA, owner.getId());

        long orderB = order("COMPLETED");
        jdbc.update(
                "insert into order_items(order_id,source_type,title_snapshot,lot_label,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'MANUAL','Fun to learn french','T7 - 2026',120000,1,400,?)",
                orderB, owner.getId());
        jdbc.update(
                "insert into order_items(order_id,source_type,title_snapshot,lot_label,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'MANUAL','Horrible christmas','T7 - 2026',75000,1,300,?)",
                orderB, owner.getId());

        long lanCustomer = jdbc.queryForObject(
                "insert into customer(full_name,phone,default_address,created_by) values('Lan Nguyễn','0909999888','HCM',?) returning id",
                Long.class, owner.getId());
        long orderC = jdbc.queryForObject(
                "insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,status,created_by) values(?,'KH-LAN','Lan Nguyễn','DRAFT',?) returning id",
                Long.class, lanCustomer, owner.getId());
        jdbc.update(
                "insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'MANUAL','Unrelated Book',30000,1,150,?)",
                orderC, owner.getId());

        // Multi-word reversed order matches single item, updates stats, and does not return sibling item.
        var french = get("?q=french%20learn");
        assertThat(french.path("items")).hasSize(1);
        assertThat(french.path("items").get(0).path("id").asString()).isEqualTo(String.valueOf(orderB));
        assertThat(french.path("items").get(0).path("matchedItems")).hasSize(1);
        assertThat(french.path("items").get(0).path("matchedItems").get(0).path("title").asString()).isEqualTo("Fun to learn french");
        assertThat(french.path("items").get(0).path("matchedItems").get(0).path("quantity").asLong()).isEqualTo(1);
        assertThat(french.path("items").get(0).path("matchedItems").get(0).path("lotLabel").asString()).isEqualTo("T7 - 2026");
        var frenchStats = get("/stats?q=french%20learn");
        assertThat(frenchStats.path("completed").asLong()).isEqualTo(1);
        assertThat(frenchStats.path("keeping").asLong()).isZero();
        assertThat(frenchStats.path("draft").asLong()).isZero();

        // Words split across two different book rows in the same order must NOT match.
        assertThat(listed("?q=french%20christmas")).isEmpty();

        // Accent-insensitive Vietnamese search on manual item.
        var vn = get("?q=me%20may%20co%20tich");
        assertThat(vn.path("items")).hasSize(1);
        assertThat(vn.path("items").get(0).path("id").asString()).isEqualTo(String.valueOf(orderA));
        assertThat(vn.path("items").get(0).path("matchedItems").get(0).path("quantity").asLong()).isEqualTo(2);

        // Lot label + title on the same item row.
        assertThat(listed("?q=T7%20french")).containsExactly(orderB);

        // Catalog book code and updated live catalog title both match orderA.
        assertThat(listed("?q=" + java.net.URLEncoder.encode(book.bookCode(), java.nio.charset.StandardCharsets.UTF_8))).containsExactly(orderA);
        assertThat(listed("?q=ngoai%20van%20doi%20ten")).containsExactly(orderA);

        // Customer-only match returns empty matchedItems.
        var byCustomer = get("?q=Lan");
        assertThat(byCustomer.path("items")).hasSize(1);
        assertThat(byCustomer.path("items").get(0).path("id").asString()).isEqualTo(String.valueOf(orderC));
        assertThat(byCustomer.path("items").get(0).path("matchedItems")).isEmpty();
    }

    @Test void searchesByExactTrackingCodeOfAnyShipmentAttempt() throws Exception {
        long failedThenShipped = order("COMPLETED"), legacy = order("COMPLETED"), other = order("COMPLETED");
        jdbc.update("insert into order_shipments(order_id,attempt_no,state,shipping_snapshot,tracking_code) values(?,1,'FAILED','{}',?),(?,2,'HANDED_OVER','{}',?)",
                failedThenShipped, "860000000001", failedThenShipped, "860000000002");
        jdbc.update("update orders set tracking_code=? where id=?", "860000000002", failedThenShipped);
        jdbc.update("update orders set tracking_code=? where id=?", "LEGACY12345", legacy);
        jdbc.update("insert into order_shipments(order_id,attempt_no,state,shipping_snapshot,tracking_code) values(?,1,'HANDED_OVER','{}',?)",
                other, "860000000099");

        assertThat(listed("?q=860000000001")).containsExactly(failedThenShipped);
        assertThat(listed("?q=%20860000000002%20")).containsExactly(failedThenShipped);
        assertThat(listed("?q=legacy12345")).containsExactly(legacy);
        assertThat(listed("?q=86000000000")).isEmpty();
        assertThat(get("/stats?q=860000000099").path("completed").asInt(-1)).isEqualTo(1);
    }

    private void soldOn(long orderId, String... days) {
        for (String day : days) jdbc.update("update order_items set sold_on=cast(? as date) where id=?", day, manual(orderId, 10000, 1, 100));
    }

    @Test void soldRangeListsOrdersWithAnyLineInRange() throws Exception {
        long a = order("KEEPING"), b = order("DRAFT");
        soldOn(a, "2026-12-08", "2026-12-09");
        soldOn(b, "2026-12-08");
        assertThat(listed("?soldFrom=2026-12-09&soldTo=2026-12-09")).containsExactly(a);
        assertThat(get("/stats?soldFrom=2026-12-09&soldTo=2026-12-09").path("keeping").asInt(-1)).isEqualTo(1);
        assertThat(get("/stats?soldFrom=2026-12-09&soldTo=2026-12-09").path("draft").asInt(-1)).isZero();
        assertThat(listed("?soldTo=2026-12-08")).containsExactlyInAnyOrder(a, b);
    }

    @Test void soldRangeRejectsMixedOrReversedDates() throws Exception {
        for (String bad : List.of("soldFrom=2026-12-09&createdFrom=2026-12-01", "soldTo=2026-12-09&completedTo=2026-12-09",
                "soldFrom=2026-12-10&soldTo=2026-12-09", "soldFrom=09-12-2026", "sort=sold_x")) {
            assertThat(api.send("GET", BASE + "?" + bad, null, false).statusCode()).as(bad).isEqualTo(400);
            assertThat(api.send("GET", BASE + "/stats?" + bad, null, false).statusCode()).as("/stats?" + bad).isEqualTo(400);
        }
        var reversed = tree(api.send("GET", BASE + "?soldFrom=2026-12-10&soldTo=2026-12-09", null, false));
        assertThat(reversed.toString()).contains("soldFrom");
    }

    @Test void sortsBySoldDateNullsLast() throws Exception {
        long a = order("DRAFT"), b = order("DRAFT"), c = order("DRAFT");
        soldOn(a, "2026-12-01", "2026-12-09");
        soldOn(b, "2026-12-07");
        assertThat(listed("?sort=sold_desc")).containsExactly(a, b, c);
        assertThat(listed("?sort=sold_asc")).containsExactly(b, a, c);
    }

    @Test void allTabDefaultsToSoldDescWhenFilteringSold() throws Exception {
        long a = order("DRAFT"), b = order("DRAFT");
        soldOn(a, "2026-12-09");
        soldOn(b, "2026-12-08"); // b is newer, so the default created_at desc would list b first
        assertThat(listed("?soldFrom=2026-12-01&soldTo=2026-12-09")).containsExactly(a, b);
    }

    private void titled(long orderId, String title, String day) {
        jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,sold_on,created_by) values(?,'MANUAL',?,10000,1,100,cast(? as date),?)",
                orderId, title, day, owner.getId());
    }

    private List<String> matchedTitles(JsonNode page, long orderId) {
        var titles = new ArrayList<String>();
        for (var item : page.path("items"))
            if (Long.parseLong(item.path("id").asString()) == orderId)
                for (var m : item.path("matchedItems")) titles.add(m.path("title").asString());
        return titles;
    }

    @Test void soldRangeListsTheBooksAddedInRange() throws Exception {
        long a = order("KEEPING");
        titled(a, "Old book", "2026-12-08");
        titled(a, "Pop-up Christmas", "2026-12-09");
        titled(a, "Bluey Christmas", "2026-12-09");
        assertThat(matchedTitles(get("?soldFrom=2026-12-09&soldTo=2026-12-09"), a)).containsExactly("Pop-up Christmas", "Bluey Christmas");
        assertThat(matchedTitles(get("?soldTo=2026-12-08"), a)).containsExactly("Old book");
        assertThat(matchedTitles(get(""), a)).isEmpty();
    }

    @Test void searchAndSoldRangeListOnlyBooksMatchingBoth() throws Exception {
        long a = order("KEEPING");
        titled(a, "Christmas Bear", "2026-12-08");
        titled(a, "Pop-up Christmas", "2026-12-09");
        titled(a, "Peppa Pig", "2026-12-09");
        assertThat(matchedTitles(get("?q=christmas&soldFrom=2026-12-09&soldTo=2026-12-09"), a)).containsExactly("Pop-up Christmas");
    }

    @Test void summaryCarriesLastSoldOn() throws Exception {
        long a = order("DRAFT"), empty = order("DRAFT");
        soldOn(a, "2026-12-03", "2026-12-09");
        for (var item : get("").path("items")) {
            long id = Long.parseLong(item.path("id").asString());
            if (id == a) assertThat(item.path("lastSoldOn").asString()).isEqualTo("2026-12-09");
            if (id == empty) assertThat(item.path("lastSoldOn").isNull()).isTrue();
        }
    }

    private long lotLine(long order, String title, String day, String lot) {
        long item = manual(order, 10000, 1, 100);
        jdbc.update("update order_items set title_snapshot=?,sold_on=cast(? as date),lot_label=? where id=?", title, day, lot, item);
        return item;
    }

    private static String q(String text) {
        return java.net.URLEncoder.encode(text, java.nio.charset.StandardCharsets.UTF_8);
    }

    @Test void filtersOrdersAndTabCountsByLot() throws Exception {
        long a = order("KEEPING"), accent = order("KEEPING"), bare = order("DRAFT"), none = order("DRAFT");
        lotLine(a, "One", "2026-12-09", "Lô A");
        lotLine(accent, "Two", "2026-12-09", "Lô Á");
        lotLine(bare, "Three", "2026-12-09", "A");
        lotLine(bare, "Four", "2026-12-09", null);
        lotLine(none, "Five", "2026-12-09", null);
        assertThat(listed("?lot=" + q(" LÔ  a"))).containsExactly(a);
        assertThat(listed("?noLot=true")).containsExactlyInAnyOrder(bare, none);
        var stats = get("/stats?lot=" + q("lô a"));
        assertThat(stats.path("keeping").asInt(-1)).isEqualTo(1);
        assertThat(stats.path("draft").asInt(-1)).isZero();
        assertThat(get("/stats?noLot=true").path("draft").asInt(-1)).isEqualTo(2);
        assertThat(listed("?lot=&noLot=false")).hasSize(4);
        for (String bad : List.of("?noLot=true&lot=A", "?lot=" + "x".repeat(61)))
            assertThat(api.send("GET", BASE + bad, null, false).statusCode()).as(bad).isEqualTo(400);
    }

    @Test void lotAndSaleDateMustBeOnTheSameLine() throws Exception {
        long split = order("KEEPING"), match = order("KEEPING");
        lotLine(split, "Old", "2026-12-08", "Lô A");
        lotLine(split, "New", "2026-12-09", "Lô B");
        lotLine(match, "New", "2026-12-09", "Lô A");
        assertThat(listed("?soldFrom=2026-12-09&soldTo=2026-12-09&lot=" + q("Lô A"))).containsExactly(match);
        assertThat(listed("?soldFrom=2026-12-09&lot=" + q("Lô A"))).containsExactly(match);
        assertThat(listed("?soldTo=2026-12-08&lot=" + q("Lô A"))).containsExactly(split);
    }

    @Test void matchedItemsAreTheBooksOfThatLot() throws Exception {
        long id = order("KEEPING");
        lotLine(id, "One", "2026-12-09", "Lô A");
        lotLine(id, "Two", "2026-12-09", "Lô B");
        lotLine(id, "Three", "2026-12-09", null);
        assertThat(matchedTitles(get("?lot=" + q("lô a")), id)).containsExactly("One");
        assertThat(matchedTitles(get("?noLot=true"), id)).containsExactly("Three");
    }

    @Test void lotNamesWithSymbolsMatchExactly() throws Exception {
        long id = order("KEEPING"), other = order("KEEPING");
        lotLine(id, "One", "2026-12-09", "T7 100%_+&#");
        lotLine(other, "Two", "2026-12-09", "T7 1000_+&#");
        assertThat(listed("?lot=" + q("T7 100%_+&#"))).containsExactly(id);
    }

    @Test void listsLotsOncePerKeyNewestFirst() throws Exception {
        long id = order("KEEPING");
        jdbc.update("delete from order_lot");
        for (int i = 1; i <= 12; i++) {
            lots("Lô " + i);
            long item = lotLine(id, "Book " + i, "2026-12-09", "Lô " + i);
            jdbc.update("update order_items set added_at=cast(? as timestamptz) where id=?", String.format("2026-12-01T00:%02d:00Z", i), item);
        }
        jdbc.update("update order_lot set created_at='2026-11-01T00:00:00Z'");
        jdbc.update("update order_items set added_at='2026-12-02T00:00:00Z',lot_label='LÔ  3' where id=?", lotLine(id, "Again", "2026-12-09", null));
        var recent = get("/lots");
        assertThat(recent).hasSize(10);
        assertThat(recent.get(0).asString()).isEqualTo("Lô 3");
        assertThat(recent.get(1).asString()).isEqualTo("Lô 12");
        assertThat(get("/lots?all=true")).hasSize(12);
        var staff = new AdminHttpClient(port);
        staff.login("staff@catalogue.test");
        assertThat(staff.send("GET", BASE + "/lots?all=true", null, false).statusCode()).isEqualTo(403);
        assertThat(staff.send("GET", BASE + "?lot=A", null, false).statusCode()).isEqualTo(403);
    }
}
