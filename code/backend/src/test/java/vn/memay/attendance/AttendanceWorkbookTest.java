package vn.memay.attendance;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.stream.StreamSupport;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AttendanceWorkbookTest {
    private static final OffsetDateTime START = OffsetDateTime.parse("2026-11-14T08:30:40+07:00");
    private static final LocalDate SATURDAY = START.toLocalDate();

    @Test
    void givesEachEmployeeASheetWithEveryDayAndTheirOwnShiftsOnly() throws Exception {
        try (var workbook = write(SATURDAY, SATURDAY.plusDays(2),
                List.of(employee(1, "An", 1, 1595), employee(2, "Bình", 1, 60), employee(3, "Châu", 0, 0)),
                List.of(finished(1, START, 95, "Quên bấm"), finished(2, START.plusDays(1), 60, null),
                        finished(1, START.plusHours(3), 1500, null), open(1, START.plusDays(2))))) {
            assertThat(workbook).extracting(Sheet::getSheetName).containsExactly("An", "Bình", "Châu");
            assertThat(rows(workbook.getSheet("An"))).containsExactly(
                    List.of("Thứ", "Ngày", "Giờ bắt đầu", "Giờ kết thúc", "Tổng giờ", "Lý do sửa"),
                    List.of("Thứ Bảy", "14/11/2026", "08:30", "10:05", "01:35", "Quên bấm"),
                    List.of("Thứ Bảy", "14/11/2026", "11:30", "12:30", "25:00", ""),
                    List.of("Chủ nhật", "15/11/2026", "", "", "", ""),
                    List.of("Thứ Hai", "16/11/2026", "08:30", "", "", ""),
                    List.of("Tổng", "1 ngày làm", "", "", "26:35", ""));
            assertThat(rows(workbook.getSheet("Bình"))).containsExactly(
                    List.of("Thứ", "Ngày", "Giờ bắt đầu", "Giờ kết thúc", "Tổng giờ", "Lý do sửa"),
                    List.of("Thứ Bảy", "14/11/2026", "", "", "", ""),
                    List.of("Chủ nhật", "15/11/2026", "08:30", "09:30", "01:00", ""),
                    List.of("Thứ Hai", "16/11/2026", "", "", "", ""),
                    List.of("Tổng", "1 ngày làm", "", "", "01:00", ""));
            assertThat(rows(workbook.getSheet("Châu")).getLast())
                    .containsExactly("Tổng", "0 ngày làm", "", "", "00:00", "");
            assertThat(workbook.getSheet("An").getRow(1).getCell(2).getNumericCellValue()).isEqualTo(510.0 / 1440);
        }
    }

    @Test
    void greysOnlyDaysWithoutShiftsAndBoldsTheTotal() throws Exception {
        try (var workbook = write(SATURDAY, SATURDAY.plusDays(1), List.of(employee(1, "An", 1, 95)),
                List.of(finished(1, START, 95, null)))) {
            var sheet = workbook.getSheet("An");
            for (var cell : sheet.getRow(1)) {
                assertThat(cell.getCellStyle().getFillPattern()).isEqualTo(FillPatternType.NO_FILL);
            }
            assertThat(sheet.getRow(2).getPhysicalNumberOfCells()).isEqualTo(6);
            for (var cell : sheet.getRow(2)) {
                assertThat(cell.getCellStyle().getFillPattern()).isEqualTo(FillPatternType.SOLID_FOREGROUND);
                assertThat(cell.getCellStyle().getFillForegroundColor()).isEqualTo(IndexedColors.GREY_25_PERCENT.getIndex());
            }
            for (var cell : sheet.getRow(3)) {
                assertThat(workbook.getFontAt(cell.getCellStyle().getFontIndex()).getBold()).isTrue();
            }
        }
    }

    @Test
    void makesSheetNamesValidAndUnique() throws Exception {
        String longName = "Nguyễn Hoàng Phương Thảo Nguyên Anh";
        try (var workbook = write(SATURDAY, SATURDAY, List.of(employee(1, "An", 0, 0), employee(2, "Lê/Mai?", 0, 0),
                employee(3, "an", 0, 0), employee(4, longName, 0, 0), employee(5, longName + " Thư", 0, 0)), List.of())) {
            assertThat(workbook).extracting(Sheet::getSheetName).containsExactly(
                    "An (EMP-001)", "Lê Mai", "an (EMP-003)",
                    longName.substring(0, 21) + " (EMP-004)", longName.substring(0, 21) + " (EMP-005)");
        }
    }

    @Test
    void usesTheCodeWhenNothingOfTheNameIsAllowedAndNeverRepeatsASheetName() throws Exception {
        try (var workbook = write(SATURDAY, SATURDAY, List.of(employee(1, "A", 0, 0), employee(2, "a", 0, 0),
                employee(3, "A (EMP-001)", 0, 0), employee(4, "?", 0, 0)), List.of())) {
            assertThat(workbook).extracting(Sheet::getSheetName).containsExactly(
                    "A (EMP-001)", "a (EMP-002)", "A (EMP-001) (EMP-003)", "EMP-004");
        }
    }

    @Test
    void keepsTheFileValidWithoutEmployees() throws Exception {
        try (var workbook = write(SATURDAY, SATURDAY, List.of(), List.of())) {
            assertThat(workbook).extracting(Sheet::getSheetName).containsExactly("Không có nhân viên");
        }
    }

    private static XSSFWorkbook write(LocalDate from, LocalDate to, List<AttendanceReportService.Summary> employees,
            List<AttendanceReportService.Shift> shifts) throws Exception {
        var report = new AttendanceReportService.Report(START, from, to, employees, shifts);
        return new XSSFWorkbook(new ByteArrayInputStream(AttendanceWorkbook.write(report)));
    }

    private static AttendanceReportService.Summary employee(long id, String name, int workedDays, long minutes) {
        return new AttendanceReportService.Summary(id, EmployeeService.code(id), name, 0, workedDays, minutes, 0);
    }

    private static AttendanceReportService.Shift finished(long employeeId, OffsetDateTime start, long minutes, String reason) {
        return new AttendanceReportService.Shift(employeeId, start.toLocalDate(), start, start.plusMinutes(minutes),
                minutes, AttendanceSession.Status.COMPLETED, true, reason);
    }

    private static AttendanceReportService.Shift open(long employeeId, OffsetDateTime start) {
        return new AttendanceReportService.Shift(employeeId, start.toLocalDate(), start, null,
                null, AttendanceSession.Status.NEEDS_REVIEW, false, null);
    }

    private static List<List<String>> rows(Sheet sheet) {
        var display = new DataFormatter(Locale.ROOT);
        return StreamSupport.stream(sheet.spliterator(), false).map((Row row) ->
                StreamSupport.stream(row.spliterator(), false).map(cell -> display.formatCellValue(cell)).toList()).toList();
    }
}
