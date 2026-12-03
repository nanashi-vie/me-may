package vn.memay.dashboard;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import vn.memay.common.AdminApiException;

/** Kỳ báo cáo và kỳ so sánh liền trước; tính theo ngày lịch, cả hai đầu đều gồm. */
public record DashboardPeriod(
        LocalDate from, LocalDate to, LocalDate previousFrom, LocalDate previousTo, boolean weekly) {

    private static final int MAX_DAYS = 366;
    private static final int MAX_DAILY_DAYS = 92;

    public static DashboardPeriod resolve(LocalDate from, LocalDate to, LocalDate today) {
        if (from == null || to == null) {
            throw AdminApiException.field("range", "Thiếu khoảng ngày.");
        }
        if (to.isBefore(from)) {
            throw AdminApiException.field("range", "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.");
        }
        if (to.isAfter(today)) {
            throw AdminApiException.field("range", "Không chọn ngày trong tương lai.");
        }
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        if (days > MAX_DAYS) {
            throw AdminApiException.field("range", "Khoảng ngày tối đa 366 ngày.");
        }
        LocalDate previousFrom;
        LocalDate previousTo;
        if (from.getDayOfMonth() == 1 && YearMonth.from(from).equals(YearMonth.from(to))) {
            previousFrom = from.minusMonths(1);
            LocalDate lastOfPrevious = YearMonth.from(previousFrom).atEndOfMonth();
            boolean fullMonth = to.equals(YearMonth.from(to).atEndOfMonth());
            previousTo = fullMonth || to.minusMonths(1).isAfter(lastOfPrevious)
                    ? lastOfPrevious : to.minusMonths(1);
        } else {
            previousFrom = from.minusDays(days);
            previousTo = from.minusDays(1);
        }
        return new DashboardPeriod(from, to, previousFrom, previousTo, days > MAX_DAILY_DAYS);
    }
}
