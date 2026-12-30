package vn.memay.attendance;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PayMonthsTest {
    @Test
    void namesAPayMonthAfterTheMonthItEndsIn() {
        assertThat(PayMonths.of(LocalDate.of(2026, 12, 10))).isEqualTo(YearMonth.of(2026, 12));
        assertThat(PayMonths.of(LocalDate.of(2026, 12, 11))).isEqualTo(YearMonth.of(2027, 1));
        assertThat(PayMonths.of(LocalDate.of(2026, 12, 31))).isEqualTo(YearMonth.of(2027, 1));
        assertThat(PayMonths.of(LocalDate.of(2027, 1, 10))).isEqualTo(YearMonth.of(2027, 1));
        assertThat(PayMonths.from(YearMonth.of(2027, 1))).isEqualTo(LocalDate.of(2026, 12, 11));
        assertThat(PayMonths.to(YearMonth.of(2027, 1))).isEqualTo(LocalDate.of(2027, 1, 10));
    }

    @Test
    void usesTheSameCutOffAsTheAdminPage() throws Exception {
        assertThat(Files.readString(Path.of("../frontend/src/app/features/admin/attendance/pay-month.ts")))
                .contains("PAY_MONTH_END_DAY = " + PayMonths.END_DAY + ";");
    }
}
