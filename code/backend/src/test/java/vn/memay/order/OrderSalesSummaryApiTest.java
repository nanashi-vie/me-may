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

    @Test void staffIsForbidden() throws Exception {
        var staff = new AdminHttpClient(port);
        staff.login("staff@catalogue.test");
        assertThat(staff.send("GET", BASE, null, false).statusCode()).isEqualTo(403);
    }
}
