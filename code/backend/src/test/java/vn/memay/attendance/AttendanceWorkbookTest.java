package vn.memay.attendance;

import java.io.ByteArrayInputStream;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AttendanceWorkbookTest {
    @Test
    void formatsDatesTimesAndNumericElapsedHoursInDetailSheet() throws Exception {
        var start = OffsetDateTime.parse("2026-11-09T08:30:40+07:00");
        var day = start.toLocalDate();
        var completed = new AttendanceReportService.Shift(1, "An", day, start, start.plusMinutes(95),
                95L, AttendanceSession.Status.COMPLETED, false, null);
        var longShift = new AttendanceReportService.Shift(2, "Bình", day, start, start.plusHours(25),
                1500L, AttendanceSession.Status.COMPLETED, false, null);
        var open = new AttendanceReportService.Shift(3, "Châu", day, start, null,
                null, AttendanceSession.Status.WORKING, false, null);
        var report = new AttendanceReportService.Report(start, day, day, List.of(), List.of(completed, longShift, open));
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(AttendanceWorkbook.write(report)))) {
            var detail = workbook.getSheet("Chi tiết");
            var display = new DataFormatter(Locale.ROOT);
            var row = detail.getRow(1);
            assertThat(display.formatCellValue(row.getCell(0))).isEqualTo("09/11/2026");
            assertThat(display.formatCellValue(row.getCell(2))).isEqualTo("08:30");
            assertThat(row.getCell(2).getNumericCellValue()).isEqualTo(510.0 / 1440);
            assertThat(display.formatCellValue(row.getCell(3))).isEqualTo("10:05");
            assertThat(display.formatCellValue(row.getCell(4))).isEqualTo("01:35");
            assertThat(row.getCell(4).getNumericCellValue()).isEqualTo(95.0 / 1440);
            assertThat(display.formatCellValue(detail.getRow(2).getCell(4))).isEqualTo("25:00");
            assertThat(display.formatCellValue(detail.getRow(3).getCell(3))).isEmpty();
            assertThat(display.formatCellValue(detail.getRow(3).getCell(4))).isEmpty();
        }
    }

    @Test
    void listsEveryDayOfTheRangeAndGreysDaysWithoutShifts() throws Exception {
        var start = OffsetDateTime.parse("2026-11-12T08:30:00+07:00");
        var day = start.toLocalDate();
        var morning = new AttendanceReportService.Shift(1, "An", day, start, start.plusHours(2),
                120L, AttendanceSession.Status.COMPLETED, true, "Quên bấm");
        var open = new AttendanceReportService.Shift(2, "Bình", day, start.plusHours(1), null,
                null, AttendanceSession.Status.NEEDS_REVIEW, false, null);
        var report = new AttendanceReportService.Report(start, day.minusDays(1), day.plusDays(2), List.of(),
                List.of(morning, open));
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(AttendanceWorkbook.write(report)))) {
            var detail = workbook.getSheet("Chi tiết");
            var display = new DataFormatter(Locale.ROOT);
            assertThat((Iterable<Cell>) detail.getRow(0)).extracting(cell -> display.formatCellValue(cell)).containsExactly(
                    "Ngày", "Nhân viên", "Giờ bắt đầu", "Giờ kết thúc", "Tổng số phút", "Lý do sửa");
            assertThat(detail).extracting(row -> display.formatCellValue(row.getCell(0))).containsExactly(
                    "Ngày", "11/11/2026", "12/11/2026", "12/11/2026", "13/11/2026", "14/11/2026");
            assertThat(display.formatCellValue(detail.getRow(2).getCell(5))).isEqualTo("Quên bấm");
            for (int index : new int[] {1, 4, 5}) {
                assertThat((Iterable<Cell>) detail.getRow(index)).hasSize(6).allSatisfy(cell -> {
                    assertThat(cell.getCellStyle().getFillPattern()).isEqualTo(FillPatternType.SOLID_FOREGROUND);
                    assertThat(cell.getCellStyle().getFillForegroundColor()).isEqualTo(IndexedColors.GREY_25_PERCENT.getIndex());
                });
            }
            for (int index : new int[] {2, 3}) {
                assertThat((Iterable<Cell>) detail.getRow(index)).allSatisfy(cell ->
                        assertThat(cell.getCellStyle().getFillPattern()).isEqualTo(FillPatternType.NO_FILL));
            }
        }
    }
}
