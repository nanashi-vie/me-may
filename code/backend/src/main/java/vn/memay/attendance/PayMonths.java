package vn.memay.attendance;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

/** A pay month runs from the 11th of one calendar month to the 10th of the next, and is named after the latter. */
final class PayMonths {
    /** Also {@code PAY_MONTH_END_DAY} on the admin page. */
    static final int END_DAY = 10;

    private PayMonths() {}

    static YearMonth of(LocalDate day) {
        var month = YearMonth.from(day);
        return day.getDayOfMonth() > END_DAY ? month.plusMonths(1) : month;
    }

    static LocalDate from(YearMonth month) {
        return month.minusMonths(1).atDay(END_DAY + 1);
    }

    static LocalDate to(YearMonth month) {
        return month.atDay(END_DAY);
    }

    /** The pay months lying whole in the range, oldest first. */
    static List<YearMonth> whole(LocalDate from, LocalDate to) {
        List<YearMonth> months = new ArrayList<>();
        for (var month = of(from); !to(month).isAfter(to); month = month.plusMonths(1)) {
            if (!from(month).isBefore(from)) months.add(month);
        }
        return months;
    }
}
