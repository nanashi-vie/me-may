package vn.memay.attendance;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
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

/** One sheet per employee: every day of the range, days without a shift in grey, then the totals. */
final class AttendanceWorkbook {
    private static final String[] WEEKDAYS =
            {"Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"};
    private static final int[] WIDTHS = {12, 14, 14, 14, 12, 40};
    private static final int MAX_SHEET_NAME = 31;

    private AttendanceWorkbook() {}

    static byte[] write(AttendanceReportService.Report report) throws IOException {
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
                fill(sheet, styles, report, employee, shifts.getOrDefault(employee.employeeId(), List.of()));
            }
            if (report.summary().isEmpty()) row(book.createSheet("Không có nhân viên"), "Không có nhân viên");
            book.write(bytes);
            return bytes.toByteArray();
        }
    }

    private static void fill(Sheet sheet, Styles styles, AttendanceReportService.Report report,
            AttendanceReportService.Summary employee, List<AttendanceReportService.Shift> shifts) {
        sheet.createFreezePane(0, 1);
        for (int column = 0; column < WIDTHS.length; column++) sheet.setColumnWidth(column, 256 * WIDTHS[column]);
        for (var cell : row(sheet, "Thứ", "Ngày", "Giờ bắt đầu", "Giờ kết thúc", "Tổng giờ", "Lý do sửa")) {
            cell.setCellStyle(styles.bold);
        }
        var shiftsByDay = shifts.stream().collect(Collectors.groupingBy(AttendanceReportService.Shift::day));
        for (var day = report.from(); !day.isAfter(report.to()); day = day.plusDays(1)) {
            String weekday = WEEKDAYS[day.getDayOfWeek().ordinal()];
            var worked = shiftsByDay.getOrDefault(day, List.of());
            if (worked.isEmpty()) {
                for (var cell : row(sheet, weekday, day, null, null, null, null)) cell.setCellStyle(styles.emptyDay);
            }
            for (var shift : worked) {
                var entry = row(sheet, weekday, day, excelTime(shift.startedAt()), excelTime(shift.endedAt()),
                        shift.minutes() == null ? null : shift.minutes() / 1440.0, shift.lastReason());
                entry.getCell(1).setCellStyle(styles.date);
                entry.getCell(2).setCellStyle(styles.time);
                entry.getCell(3).setCellStyle(styles.time);
                entry.getCell(4).setCellStyle(styles.duration);
            }
        }
        var total = row(sheet, "Tổng", employee.workedDays(), null, null, employee.minutes() / 1440.0, null);
        for (var cell : total) cell.setCellStyle(styles.bold);
        total.getCell(1).setCellStyle(styles.totalDays);
        total.getCell(4).setCellStyle(styles.totalDuration);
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
        final CellStyle emptyDay;
        final CellStyle bold;
        final CellStyle totalDays;
        final CellStyle totalDuration;

        Styles(Workbook book) {
            date = style(book, "dd/mm/yyyy");
            time = style(book, "hh:mm");
            duration = style(book, "[hh]:mm");
            emptyDay = style(book, "dd/mm/yyyy");
            emptyDay.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            emptyDay.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            bold = style(book, "General");
            totalDays = style(book, "0\" ngày làm\"");
            totalDuration = style(book, "[hh]:mm");
            var font = book.createFont();
            font.setBold(true);
            for (var style : List.of(bold, totalDays, totalDuration)) style.setFont(font);
        }

        private static CellStyle style(Workbook book, String pattern) {
            var style = book.createCellStyle();
            style.setDataFormat(book.createDataFormat().getFormat(pattern));
            return style;
        }
    }
}
