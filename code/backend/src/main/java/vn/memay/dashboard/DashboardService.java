package vn.memay.dashboard;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.order.OrderMutations;
import vn.memay.order.OrderQueryService;
import vn.memay.order.OrderValidation;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Locale;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import static vn.memay.dashboard.DashboardDtos.*;
import static vn.memay.order.OrderDtos.OrderFilter;
import static vn.memay.order.OrderDtos.OrderStats;

@Service
@Transactional(readOnly = true)
public class DashboardService {
    private static final String ZONE_SQL = "'Asia/Ho_Chi_Minh'";
    private static final int WEEKDAY_DAYS = 56;
    private static final int TOP = 5;
    /** Doanh thu một đơn = tiền sách − giảm giá + phí ship (rỗng tính 0); khớp "Tổng đơn" của danh sách đơn. */
    private static final String REVENUE_ORDERS = """
            from orders o join customer c on c.id = o.customer_id
            left join lateral (select coalesce(sum(unit_price_vnd::numeric * quantity), 0) goods
                               from order_items where order_id = o.id) i on true
            where o.status = 'COMPLETED' and o.deleted_at is null
              and o.completed_at >= ? and o.completed_at < ?""";
    private static final String ORDER_REVENUE = "(i.goods - o.discount_amount + coalesce(o.shipping_fee, 0))";

    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final OrderMutations access;
    private final OrderQueryService orderQueries;

    public DashboardService(JdbcTemplate jdbc, Clock clock, OrderMutations access, OrderQueryService orderQueries) {
        this.jdbc = jdbc;
        this.clock = clock;
        this.access = access;
        this.orderQueries = orderQueries;
    }

    public Dashboard load(LocalDate from, LocalDate to, AdminUser actor) {
        access.requireOwner(actor, false);
        LocalDate today = LocalDate.now(clock.withZone(OrderValidation.ZONE));
        DashboardPeriod p = DashboardPeriod.resolve(from, to, today);
        var revenue = revenue(p.from(), p.to());
        var previous = revenue(p.previousFrom(), p.previousTo());
        var now = revenue(today, today);
        return new Dashboard(p.from(), p.to(), p.previousFrom(), p.previousTo(), p.weekly(),
                new Metric(revenue[0], previous[0], now[0]),
                new Metric(revenue[1], previous[1], newCustomers(today)),
                new Metric(orders(p.from(), p.to()), orders(p.previousFrom(), p.previousTo()), orders(today, today)),
                new Metric(visits(p.from(), p.to()), visits(p.previousFrom(), p.previousTo()), visits(today, today)),
                new Books(selling(), added(p.from(), p.to()), added(p.previousFrom(), p.previousTo())),
                series(revenueByDay(p.from(), p.to()), revenueByDay(p.previousFrom(), p.previousTo()), p),
                trafficSeries(p),
                weekdayBooks(today), topSelling(p), topViewed(p), todo(actor), countingSince());
    }

    private static Timestamp start(LocalDate day) {
        return Timestamp.from(day.atStartOfDay(OrderValidation.ZONE).toInstant());
    }

    private static Timestamp end(LocalDate day) {
        return start(day.plusDays(1));
    }

    /** {doanh thu, số khách đã mua khác nhau} của đơn Hoàn tất có completed_at trong [from, to]. */
    private long[] revenue(LocalDate from, LocalDate to) {
        return jdbc.queryForObject("select coalesce(sum" + ORDER_REVENUE + ", 0)::bigint, "
                + "count(distinct o.customer_id) filter (where c.deleted_at is null) " + REVENUE_ORDERS,
                (r, n) -> new long[] {r.getLong(1), r.getLong(2)}, start(from), end(to));
    }

    private Map<LocalDate, Long> revenueByDay(LocalDate from, LocalDate to) {
        return byDay("select (o.completed_at at time zone " + ZONE_SQL + ")::date d, sum" + ORDER_REVENUE + "::bigint "
                + REVENUE_ORDERS + " group by 1", start(from), end(to));
    }

    private Map<LocalDate, Long> visitsByDay(LocalDate from, LocalDate to) {
        return byDay("select day, visits from site_visit_daily where day between ? and ?", from, to);
    }

    private Map<LocalDate, Long> bookViewsByDay(LocalDate from, LocalDate to) {
        return byDay("select day, sum(views)::bigint from book_view_daily where day between ? and ? group by day", from, to);
    }

    private Map<LocalDate, Long> byDay(String sql, Object... args) {
        Map<LocalDate, Long> out = new LinkedHashMap<>();
        jdbc.query(sql, r -> {
            out.put(r.getObject(1, LocalDate.class), r.getLong(2));
        }, args);
        return out;
    }

    /** Ô thứ N của kỳ trước ghép với ô thứ N của kỳ này; kỳ trước ngắn hơn thì phần thiếu là 0. */
    private static List<Point> series(Map<LocalDate, Long> current, Map<LocalDate, Long> previous, DashboardPeriod p) {
        var now = buckets(current, p.from(), p.to(), p.weekly());
        var before = buckets(previous, p.previousFrom(), p.previousTo(), p.weekly());
        var prior = new ArrayList<>(before.values());
        List<Point> points = new ArrayList<>();
        int i = 0;
        for (var cell : now.entrySet()) {
            points.add(new Point(cell.getKey(), cell.getValue(), i < prior.size() ? prior.get(i) : 0L));
            i++;
        }
        return points;
    }

    private List<TrafficPoint> trafficSeries(DashboardPeriod p) {
        var visits = buckets(visitsByDay(p.from(), p.to()), p.from(), p.to(), p.weekly());
        var views = buckets(bookViewsByDay(p.from(), p.to()), p.from(), p.to(), p.weekly());
        return visits.entrySet().stream()
                .map(c -> new TrafficPoint(c.getKey(), c.getValue(), views.getOrDefault(c.getKey(), 0L))).toList();
    }

    private long selling() {
        return jdbc.queryForObject("select count(*) from book_copy b join listing l on l.book_copy_id = b.id "
                + "where l.publication_status = 'PUBLISHED' and b.availability = 'AVAILABLE' and b.deleted_at is null", Long.class);
    }

    private long added(LocalDate from, LocalDate to) {
        return jdbc.queryForObject("select count(*) from book_copy where deleted_at is null "
                + "and created_at >= ? and created_at < ?", Long.class, start(from), end(to));
    }

    private static Map<LocalDate, Long> buckets(Map<LocalDate, Long> perDay, LocalDate from, LocalDate to, boolean weekly) {
        Map<LocalDate, Long> out = new LinkedHashMap<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            LocalDate key = weekly ? d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)) : d;
            out.merge(key, perDay.getOrDefault(d, 0L), Long::sum);
        }
        return out;
    }

    private long orders(LocalDate from, LocalDate to) {
        return jdbc.queryForObject("select count(*) from orders where deleted_at is null and status <> 'CANCELLED' "
                + "and created_at >= ? and created_at < ?", Long.class, start(from), end(to));
    }

    private long newCustomers(LocalDate day) {
        return jdbc.queryForObject("select count(*) from customer where deleted_at is null "
                + "and created_at >= ? and created_at < ?", Long.class, start(day), end(day));
    }

    private long visits(LocalDate from, LocalDate to) {
        return jdbc.queryForObject("select coalesce(sum(visits), 0) from site_visit_daily where day between ? and ?",
                Long.class, from, to);
    }

    /** Số cuốn theo thứ trong tuần (T2 → CN) của 8 tuần gần nhất, theo ngày thêm sách vào đơn. */
    private List<Long> weekdayBooks(LocalDate today) {
        long[] days = new long[7];
        jdbc.query("select extract(isodow from oi.added_at at time zone " + ZONE_SQL + ")::int, sum(oi.quantity) "
                + "from order_items oi join orders o on o.id = oi.order_id "
                + "where o.deleted_at is null and o.status <> 'CANCELLED' and oi.added_at >= ? and oi.added_at < ? group by 1",
                r -> {
                    days[r.getInt(1) - 1] = r.getLong(2);
                }, start(today.minusDays(WEEKDAY_DAYS - 1L)), end(today));
        List<Long> out = new ArrayList<>();
        for (long d : days) out.add(d);
        return out;
    }

    /** Sách website gộp theo mã; Sách ngoài gộp theo tên bỏ khoảng trắng thừa, không phân biệt hoa/thường (gập chữ trong Java, không phụ thuộc locale DB). */
    private List<TopSeller> topSelling(DashboardPeriod p) {
        var rows = jdbc.query("""
                with g as (
                  select oi.book_code_snapshot code,
                         min(btrim(regexp_replace(oi.title_snapshot, '\\s+', ' ', 'g'))) title,
                         max(oi.book_copy_id) book_copy_id,
                         sum(oi.quantity)::bigint quantity, sum(oi.unit_price_vnd::numeric * oi.quantity)::bigint revenue
                  from orders o join order_items oi on oi.order_id = o.id
                  where o.status = 'COMPLETED' and o.deleted_at is null
                    and o.completed_at >= ? and o.completed_at < ?
                  group by oi.book_code_snapshot,
                           case when oi.book_code_snapshot is null then btrim(regexp_replace(oi.title_snapshot, '\\s+', ' ', 'g')) end)
                select g.code, b.id, coalesce(b.title, g.title) title, g.code is null outside, g.quantity, g.revenue,
                       exists(select 1 from book_media m where m.book_copy_id = b.id
                              and m.role = 'FRONT' and m.state = 'ACTIVE') has_cover
                from g left join book_copy b on b.id = g.book_copy_id and b.deleted_at is null""",
                (r, n) -> new TopSeller(r.getString("code"), idOf(r.getObject("id", Long.class)), r.getString("title"),
                        r.getBoolean("outside"), r.getBoolean("has_cover") ? cover(r.getLong("id")) : null,
                        r.getLong("quantity"), r.getLong("revenue")),
                start(p.from()), end(p.to()));
        Map<String, TopSeller> merged = new LinkedHashMap<>();
        for (TopSeller s : rows) {
            String key = s.outside() ? "M:" + s.title().toLowerCase(Locale.ROOT) : "C:" + s.bookCode();
            merged.merge(key, s, (x, y) -> new TopSeller(x.bookCode(), x.bookCopyId(),
                    x.title().compareTo(y.title()) <= 0 ? x.title() : y.title(), x.outside(), x.coverUrl(),
                    x.quantity() + y.quantity(), x.revenue() + y.revenue()));
        }
        return merged.values().stream()
                .sorted(Comparator.comparingLong(TopSeller::quantity).reversed()
                        .thenComparing(Comparator.comparingLong(TopSeller::revenue).reversed())
                        .thenComparing(TopSeller::title))
                .limit(TOP).toList();
    }

    private List<TopViewed> topViewed(DashboardPeriod p) {
        return jdbc.query("""
                select b.id, b.book_code, coalesce(b.title, b.book_code) title, sum(v.views)::bigint views,
                       exists(select 1 from book_media m where m.book_copy_id = b.id
                              and m.role = 'FRONT' and m.state = 'ACTIVE') has_cover
                from book_view_daily v join book_copy b on b.id = v.book_copy_id and b.deleted_at is null
                join listing l on l.book_copy_id = b.id and l.publication_status = 'PUBLISHED'
                where v.day between ? and ? group by b.id order by views desc, b.book_code limit ?""",
                (r, n) -> new TopViewed(r.getString("book_code"), idOf(r.getLong("id")), r.getString("title"),
                        r.getBoolean("has_cover") ? cover(r.getLong("id")) : null, r.getLong("views")),
                p.from(), p.to(), TOP);
    }

    private static String idOf(Long id) {
        return id == null ? null : id.toString();
    }

    private static String cover(long bookCopyId) {
        return "/api/v1/admin/books/" + bookCopyId + "/media/FRONT/content";
    }

    private Todo todo(AdminUser actor) {
        OrderStats s = orderQueries.stats(new OrderFilter("", "ALL", null, null, null, null, null, "ALL", 0, 1, "ALL"), actor);
        return new Todo(s.soon() + s.due() + s.overdue(), s.overdue(), s.readyToShip());
    }

    private LocalDate countingSince() {
        return jdbc.queryForObject("select min(day) from site_visit_daily", LocalDate.class);
    }
}
