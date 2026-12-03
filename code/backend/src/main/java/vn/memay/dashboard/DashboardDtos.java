package vn.memay.dashboard;

import java.time.LocalDate;
import java.util.List;

public final class DashboardDtos {
    private DashboardDtos() {}

    /** Giá trị trong kỳ, kỳ trước và hôm nay; phần trăm do frontend tính. */
    public record Metric(long value, long previous, long today) {}

    /** date là ngày đầu ô: chính ngày đó, hoặc thứ Hai của tuần khi gộp tuần. */
    public record Point(LocalDate date, long value, long previous) {}

    public record TopSeller(String bookCode, String bookCopyId, String title, boolean outside, String coverUrl,
            long quantity, long revenue) {}

    public record TopViewed(String bookCode, String bookCopyId, String title, String coverUrl, long views) {}

    public record Todo(long keepAttention, long keepOverdue, long readyToShip) {}

    public record Dashboard(LocalDate from, LocalDate to, LocalDate previousFrom, LocalDate previousTo, boolean weekly,
            Metric revenue, Metric customers, Metric orders, Metric visits,
            List<Point> revenueSeries, List<Point> visitSeries, List<Long> weekdayBooks,
            List<TopSeller> topSelling, List<TopViewed> topViewed, Todo todo, LocalDate countingSince) {}
}
