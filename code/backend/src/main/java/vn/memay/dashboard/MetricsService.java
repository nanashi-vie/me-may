package vn.memay.dashboard;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import vn.memay.order.OrderValidation;
import java.time.Clock;
import java.time.LocalDate;

@Service
public class MetricsService {
    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final MetricsRateLimiter limiter;

    public MetricsService(JdbcTemplate jdbc, Clock clock, MetricsRateLimiter limiter) {
        this.jdbc = jdbc;
        this.clock = clock;
        this.limiter = limiter;
    }

    public void recordVisit(String clientKey) {
        if (!limiter.allow(clientKey)) return;
        jdbc.update("""
                INSERT INTO site_visit_daily(day, visits) VALUES (?, 1)
                ON CONFLICT (day) DO UPDATE SET visits = site_visit_daily.visits + 1""", today());
    }

    public void recordBookView(String bookCode, String clientKey) {
        if (!limiter.allow(clientKey)) return;
        jdbc.update("""
                INSERT INTO book_view_daily(day, book_copy_id, views)
                SELECT ?, b.id, 1 FROM book_copy b JOIN listing l ON l.book_copy_id = b.id
                WHERE b.book_code = ? AND b.deleted_at IS NULL AND l.publication_status = 'PUBLISHED'
                ON CONFLICT (day, book_copy_id) DO UPDATE SET views = book_view_daily.views + 1""",
                today(), bookCode);
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(OrderValidation.ZONE));
    }
}
