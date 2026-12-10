package vn.memay.attendance;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Collectors;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

final class AttendanceWorkbook {
    private AttendanceWorkbook() {}

    static byte[] write(AttendanceReportService.Report report) throws IOException {
        try (var book = new XSSFWorkbook(); var bytes = new ByteArrayOutputStream()) {
            var summary = book.createSheet("Tổng hợp");
            row(summary, "Mã nhân viên", "Tên", "Số ngày đăng ký", "Số ngày làm thực tế",
                    "Tổng giờ hợp lệ", "Số ca cần kiểm tra");
            for (var line : report.summary()) {
                row(summary, line.code(), line.name(), line.registeredDays(), line.workedDays(),
                        line.minutes() / 60.0, line.reviewCount());
            }
            var detail = book.createSheet("Chi tiết");
            row(detail, "Ngày", "Nhân viên", "Giờ bắt đầu", "Giờ kết thúc", "Tổng số phút", "Lý do sửa");
            var dateStyle = numberStyle(detail, "dd/mm/yyyy");
            var timeStyle = numberStyle(detail, "hh:mm");
            var durationStyle = numberStyle(detail, "[hh]:mm");
            var emptyDayStyle = numberStyle(detail, "dd/mm/yyyy");
            emptyDayStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            emptyDayStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            var shiftsByDay = report.shifts().stream().collect(Collectors.groupingBy(AttendanceReportService.Shift::day));
            for (var day = report.from(); !day.isAfter(report.to()); day = day.plusDays(1)) {
                var shifts = shiftsByDay.getOrDefault(day, List.of());
                if (shifts.isEmpty()) {
                    for (var cell : row(detail, day, null, null, null, null, null)) cell.setCellStyle(emptyDayStyle);
                }
                for (var shift : shifts) {
                    var entry = row(detail, day, shift.name(), excelTime(shift.startedAt()), excelTime(shift.endedAt()),
                            shift.minutes() == null ? null : shift.minutes() / 1440.0, shift.lastReason());
                    entry.getCell(0).setCellStyle(dateStyle);
                    entry.getCell(2).setCellStyle(timeStyle);
                    entry.getCell(3).setCellStyle(timeStyle);
                    entry.getCell(4).setCellStyle(durationStyle);
                }
            }
            format(summary, 20, 28, 20, 22, 20, 23);
            format(detail, 14, 28, 25, 25, 16, 40);
            book.write(bytes);
            return bytes.toByteArray();
        }
    }

    /** Drops the seconds, like the times on the admin pages. */
    private static Double excelTime(OffsetDateTime time) {
        return time == null ? null : (time.getHour() * 60 + time.getMinute()) / 1440.0;
    }

    private static CellStyle numberStyle(Sheet sheet, String pattern) {
        var book = sheet.getWorkbook();
        var style = book.createCellStyle();
        style.setDataFormat(book.createDataFormat().getFormat(pattern));
        return style;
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

    private static void format(Sheet sheet, int... widths) {
        sheet.createFreezePane(0, 1);
        for (int column = 0; column < widths.length; column++) sheet.setColumnWidth(column, 256 * widths[column]);
        var header = sheet.getWorkbook().createCellStyle();
        var font = sheet.getWorkbook().createFont();
        font.setBold(true);
        header.setFont(font);
        for (var cell : sheet.getRow(0)) cell.setCellStyle(header);
    }
}
