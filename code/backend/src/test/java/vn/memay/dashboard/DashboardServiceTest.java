package vn.memay.dashboard;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import vn.memay.common.AdminApiException;
import vn.memay.order.OrderQueryService;
import vn.memay.support.OrderTestSupport;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static vn.memay.dashboard.DashboardDtos.*;
import static vn.memay.order.OrderDtos.OrderFilter;

@Import(DashboardServiceTest.FixedClock.class)
class DashboardServiceTest extends OrderTestSupport {
    @TestConfiguration
    static class FixedClock {
        @Bean @Primary Clock dashboardClock() {
            return Clock.fixed(Instant.parse("2026-12-03T03:00:00Z"), ZoneOffset.UTC);
        }
    }

    static final LocalDate FROM = LocalDate.parse("2026-12-01"), TO = LocalDate.parse("2026-12-03");
    @Autowired DashboardService dashboard;
    @Autowired OrderQueryService orderQueries;

    Dashboard load() { return dashboard.load(FROM, TO, owner); }

    static Timestamp ts(String instant) { return Timestamp.from(Instant.parse(instant)); }

    long orderOf(long customer) {
        return jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,created_by,created_at) "
                + "values(?,'KH-TEST','Synthetic customer',?,?) returning id", Long.class, customer, owner.getId(), ts("2026-12-02T05:00:00Z"));
    }

    void complete(long id, String instant) {
        jdbc.update("update orders set status='COMPLETED', completed_at=? where id=?", ts(instant), id);
    }

    /** Một đơn Hoàn tất 2 × 100.000, giảm 10.000, ship 30.000 = 220.000. */
    long completedOrder(String instant) {
        long id = draft();
        manual(id, 100000, 2, 100);
        jdbc.update("update orders set discount_amount=10000, shipping_fee=30000 where id=?", id);
        complete(id, instant);
        return id;
    }

    long sale(long orderId, String title, String code, Long bookCopyId, long price, long qty) {
        return jdbc.queryForObject("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,"
                + "unit_price_vnd,quantity,created_by) values(?,?,?,(select id from listing where book_copy_id=?),?,?,?,?,?) returning id",
                Long.class, orderId, bookCopyId == null ? "MANUAL" : "CATALOG", bookCopyId, bookCopyId, code, title, price, qty, owner.getId());
    }

    @Test void revenueIsCompletedOrderTotalByCompletedDay() {
        completedOrder("2026-12-02T05:00:00Z");
        var d = load();
        assertThat(d.revenue().value()).isEqualTo(220000);
        assertThat(d.revenueSeries()).hasSize(3);
        assertThat(d.revenueSeries().get(1).date()).isEqualTo(LocalDate.parse("2026-12-02"));
        assertThat(d.revenueSeries().get(1).value()).isEqualTo(220000);
        assertThat(d.revenueSeries().get(0).value()).isZero();
        assertThat(d.weekly()).isFalse();
    }

    @Test void missingShippingFeeStillCounts() {
        long id = draft();
        manual(id, 100000, 2, 100);
        jdbc.update("update orders set discount_amount=10000 where id=?", id);
        complete(id, "2026-12-02T05:00:00Z");
        assertThat(load().revenue().value()).isEqualTo(190000);
    }

    @Test void returnedReopenedTrashedDisappear() {
        long returned = completedOrder("2026-12-02T05:00:00Z"), reopened = completedOrder("2026-12-02T05:00:00Z"), trashed = completedOrder("2026-12-02T05:00:00Z");
        assertThat(load().revenue().value()).isEqualTo(660000);
        long item = jdbc.queryForObject("select id from order_items where order_id=?", Long.class, returned);
        jdbc.update("update orders set status='CANCELLED' where id=?", returned);
        jdbc.update("insert into order_returns(order_id,item_id,quantity_received,quantity_restocked,reason,created_by,request_id) values(?,?,1,1,'Synthetic',?,?)",
                returned, item, owner.getId(), UUID.randomUUID());
        jdbc.update("update orders set status='KEEPING' where id=?", reopened);
        jdbc.update("update orders set deleted_at=current_timestamp where id=?", trashed);
        var d = load();
        assertThat(d.revenue().value()).isZero();
        assertThat(d.customers().value()).isZero();
        assertThat(d.topSelling()).isEmpty();
    }

    @Test void vietnamDayBoundary() {
        completedOrder("2026-12-01T16:30:00Z");
        var d = load();
        assertThat(d.revenueSeries().get(0).value()).isEqualTo(220000);
        assertThat(d.revenueSeries().get(1).value()).isZero();
    }

    @Test void todayAndPrevious() {
        completedOrder("2026-12-03T01:00:00Z");
        completedOrder("2026-11-02T05:00:00Z");
        var d = load();
        assertThat(d.revenue().today()).isEqualTo(220000);
        assertThat(d.revenue().value()).isEqualTo(220000);
        assertThat(d.revenue().previous()).isEqualTo(220000);
        assertThat(d.previousFrom()).isEqualTo(LocalDate.parse("2026-11-01"));
        assertThat(d.revenueSeries().get(2).value()).isEqualTo(220000);
        assertThat(d.revenueSeries().get(1).previous()).isEqualTo(220000);
        assertThat(d.revenueSeries().get(0).previous()).isZero();
    }

    @Test void customersAreDistinctBuyersTodayIsNewProfiles() {
        long buyer = customer();
        for (int i = 0; i < 2; i++) {
            long id = orderOf(buyer);
            manual(id, 50000, 1, 100);
            complete(id, "2026-12-02T05:00:00Z");
        }
        jdbc.update("update customer set created_at=? where id=?", ts("2026-11-20T00:00:00Z"), buyer);
        long fresh = customer(), trashed = customer();
        jdbc.update("update customer set created_at=? where id in (?,?)", ts("2026-12-03T02:00:00Z"), fresh, trashed);
        jdbc.update("update customer set deleted_at=current_timestamp where id=?", trashed);
        var d = load();
        assertThat(d.customers().value()).isEqualTo(1);
        assertThat(d.customers().today()).isEqualTo(1);
    }

    @Test void ordersExcludeCancelledIncludeDraft() {
        long keeping = draft(), cancelled = draft();
        draft();
        jdbc.update("update orders set status='KEEPING' where id=?", keeping);
        jdbc.update("update orders set status='CANCELLED' where id=?", cancelled);
        jdbc.update("update orders set created_at=?", ts("2026-12-02T05:00:00Z"));
        var d = load();
        assertThat(d.orders().value()).isEqualTo(2);
        assertThat(d.orders().previous()).isZero();
        assertThat(d.orders().today()).isZero();
    }

    @Test void weekdayUsesAddedAtLast8Weeks() {
        long order = draft(), old = draft(), cancelled = draft();
        long a = manual(order, 1000, 3, 1), b = manual(old, 1000, 5, 1), c = manual(cancelled, 1000, 7, 1);
        long edgeIn = manual(order, 1000, 2, 1), edgeOut = manual(order, 1000, 4, 1);
        jdbc.update("update order_items set added_at=? where id=?", ts("2026-10-08T17:30:00Z"), edgeIn);   // today-55, 00:30 VN, Friday: included
        jdbc.update("update order_items set added_at=? where id=?", ts("2026-10-08T16:30:00Z"), edgeOut);  // today-56, 23:30 VN: excluded
        jdbc.update("update order_items set added_at=? where id=?", ts("2026-11-27T05:00:00Z"), a);
        jdbc.update("update order_items set added_at=? where id=?", ts("2026-09-01T05:00:00Z"), b);
        jdbc.update("update order_items set added_at=? where id=?", ts("2026-11-27T05:00:00Z"), c);
        jdbc.update("update orders set status='CANCELLED' where id=?", cancelled);
        var week = load().weekdayBooks();
        assertThat(week).hasSize(7);
        assertThat(week.get(4)).isEqualTo(5);
        assertThat(week.stream().mapToLong(Long::longValue).sum()).isEqualTo(5);
    }

    @Test void vietnamTimeDecidesDayAndWeekday() {
        long early = draft(), late = draft(), book = draft();
        manual(early, 100000, 1, 1);
        manual(late, 100000, 1, 1);
        jdbc.update("update order_items set added_at=?", ts("2026-12-02T05:00:00Z"));  // Wednesday, keeps the other rows off Thursday
        complete(early, "2026-11-30T17:30:00Z");   // 00:30 VN on 12-01, still 11-30 in UTC
        complete(late, "2026-12-02T17:30:00Z");    // 00:30 VN on 12-03, still 12-02 in UTC
        long item = manual(book, 1000, 6, 1);
        jdbc.update("update order_items set added_at=? where id=?", ts("2026-11-26T18:00:00Z"), item);  // Friday 01:00 VN, Thursday in UTC
        var d = load();
        assertThat(d.revenue().value()).isEqualTo(200000);
        assertThat(d.revenue().previous()).isZero();
        assertThat(d.revenue().today()).isEqualTo(100000);
        assertThat(d.revenueSeries().stream().map(Point::value)).containsExactly(100000L, 0L, 100000L);
        assertThat(d.weekdayBooks().get(4)).isEqualTo(6);
        assertThat(d.weekdayBooks().get(3)).isZero();
    }

    @Test void topSellingGroupsWebsiteByCodeOutsideByTitle() {
        var book = ready();
        long bookId = Long.parseLong(book.id());
        long o1 = draft(), o2 = draft();
        sale(o1, "  Cá  voi ", null, null, 20000, 2);
        sale(o2, "cá voi", null, null, 30000, 1);
        sale(o2, "Snapshot name", book.bookCode(), bookId, 90000, 2);
        sale(o2, "Rare", null, null, 1000, 1);
        complete(o1, "2026-12-02T05:00:00Z");
        complete(o2, "2026-12-02T05:00:00Z");
        var top = load().topSelling();
        assertThat(top).hasSize(3);
        assertThat(top.get(0).outside()).isTrue();
        assertThat(top.get(0).quantity()).isEqualTo(3);
        assertThat(top.get(0).revenue()).isEqualTo(70000);
        assertThat(top.get(0).coverUrl()).isNull();
        assertThat(top.get(0).bookCode()).isNull();
        assertThat(top.get(1).outside()).isFalse();
        assertThat(top.get(1).bookCode()).isEqualTo(book.bookCode());
        assertThat(top.get(1).bookCopyId()).isEqualTo(book.id());
        assertThat(top.get(1).title()).isEqualTo("Real book");
        assertThat(top.get(1).coverUrl()).isEqualTo("/api/v1/admin/books/" + book.id() + "/media/FRONT/content");
        assertThat(top.get(1).quantity()).isEqualTo(2);
        assertThat(top.get(2).quantity()).isEqualTo(1);
    }

    @Test void outsideTitlesFoldVietnameseCaseWithoutDatabaseLocale() {
        long o = draft();
        sale(o, "Ếch con", null, null, 10000, 1);
        sale(o, "ếch  con", null, null, 10000, 2);
        sale(o, "ÔNG già", null, null, 5000, 1);
        sale(o, "ông GIÀ", null, null, 5000, 1);
        complete(o, "2026-12-02T05:00:00Z");
        var top = load().topSelling();
        assertThat(top).hasSize(2);
        assertThat(top.get(0).quantity()).isEqualTo(3);
        assertThat(top.get(1).quantity()).isEqualTo(2);
    }

    @Test void topSellingKeepsFiveAndBreaksTiesByRevenue() {
        long o = draft();
        for (int i = 1; i <= 7; i++) sale(o, "Sach " + i, null, null, 1000L * i, 1);
        complete(o, "2026-12-02T05:00:00Z");
        var top = load().topSelling();
        assertThat(top).hasSize(5);
        assertThat(top.get(0).revenue()).isEqualTo(7000);
        assertThat(top.get(4).revenue()).isEqualTo(3000);
    }

    @Test void topViewedOnlyPublished() {
        var shown = ready();
        var hidden = ready();
        jdbc.update("update listing set publication_status='PUBLISHED' where book_copy_id in (?,?)", Long.parseLong(shown.id()), Long.parseLong(hidden.id()));
        jdbc.update("insert into book_view_daily(day,book_copy_id,views) values ('2026-12-02',?,4),('2026-12-03',?,2),('2026-12-02',?,9),('2026-11-30',?,50)",
                Long.parseLong(shown.id()), Long.parseLong(shown.id()), Long.parseLong(hidden.id()), Long.parseLong(shown.id()));
        jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?", Long.parseLong(hidden.id()));
        var top = load().topViewed();
        assertThat(top).hasSize(1);
        assertThat(top.get(0).bookCode()).isEqualTo(shown.bookCode());
        assertThat(top.get(0).views()).isEqualTo(6);
        assertThat(top.get(0).coverUrl()).isEqualTo("/api/v1/admin/books/" + shown.id() + "/media/FRONT/content");
    }

    @Test void visitsSumAndSeries() {
        assertThat(load().countingSince()).isNull();
        jdbc.update("insert into site_visit_daily(day,visits) values ('2026-12-01',10),('2026-12-03',5),('2026-11-02',7),('2026-10-20',1)");
        var d = load();
        assertThat(d.visits().value()).isEqualTo(15);
        assertThat(d.visits().today()).isEqualTo(5);
        assertThat(d.visits().previous()).isEqualTo(7);
        assertThat(d.trafficSeries().stream().map(TrafficPoint::visits)).containsExactly(10L, 0L, 5L);
        assertThat(d.countingSince()).isEqualTo(LocalDate.parse("2026-10-20"));
    }

    long bookRow(String publication, String availability, String createdAt, boolean trashed) {
        var b = ready();
        long id = Long.parseLong(b.id());
        jdbc.update("update listing set publication_status=? where book_copy_id=?", publication, id);
        jdbc.update("update book_copy set availability=?, created_at=?, deleted_at=? where id=?", availability,
                ts(createdAt), trashed ? ts("2026-12-02T05:00:00Z") : null, id);
        return id;
    }

    @Test void booksSellingCountsPublishedAvailableOnly() {
        String t = "2026-10-01T05:00:00Z";
        bookRow("PUBLISHED", "AVAILABLE", t, false);
        bookRow("PUBLISHED", "SOLD", t, false);
        bookRow("ARCHIVED", "AVAILABLE", t, false);
        bookRow("PUBLISHED", "AVAILABLE", t, true);
        bookRow("PUBLISHED", "AVAILABLE", t, false);
        assertThat(load().books().selling()).isEqualTo(2);
    }

    @Test void booksAddedCountsCreatedInPeriodAndPrevious() {
        bookRow("ARCHIVED", "AVAILABLE", "2026-11-30T17:30:00Z", false);
        // Kỳ trước của 01–03/12 là 01–03/11 (lùi một tháng); 30/11 giờ VN thuộc cả hai kỳ đều không.
        bookRow("PUBLISHED", "SOLD", "2026-10-31T17:30:00Z", false);
        bookRow("ARCHIVED", "AVAILABLE", "2026-11-30T16:30:00Z", false);
        bookRow("ARCHIVED", "AVAILABLE", "2026-12-02T05:00:00Z", true);
        var books = load().books();
        assertThat(books.added()).isEqualTo(1);
        assertThat(books.addedPrevious()).isEqualTo(1);
    }

    @Test void trafficSeriesSumsVisitsAndBookViewsPerDay() {
        long a = Long.parseLong(ready().id()), b = Long.parseLong(ready().id());
        jdbc.update("insert into site_visit_daily(day,visits) values ('2026-12-01',5),('2026-12-02',3)");
        jdbc.update("insert into book_view_daily(day,book_copy_id,views) values ('2026-12-01',?,4),('2026-12-01',?,6),('2026-12-03',?,2)", a, b, a);
        var d = load();
        assertThat(d.trafficSeries()).containsExactly(
                new TrafficPoint(LocalDate.parse("2026-12-01"), 5, 10),
                new TrafficPoint(LocalDate.parse("2026-12-02"), 3, 0),
                new TrafficPoint(LocalDate.parse("2026-12-03"), 0, 2));
    }

    @Test void trafficSeriesBucketsWeeklyForLongPeriods() {
        long a = Long.parseLong(ready().id());
        jdbc.update("insert into site_visit_daily(day,visits) values ('2026-10-05',1),('2026-10-06',2),('2026-11-12',4)");
        jdbc.update("insert into book_view_daily(day,book_copy_id,views) values ('2026-10-07',?,3),('2026-11-12',?,5)", a, a);
        var d = dashboard.load(LocalDate.parse("2026-08-05"), LocalDate.parse("2026-12-03"), owner);
        assertThat(d.weekly()).isTrue();
        assertThat(d.trafficSeries().getFirst().date().getDayOfWeek()).isEqualTo(java.time.DayOfWeek.MONDAY);
        assertThat(d.trafficSeries().stream().mapToLong(TrafficPoint::visits).sum()).isEqualTo(7);
        assertThat(d.trafficSeries().stream().mapToLong(TrafficPoint::bookViews).sum()).isEqualTo(8);
    }

    @Test void longRangeGroupsByWeekStartingMonday() {
        jdbc.update("insert into site_visit_daily(day,visits) values ('2026-10-05',1),('2026-10-06',2),('2026-10-12',4)");
        var d = dashboard.load(LocalDate.parse("2026-08-01"), LocalDate.parse("2026-12-03"), owner);
        assertThat(d.weekly()).isTrue();
        assertThat(d.trafficSeries().getFirst().date()).isEqualTo(LocalDate.parse("2026-07-27"));
        assertThat(d.trafficSeries().stream().filter(p -> p.date().equals(LocalDate.parse("2026-10-05"))).findFirst().orElseThrow().visits()).isEqualTo(3);
        assertThat(d.trafficSeries().stream().mapToLong(TrafficPoint::visits).sum()).isEqualTo(d.visits().value());
    }

    @Test void todoCountsKeepWarningsAndReadyToShip() {
        long overdue = draft(), due = draft(), soon = draft(), calm = draft(), ready = draft();
        jdbc.update("update orders set status='KEEPING', keep_until='2026-12-01T17:00:00Z' where id=?", overdue);
        jdbc.update("update orders set status='KEEPING', keep_until='2026-12-03T17:00:00Z' where id=?", due);
        jdbc.update("update orders set status='KEEPING', keep_until='2026-12-05T17:00:00Z' where id=?", soon);
        jdbc.update("update orders set status='KEEPING', keep_until='2026-12-20T17:00:00Z' where id=?", calm);
        jdbc.update("update orders set status='READY_TO_SHIP' where id=?", ready);
        var todo = load().todo();
        assertThat(todo.keepOverdue()).isEqualTo(1);
        assertThat(todo.keepAttention()).isEqualTo(3);
        assertThat(todo.readyToShip()).isEqualTo(1);
    }

    @Test void matchesOrderListTotal() {
        completedOrder("2026-12-02T05:00:00Z");
        long noShip = draft();
        manual(noShip, 40000, 3, 1);
        complete(noShip, "2026-12-03T01:00:00Z");
        long outside = completedOrder("2026-11-30T05:00:00Z");
        var page = orderQueries.list(new OrderFilter("", "COMPLETED", null, null, null, "2026-12-01", "2026-12-03", "ALL", 0, 100, "ALL"), owner);
        long listed = page.items().stream().mapToLong(s -> s.totals().orderTotal() == null ? s.totals().goodsTotal() : s.totals().orderTotal()).sum();
        assertThat(page.items()).hasSize(2);
        assertThat(load().revenue().value()).isEqualTo(listed).isEqualTo(340000);
    }

    @Test void staffAndBadRangeAreRejected() {
        assertThatThrownBy(() -> dashboard.load(FROM, TO, staff)).isInstanceOf(AdminApiException.class);
        assertThatThrownBy(() -> dashboard.load(FROM, LocalDate.parse("2026-12-04"), owner)).isInstanceOf(AdminApiException.class);
    }

    @Test void longestRangeIsFast() {
        long customer = customer();
        jdbc.update("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,status,completed_at,created_at,shipping_fee,created_by) "
                + "select ?,'KH-TEST','S','COMPLETED',timestamptz '2025-12-04 05:00:00+00' + (g % 365) * interval '1 day', timestamptz '2025-12-04 05:00:00+00' + (g % 365) * interval '1 day', 30000, ? "
                + "from generate_series(1,3000) g", customer, owner.getId());
        jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,created_by) "
                + "select o.id,'MANUAL','Sach ' || (o.id % 200),50000,1 + o.id % 3,? from orders o, generate_series(1,2) k", owner.getId());
        // Bulk rows right after insert have no planner stats on a fresh CI database; production tables do.
        jdbc.execute("analyze orders, order_items");
        var start = LocalDate.parse("2025-12-03");
        dashboard.load(start, TO, owner);
        long t0 = System.nanoTime();
        var d = dashboard.load(start, TO, owner);
        long ms = (System.nanoTime() - t0) / 1_000_000;
        assertThat(d.weekly()).isTrue();
        assertThat(d.revenue().value()).isPositive();
        assertThat(d.revenueSeries().stream().mapToLong(Point::value).sum()).isEqualTo(d.revenue().value());
        assertThat(d.topSelling()).hasSize(5);
        assertThat(ms).isLessThan(2000);
    }
}
