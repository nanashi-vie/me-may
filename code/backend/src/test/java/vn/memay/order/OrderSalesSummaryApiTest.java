package vn.memay.order;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import tools.jackson.databind.JsonNode;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.OrderTestSupport;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

@Import(OrderSalesSummaryApiTest.MovableClock.class)
class OrderSalesSummaryApiTest extends OrderTestSupport {
    private static final String BASE = "/api/v1/admin/orders/sales-summary";
    @Value("${local.server.port}") int port;
    private AdminHttpClient api;

    /** A clock the test can move, to check the Vietnam day boundary. */
    @TestConfiguration
    static class MovableClock {
        static volatile Instant now = Instant.parse("2026-12-09T03:00:00Z");
        @Bean @Primary Clock movableClock() {
            return new Clock() {
                @Override public ZoneId getZone() { return ZoneOffset.UTC; }
                @Override public Clock withZone(ZoneId zone) { return this; }
                @Override public Instant instant() { return now; }
            };
        }
    }

    @BeforeEach void login() throws Exception {
        login(Instant.parse("2026-12-09T03:00:00Z"));
    }

    /** Sessions follow the app clock, so sign in again after moving it. */
    private void login(Instant at) throws Exception {
        MovableClock.now = at;
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    private long order(String status) {
        long id = draft();
        jdbc.update("update orders set status=? where id=?", status, id);
        return id;
    }

    private long line(long orderId, String day, long price, long quantity, Long weight) {
        long item = manual(orderId, price, quantity, weight == null ? 1 : weight);
        jdbc.update("update order_items set sold_on=cast(? as date), unit_weight_grams=? where id=?", day, weight, item);
        return item;
    }

    private JsonNode get(String query) throws Exception {
        var response = api.send("GET", BASE + query, null, false);
        assertThat(response.statusCode()).as(query).isEqualTo(200);
        return tree(response);
    }

    private void expect(JsonNode s, long books, long orders, long amount, long grams, long missing) {
        assertThat(s.path("books").asLong(-1)).as("books").isEqualTo(books);
        assertThat(s.path("orders").asLong(-1)).as("orders").isEqualTo(orders);
        assertThat(s.path("bookAmountVnd").asLong(-1)).as("bookAmountVnd").isEqualTo(amount);
        assertThat(s.path("weightGrams").asLong(-1)).as("weightGrams").isEqualTo(grams);
        assertThat(s.path("booksMissingWeight").asLong(-1)).as("booksMissingWeight").isEqualTo(missing);
    }

    @Test void countsLinesInRangeAcrossStatuses() throws Exception {
        for (String status : new String[] {"DRAFT", "KEEPING", "READY_TO_SHIP", "COMPLETED"})
            line(order(status), "2026-12-09", 50000, 2, 300L);
        line(order("CANCELLED"), "2026-12-09", 50000, 2, 300L);
        long returned = order("CANCELLED");
        long item = line(returned, "2026-12-09", 50000, 2, 300L);
        jdbc.update("insert into order_returns(order_id,item_id,quantity_received,quantity_restocked,reason,created_by,created_at,request_id) values(?,?,0,0,'Synthetic',?,current_timestamp,?)",
                returned, item, owner.getId(), UUID.randomUUID());
        long trashed = order("DRAFT");
        line(trashed, "2026-12-09", 50000, 2, 300L);
        jdbc.update("update orders set deleted_at=current_timestamp where id=?", trashed);
        expect(get("?soldFrom=2026-12-09&soldTo=2026-12-09"), 8, 4, 400000, 2400, 0);
    }

    @Test void keepOrderCountsOnlyTodaysLines() throws Exception {
        long keep = order("KEEPING");
        line(keep, "2026-12-08", 10000, 3, 100L);
        line(keep, "2026-12-09", 20000, 1, 200L);
        expect(get("?soldFrom=2026-12-09&soldTo=2026-12-09"), 1, 1, 20000, 200, 0);
    }

    @Test void missingWeightIsCountedSeparately() throws Exception {
        long draft = order("DRAFT");
        line(draft, "2026-12-09", 10000, 2, null);
        line(draft, "2026-12-09", 10000, 1, 400L);
        expect(get(""), 3, 1, 30000, 400, 2);
    }

    @Test void defaultsToVietnamToday() throws Exception {
        line(order("DRAFT"), "2026-12-09", 10000, 1, 100L);
        line(order("DRAFT"), "2026-12-10", 10000, 5, 100L);
        MovableClock.now = Instant.parse("2026-12-09T16:30:00Z");
        login(MovableClock.now);
        var late = get("");
        assertThat(late.path("soldFrom").asString()).isEqualTo("2026-12-09");
        assertThat(late.path("soldTo").asString()).isEqualTo("2026-12-09");
        assertThat(late.path("books").asLong()).isEqualTo(1);
        MovableClock.now = Instant.parse("2026-12-09T17:30:00Z");
        login(MovableClock.now);
        var next = get("");
        assertThat(next.path("soldFrom").asString()).isEqualTo("2026-12-10");
        assertThat(next.path("books").asLong()).isEqualTo(5);
    }

    @Test void emptyRangeReturnsZeros() throws Exception {
        expect(get("?soldFrom=2026-12-01&soldTo=2026-12-02"), 0, 0, 0, 0, 0);
    }

    @Test void oneSidedRange() throws Exception {
        line(order("DRAFT"), "2026-11-20", 10000, 1, 100L);
        line(order("DRAFT"), "2026-12-09", 10000, 2, 100L);
        var upTo = get("?soldTo=2026-12-01");
        assertThat(upTo.path("soldFrom").isNull()).isTrue();
        assertThat(upTo.path("soldTo").asString()).isEqualTo("2026-12-01");
        assertThat(upTo.path("books").asLong()).isEqualTo(1);
        assertThat(get("?soldFrom=2026-12-01").path("books").asLong()).isEqualTo(2);
    }

    @Test void rejectsBadDates() throws Exception {
        for (String bad : new String[] {"?soldFrom=09-12-2026", "?soldFrom=2026-12-10&soldTo=2026-12-09", "?soldTo=2026-13-01"}) {
            var response = api.send("GET", BASE + bad, null, false);
            assertThat(response.statusCode()).as(bad).isEqualTo(400);
        }
        assertThat(tree(api.send("GET", BASE + "?soldFrom=2026-12-10&soldTo=2026-12-09", null, false)).toString()).contains("soldFrom");
    }

    private long lot(long order, String day, long price, long quantity, Long weight, String lot) {
        long item = line(order, day, price, quantity, weight);
        jdbc.update("update order_items set lot_label=? where id=?", lot, item);
        return item;
    }

    private static String q(String text) {
        return java.net.URLEncoder.encode(text, java.nio.charset.StandardCharsets.UTF_8);
    }

    @Test void splitsEveryFigureByLotAndAddsUp() throws Exception {
        long a = order("DRAFT"), b = order("KEEPING");
        String day = "2026-12-09";
        lot(a, day, 10000, 1, 100L, "LÔ  a");
        lot(a, day, 20000, 1, 200L, java.text.Normalizer.normalize("Lô A", java.text.Normalizer.Form.NFD));
        lot(a, day, 50000, 3, 300L, "Lô B");
        lot(b, day, 30000, 2, null, "Lô A");
        lot(b, day, 1000, 4, 50L, null);
        lot(b, day, 1000, 2, null, null);
        var s = get("");
        expect(s, 13, 2, 246000, 1400, 4);
        var lots = s.path("lots");
        assertThat(lots).hasSize(3);
        assertThat(lots.get(0).path("label").asString()).isEqualTo("Lô A");
        assertThat(lots.get(1).path("label").asString()).isEqualTo("Lô B");
        assertThat(lots.get(2).path("label").isNull()).isTrue();
        long[][] want = {{4, 90000, 300, 2}, {3, 150000, 900, 0}, {6, 6000, 200, 2}};
        for (int i = 0; i < 3; i++) {
            var l = lots.get(i);
            assertThat(new long[] {l.path("books").asLong(), l.path("bookAmountVnd").asLong(), l.path("weightGrams").asLong(), l.path("booksMissingWeight").asLong()}).as("lot " + i).isEqualTo(want[i]);
        }
    }

    @Test void countsOneLotOnOneDayOrOnAllDates() throws Exception {
        long a = order("DRAFT");
        lot(a, "2026-12-09", 10000, 1, 100L, "Lô A");
        lot(a, "2026-01-05", 20000, 2, 200L, "lô a");
        lot(a, "2026-12-09", 90000, 9, 900L, "Lô B");
        lot(order("CANCELLED"), "2026-12-09", 10000, 7, 100L, "Lô A");
        var today = get("?lot=" + q("Lô A"));
        expect(today, 1, 1, 10000, 100, 0);
        assertThat(today.path("allDates").asBoolean(true)).isFalse();
        assertThat(today.path("lots")).isEmpty();
        var all = get("?all=true&lot=" + q("LÔ A"));
        expect(all, 3, 1, 50000, 500, 0);
        assertThat(all.path("allDates").asBoolean()).isTrue();
        assertThat(all.path("soldFrom").isNull()).isTrue();
        assertThat(all.path("soldTo").isNull()).isTrue();
    }

    @Test void countsLinesWithoutLot() throws Exception {
        long a = order("DRAFT");
        lot(a, "2026-12-09", 10000, 1, 100L, "Lô A");
        lot(a, "2026-12-09", 20000, 2, 200L, null);
        var s = get("?noLot=true");
        expect(s, 2, 1, 40000, 400, 0);
        assertThat(s.path("lots")).isEmpty();
    }

    @Test void refusesContradictingLotParameters() throws Exception {
        var bad = java.util.Map.of("?all=true&soldFrom=2026-12-09", "soldFrom", "?noLot=true&lot=A", "lot", "?lot=" + "x".repeat(61), "lot");
        for (var e : bad.entrySet()) {
            var response = api.send("GET", BASE + e.getKey(), null, false);
            assertThat(response.statusCode()).as(e.getKey()).isEqualTo(400);
            assertThat(tree(response).path("fieldErrors").has(e.getValue())).as(e.getKey()).isTrue();
        }
    }

    private void dates(long order, String created, String completed) {
        jdbc.update("update orders set created_at=cast(? as timestamptz), completed_at=cast(? as timestamptz) where id=?", created, completed, order);
    }

    @Test void countsOneTabAtATime() throws Exception {
        long n = 1;
        for (String status : new String[] {"DRAFT", "KEEPING", "READY_TO_SHIP", "COMPLETED", "CANCELLED"})
            line(order(status), "2026-11-01", 1000, n++, 10L);
        expect(get("?all=true"), 10, 4, 10000, 100, 0);
        String[] tabs = {"ACTION", "KEEPING", "PACKING", "COMPLETED", "CLOSED"};
        for (int i = 0; i < tabs.length; i++)
            expect(get("?all=true&group=" + tabs[i]), i + 1, 1, (i + 1) * 1000L, (i + 1) * 10L, 0);
        expect(get("?group=KEEPING"), 0, 0, 0, 0, 0);
        expect(get("?all=true&group=KEEPING&q=khong-co-don-nay"), 2, 1, 2000, 20, 0);
    }

    @Test void followsTheSubFilters() throws Exception {
        long late = order("KEEPING"), soon = order("KEEPING");
        line(late, "2026-11-01", 1000, 1, 10L);
        line(soon, "2026-11-01", 1000, 2, 10L);
        for (long id : new long[] {late, soon})
            jdbc.update("update orders set keep_started_at=cast('2026-11-20T00:00:00Z' as timestamptz), keep_until=cast(? as timestamptz) where id=?",
                    id == late ? "2026-12-05T17:00:00Z" : "2026-12-10T17:00:00Z", id);
        expect(get("?all=true&group=KEEPING&keepWarning=OVERDUE"), 1, 1, 1000, 10, 0);
        expect(get("?all=true&group=KEEPING&keepWarning=SOON"), 2, 1, 2000, 20, 0);
        line(order("READY_TO_SHIP"), "2026-11-01", 1000, 4, 10L);
        expect(get("?all=true&group=PACKING&packing=UNCHECKED"), 4, 1, 4000, 40, 0);
        expect(get("?all=true&group=PACKING&packing=CHECKED"), 0, 0, 0, 0, 0);
        line(order("CANCELLED"), "2026-11-01", 1000, 8, 10L);
        expect(get("?all=true&group=CLOSED&status=CANCELLED"), 8, 1, 8000, 80, 0);
        expect(get("?all=true&group=CLOSED&status=RETURNED"), 0, 0, 0, 0, 0);
    }

    @Test void orderDatesCountTheWholeOrder() throws Exception {
        long keep = order("KEEPING"), done = order("COMPLETED");
        dates(keep, "2026-12-01T03:00:00Z", null);
        line(keep, "2026-12-01", 100000, 1, 100L);
        line(keep, "2026-12-20", 200000, 1, 100L);
        dates(done, "2026-11-01T03:00:00Z", "2026-12-02T03:00:00Z");
        line(done, "2026-11-01", 50000, 1, 100L);
        expect(get("?all=true&createdFrom=2026-12-01&createdTo=2026-12-01"), 2, 1, 300000, 200, 0);
        expect(get("?soldFrom=2026-12-20&soldTo=2026-12-20&group=KEEPING"), 1, 1, 200000, 100, 0);
        expect(get("?all=true&completedFrom=2026-12-02&completedTo=2026-12-02"), 1, 1, 50000, 100, 0);
        expect(get("?all=true&createdFrom=2026-12-01&createdTo=2026-12-01&group=COMPLETED"), 0, 0, 0, 0, 0);
    }

    @Test void refusesBadListFilters() throws Exception {
        for (String bad : new String[] {"?group=X", "?keepWarning=X", "?packing=X", "?status=X", "?all=true&createdFrom=2026-12-02&createdTo=2026-12-01",
                "?createdFrom=2026-12-01&soldFrom=2026-12-01"})
            assertThat(api.send("GET", BASE + bad, null, false).statusCode()).as(bad).isEqualTo(400);
    }

    @Test void staffIsForbidden() throws Exception {
        var staff = new AdminHttpClient(port);
        staff.login("staff@catalogue.test");
        assertThat(staff.send("GET", BASE, null, false).statusCode()).isEqualTo(403);
        assertThat(staff.send("GET", BASE + "?all=true&lot=A", null, false).statusCode()).isEqualTo(403);
    }
}
