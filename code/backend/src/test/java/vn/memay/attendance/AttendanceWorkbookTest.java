package vn.memay.attendance;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.StreamSupport;
import org.apache.poi.ss.usermodel.CellType;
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
    private static final List<String> HEADINGS = List.of("Thứ", "Ngày", "Giờ bắt đầu", "Giờ kết thúc", "Tổng giờ",
            "Lý do sửa", "Thành tiền", "Thưởng", "Lương giờ");

    @Test
    void givesEachEmployeeASheetWithEveryDayAndTheirOwnShiftsOnly() throws Exception {
        try (var workbook = write(SATURDAY, SATURDAY.plusDays(2),
                List.of(employee(1, "An", 1, 1595), employee(2, "Bình", 1, 60), employee(3, "Châu", 0, 0)),
                List.of(finished(1, START, 95, "Quên bấm"), finished(2, START.plusDays(1), 60, null),
                        finished(1, START.plusHours(3), 1500, null), open(1, START.plusDays(2))))) {
            assertThat(workbook).extracting(Sheet::getSheetName).containsExactly("An", "Bình", "Châu");
            assertThat(rows(workbook.getSheet("An"))).containsExactly(
                    HEADINGS,
                    List.of("Thứ Bảy", "14/11/2026", "08:30", "10:05", "01:35", "Quên bấm", "0", "", ""),
                    List.of("Thứ Bảy", "14/11/2026", "11:30", "12:30", "25:00", "", "0", "", ""),
                    List.of("Chủ nhật", "15/11/2026", "", "", "", "", "", "", ""),
                    List.of("Thứ Hai", "16/11/2026", "08:30", "", "", "", "", "", ""),
                    List.of("Tổng", "1 ngày làm", "", "", "26:35", "", "0", "0", ""),
                    List.of("Thực nhận", "", "", "", "", "", "0", "", ""));
            assertThat(rows(workbook.getSheet("Bình"))).containsExactly(
                    HEADINGS,
                    List.of("Thứ Bảy", "14/11/2026", "", "", "", "", "", "", ""),
                    List.of("Chủ nhật", "15/11/2026", "08:30", "09:30", "01:00", "", "0", "", ""),
                    List.of("Thứ Hai", "16/11/2026", "", "", "", "", "", "", ""),
                    List.of("Tổng", "1 ngày làm", "", "", "01:00", "", "0", "0", ""),
                    List.of("Thực nhận", "", "", "", "", "", "0", "", ""));
            assertThat(rows(workbook.getSheet("Châu")).get(4))
                    .containsExactly("Tổng", "0 ngày làm", "", "", "00:00", "", "0", "0", "");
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
            assertThat(sheet.getRow(2).getPhysicalNumberOfCells()).isEqualTo(9);
            for (var cell : sheet.getRow(2)) {
                assertThat(cell.getCellStyle().getFillPattern()).isEqualTo(FillPatternType.SOLID_FOREGROUND);
                assertThat(cell.getCellStyle().getFillForegroundColor()).isEqualTo(IndexedColors.GREY_25_PERCENT.getIndex());
            }
            for (int total : new int[]{3, 4}) for (var cell : sheet.getRow(total)) {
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

    /** The example of the design: two shifts at 25.000đ an hour and two bonuses. */
    private static XSSFWorkbook example() throws Exception {
        return write(LocalDate.of(2026, 12, 28), LocalDate.of(2026, 12, 30), List.of(employee(1, "An", 2, 785)),
                List.of(finished(1, OffsetDateTime.parse("2026-12-28T09:10:00+07:00"), 365, null),
                        finished(1, OffsetDateTime.parse("2026-12-30T11:36:00+07:00"), 420, null)),
                pay(Map.of("2027-01", 25_000L), List.of("2027-01"), bonus("2027-01", "Xăng xe", 100_000), bonus("2027-01", "Chuyên cần", 100_000)));
    }

    @Test
    void paysEachShiftAndAddsBonuses() throws Exception {
        try (var workbook = example()) {
            var sheet = workbook.getSheet("An");
            assertThat(rows(sheet)).containsExactly(
                    HEADINGS,
                    List.of("Thứ Hai", "28/12/2026", "09:10", "15:15", "06:05", "", "152,083", "", "25,000"),
                    List.of("Thứ Ba", "29/12/2026", "", "", "", "", "", "", ""),
                    List.of("Thứ Tư", "30/12/2026", "11:36", "18:36", "07:00", "", "175,000", "", "25,000"),
                    List.of("Xăng xe", "", "", "", "", "", "", "100,000", ""),
                    List.of("Chuyên cần", "", "", "", "", "", "", "100,000", ""),
                    List.of("Tổng", "2 ngày làm", "", "", "13:05", "", "327,083", "200,000", ""),
                    List.of("Thực nhận", "", "", "", "", "", "527,083", "", ""));
            assertThat(sheet.getRow(3).getCell(6).getCellFormula()).isEqualTo("ROUND(ROUND(E4*1440,0)*I4/60,0)");
            assertThat(sheet.getRow(6).getCell(4).getCellFormula()).isEqualTo("SUM(E2:E6)");
            assertThat(sheet.getRow(6).getCell(6).getCellFormula()).isEqualTo("SUM(G2:G6)");
            assertThat(sheet.getRow(6).getCell(7).getCellFormula()).isEqualTo("SUM(H2:H6)");
            assertThat(sheet.getRow(7).getCell(6).getCellFormula()).isEqualTo("G7+H7");
        }
    }

    @Test
    void recalculatesWhenTheRateIsEditedInTheFile() throws Exception {
        try (var workbook = example()) {
            var sheet = workbook.getSheet("An");
            sheet.getRow(3).getCell(8).setCellValue(30_000);
            workbook.getCreationHelper().createFormulaEvaluator().evaluateAll();
            assertThat(sheet.getRow(3).getCell(6).getNumericCellValue()).isEqualTo(210_000);
            assertThat(sheet.getRow(7).getCell(6).getNumericCellValue()).isEqualTo(562_083);
        }
    }

    @Test
    void usesTheRateOfThePayMonthTheShiftStartsIn() throws Exception {
        try (var workbook = write(LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 11), List.of(employee(1, "An", 2, 120)),
                List.of(finished(1, OffsetDateTime.parse("2026-12-10T23:30:00+07:00"), 60, null),
                        finished(1, OffsetDateTime.parse("2026-12-11T08:00:00+07:00"), 60, null)),
                pay(Map.of("2026-12", 25_000L, "2027-01", 30_000L), List.of()))) {
            assertThat(rows(workbook.getSheet("An"))).extracting(row -> row.get(6)).containsExactly("Thành tiền", "25,000", "30,000", "55,000", "55,000");
        }
    }

    @Test
    void leavesMoneyBlankForOpenShiftsAndZeroWithoutARate() throws Exception {
        try (var workbook = write(SATURDAY, SATURDAY, List.of(employee(1, "An", 0, 0), employee(2, "Bình", 1, 60)),
                List.of(open(1, START), finished(2, START, 60, null)), pay(Map.of("2026-12", 25_000L), List.of()))) {
            var open = workbook.getSheet("An").getRow(1);
            assertThat(open.getCell(8).getNumericCellValue()).isEqualTo(25_000);
            assertThat(open.getCell(6).getCellType()).isEqualTo(CellType.BLANK);
            var unpaid = workbook.getSheet("Bình").getRow(1);
            assertThat(unpaid.getCell(8).getCellType()).isEqualTo(CellType.BLANK);
            assertThat(unpaid.getCell(6).getNumericCellValue()).isZero();
            unpaid.getCell(8).setCellValue(25_000);
            workbook.getCreationHelper().createFormulaEvaluator().evaluateAll();
            assertThat(unpaid.getCell(6).getNumericCellValue()).isEqualTo(25_000);
        }
    }

    @Test
    void namesThePayMonthWhenSeveralAreWhole() throws Exception {
        try (var workbook = write(LocalDate.of(2026, 11, 11), LocalDate.of(2027, 1, 10), List.of(employee(1, "An", 0, 0)), List.of(),
                pay(Map.of("2026-12", 25_000L), List.of("2026-12", "2027-01"), bonus("2026-12", "Xăng xe", 100_000), bonus("2027-01", "Xăng xe", 50_000)))) {
            assertThat(rows(workbook.getSheet("An"))).extracting(List::getFirst).contains("Xăng xe (11/11–10/12)", "Xăng xe (11/12–10/01)");
        }
    }

    @Test
    void keepsABonusNameThatLooksLikeAFormulaAsText() throws Exception {
        try (var workbook = write(SATURDAY, SATURDAY, List.of(employee(1, "An", 0, 0)), List.of(),
                pay(Map.of("2026-12", 25_000L), List.of("2026-12"), bonus("2026-12", "=1+1", 100_000)))) {
            var name = workbook.getSheet("An").getRow(2).getCell(0);
            assertThat(name.getCellType()).isEqualTo(CellType.STRING);
            assertThat(name.getStringCellValue()).isEqualTo("=1+1");
        }
    }

    private static XSSFWorkbook write(LocalDate from, LocalDate to, List<AttendanceReportService.Summary> employees,
            List<AttendanceReportService.Shift> shifts) throws Exception {
        return write(from, to, employees, shifts, EmployeePayService.Pay.NONE);
    }

    private static XSSFWorkbook write(LocalDate from, LocalDate to, List<AttendanceReportService.Summary> employees,
            List<AttendanceReportService.Shift> shifts, EmployeePayService.Pay pay) throws Exception {
        var report = new AttendanceReportService.Report(START, from, to, employees, shifts);
        return new XSSFWorkbook(new ByteArrayInputStream(AttendanceWorkbook.write(report, pay)));
    }

    /** Pay of employee 1 only. */
    private static EmployeePayService.Pay pay(Map<String, Long> rates, List<String> months, EmployeePayService.BonusLine... bonuses) {
        var byMonth = new TreeMap<YearMonth, Long>();
        rates.forEach((month, rate) -> byMonth.put(YearMonth.parse(month), rate));
        return new EmployeePayService.Pay(Map.of(1L, byMonth), Map.of(1L, List.of(bonuses)), months.stream().map(YearMonth::parse).toList());
    }

    private static EmployeePayService.BonusLine bonus(String month, String label, long amountVnd) {
        return new EmployeePayService.BonusLine(YearMonth.parse(month), label, amountVnd);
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
        display.setUseCachedValuesForFormulaCells(true);
        return StreamSupport.stream(sheet.spliterator(), false).map((Row row) ->
                StreamSupport.stream(row.spliterator(), false).map(cell -> display.formatCellValue(cell)).toList()).toList();
    }
}
