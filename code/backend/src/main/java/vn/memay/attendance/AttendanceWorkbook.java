package vn.memay.attendance;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.WorkbookUtil;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

/**
 * One sheet per employee: every day of the range, days without a shift in grey, bonuses, then the totals. Money is
 * written as formulas, so the owner can correct a rate in the file; their results are stored for viewers that do not calculate.
 */
final class AttendanceWorkbook {
    private static final String[] WEEKDAYS =
            {"Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"};
    private static final int[] WIDTHS = {12, 14, 14, 14, 12, 40, 14, 14, 12};
    private static final int MAX_SHEET_NAME = 31;
    private static final DateTimeFormatter DAY_MONTH = DateTimeFormatter.ofPattern("dd/MM");

    private AttendanceWorkbook() {}

    static byte[] write(AttendanceReportService.Report report, EmployeePayService.Pay pay) throws IOException {
        try (var book = new XSSFWorkbook(); var bytes = new ByteArrayOutputStream()) {
            var styles = new Styles(book);
            var shifts = report.shifts().stream().collect(Collectors.groupingBy(AttendanceReportService.Shift::employeeId));
            var nameCounts = report.summary().stream().collect(
                    Collectors.groupingBy(employee -> nameKey(employee.name()), Collectors.counting()));
            for (var employee : report.summary()) {
                String name = sheetName(employee.name(), "");
                if (name.isEmpty()) name = employee.code();
                else if (nameCounts.get(nameKey(employee.name())) > 1 || book.getSheet(name) != null)
                    name = sheetName(employee.name(), " (" + employee.code() + ")");
                var sheet = book.createSheet(name);
                fill(sheet, styles, report, employee, shifts.getOrDefault(employee.employeeId(), List.of()), pay);
            }
            if (report.summary().isEmpty()) row(book.createSheet("Không có nhân viên"), "Không có nhân viên");
            book.getCreationHelper().createFormulaEvaluator().evaluateAll();
            book.write(bytes);
            return bytes.toByteArray();
        }
    }

    private static void fill(Sheet sheet, Styles styles, AttendanceReportService.Report report,
            AttendanceReportService.Summary employee, List<AttendanceReportService.Shift> shifts, EmployeePayService.Pay pay) {
        sheet.createFreezePane(0, 1);
        for (int column = 0; column < WIDTHS.length; column++) sheet.setColumnWidth(column, 256 * WIDTHS[column]);
        for (var cell : row(sheet, "Thứ", "Ngày", "Giờ bắt đầu", "Giờ kết thúc", "Tổng giờ", "Lý do sửa",
                "Thành tiền", "Thưởng", "Lương giờ")) {
            cell.setCellStyle(styles.bold);
        }
        var shiftsByDay = shifts.stream().collect(Collectors.groupingBy(AttendanceReportService.Shift::day));
        for (var day = report.from(); !day.isAfter(report.to()); day = day.plusDays(1)) {
            String weekday = WEEKDAYS[day.getDayOfWeek().ordinal()];
            var worked = shiftsByDay.getOrDefault(day, List.of());
            if (worked.isEmpty()) {
                for (var cell : row(sheet, weekday, day, null, null, null, null, null, null, null)) cell.setCellStyle(styles.emptyDay);
            }
            for (var shift : worked) {
                var entry = row(sheet, weekday, day, excelTime(shift.startedAt()), excelTime(shift.endedAt()),
                        shift.minutes() == null ? null : shift.minutes() / 1440.0, shift.lastReason(), null, null,
                        pay.rate(shift.employeeId(), day));
                entry.getCell(1).setCellStyle(styles.date);
                entry.getCell(2).setCellStyle(styles.time);
                entry.getCell(3).setCellStyle(styles.time);
                entry.getCell(4).setCellStyle(styles.duration);
                entry.getCell(6).setCellStyle(styles.money);
                entry.getCell(8).setCellStyle(styles.money);
                int line = entry.getRowNum() + 1;
                if (shift.minutes() != null) entry.getCell(6).setCellFormula("ROUND(ROUND(E" + line + "*1440,0)*I" + line + "/60,0)");
            }
        }
        for (var bonus : pay.bonuses().getOrDefault(employee.employeeId(), List.of())) {
            row(sheet, bonusName(bonus, pay), null, null, null, null, null, null, bonus.amountVnd(), null)
                    .getCell(7).setCellStyle(styles.money);
        }
        int last = sheet.getPhysicalNumberOfRows();
        var total = row(sheet, "Tổng", employee.workedDays(), null, null, null, null, null, null, null);
        for (var cell : total) cell.setCellStyle(styles.bold);
        total.getCell(1).setCellStyle(styles.totalDays);
        total.getCell(4).setCellStyle(styles.totalDuration);
        total.getCell(4).setCellFormula("SUM(E2:E" + last + ")");
        for (int column : new int[]{6, 7}) {
            char letter = (char) ('A' + column);
            total.getCell(column).setCellStyle(styles.totalMoney);
            total.getCell(column).setCellFormula("SUM(" + letter + "2:" + letter + last + ")");
        }
        var net = row(sheet, "Thực nhận", null, null, null, null, null, null, null, null);
        for (var cell : net) cell.setCellStyle(styles.bold);
        net.getCell(6).setCellStyle(styles.totalMoney);
        net.getCell(6).setCellFormula("G" + (last + 1) + "+H" + (last + 1));
    }

    /** Names the pay month only when the file holds several. */
    private static String bonusName(EmployeePayService.BonusLine bonus, EmployeePayService.Pay pay) {
        return pay.months().size() < 2 ? bonus.label() : bonus.label() + " (" + DAY_MONTH.format(PayMonths.from(bonus.month()))
                + "–" + DAY_MONTH.format(PayMonths.to(bonus.month())) + ")";
    }

    /** Excel compares sheet names without case, after its 31-character limit. */
    private static String nameKey(String name) {
        return sheetName(name, "").toLowerCase(Locale.ROOT);
    }

    private static String sheetName(String name, String suffix) {
        String safe = WorkbookUtil.createSafeSheetName(name).strip();
        return safe.substring(0, Math.min(safe.length(), MAX_SHEET_NAME - suffix.length())) + suffix;
    }

    /** Drops the seconds, like the times on the admin pages. */
    private static Double excelTime(OffsetDateTime time) {
        return time == null ? null : (time.getHour() * 60 + time.getMinute()) / 1440.0;
    }

    private static Row row(Sheet sheet, Object... values) {
        var row = sheet.createRow(sheet.getPhysicalNumberOfRows());
        for (int column = 0; column < values.length; column++) {
            var cell = row.createCell(column);
            if (values[column] instanceof Number number) cell.setCellValue(number.doubleValue());
            else if (values[column] instanceof String text) cell.setCellValue(text);
            else if (values[column] instanceof LocalDate date) cell.setCellValue(date);
        }
        return row;
    }

    private static final class Styles {
        final CellStyle date;
        final CellStyle time;
        final CellStyle duration;
        final CellStyle money;
        final CellStyle emptyDay;
        final CellStyle bold;
        final CellStyle totalDays;
        final CellStyle totalDuration;
        final CellStyle totalMoney;

        Styles(Workbook book) {
            date = style(book, "dd/mm/yyyy");
            time = style(book, "hh:mm");
            duration = style(book, "[hh]:mm");
            money = style(book, "#,##0");
            emptyDay = style(book, "dd/mm/yyyy");
            emptyDay.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            emptyDay.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            bold = style(book, "General");
            totalDays = style(book, "0\" ngày làm\"");
            totalDuration = style(book, "[hh]:mm");
            totalMoney = style(book, "#,##0");
            var font = book.createFont();
            font.setBold(true);
            for (var style : List.of(bold, totalDays, totalDuration, totalMoney)) style.setFont(font);
        }

        private static CellStyle style(Workbook book, String pattern) {
            var style = book.createCellStyle();
            style.setDataFormat(book.createDataFormat().getFormat(pattern));
            return style;
        }
    }
}
