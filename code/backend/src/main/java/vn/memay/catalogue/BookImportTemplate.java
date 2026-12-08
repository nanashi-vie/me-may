package vn.memay.catalogue;

import org.springframework.stereotype.Component;
import org.apache.commons.csv.CSVFormat;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import vn.memay.catalogue.BookImportDtos.*;

@Component
public class BookImportTemplate {
    public byte[] render(String format,ImportOptions options) {
        try {
            if("csv".equals(format)) {
                var writer=new StringWriter();writer.write('\ufeff');
                try(var printer=CSVFormat.RFC4180.print(writer)){printer.printRecord(BookImportSchema.V5_HEADERS);}
                return writer.toString().getBytes(StandardCharsets.UTF_8);
            }
            if(!"xlsx".equals(format))throw BookImportException.file(400,"template_format","Chọn csv hoặc xlsx.");
            try(var book=new XSSFWorkbook();var out=new ByteArrayOutputStream()) {
                BookImportV5Export.sheet(book,options);
                var guide=book.createSheet("HuongDan");guide.setColumnWidth(0,90*256);int i=0;
                for(String line:instructions())guide.createRow(i++).createCell(0).setCellValue(line);
                for(var option:options.taxonomy().categories())guide.createRow(i++).createCell(0).setCellValue("Thể loại: "+option.code()+" — "+option.label());
                for(var option:options.taxonomy().bindings())guide.createRow(i++).createCell(0).setCellValue("Kiểu bìa: "+option.code()+" — "+option.label());
                book.write(out);return out.toByteArray();
            }
        } catch(BookImportException e){throw e;}catch(IOException e){throw new IllegalStateException("import_template_failed",e);}
    }
    public static List<String> instructions() {
        return List.of("Mẹ Mây — import V5. Sheet Sach có 25 cột: xuất toàn bộ sách (trang Quản lý sách, nút Xuất Excel), sửa rồi nhập lại để cập nhật hàng loạt; tối đa 2000 dòng, 10 MiB.",
                "Ba cột đầu ma_sach, phien_ban, trang_thai do hệ thống ghi: không sửa mã và phiên bản. Dòng không có ma_sach là sách mới (phien_ban để trống).",
                "Sửa ô nào chỉ ô đó đổi; ô để nguyên không đổi. Xóa nội dung một ô sẽ xóa giá trị đó trên sách.",
                "Thể loại, kiểu bìa, trình độ đọc, tình trạng chọn theo nhãn trong danh sách; độ tuổi, đặc điểm, bộ sưu tập, chủ đề nhiều giá trị cách nhau bằng dấu chấm phẩy (;).",
                "Số nguyên VND/gram/kg không dấu phân nhóm, ví dụ 80000. Giữ ô ISBN dạng text để không mất số 0 đầu.",
                "Không công thức, macro, ngày, ô gộp hoặc external link. Dùng file .xlsx hoặc CSV UTF-8, dấu phẩy.",
                "Sau khi nhập làm đổi trọng lượng hoặc đơn giá (giá được tính lại), file cũ sẽ báo xung đột ở dòng đó: hãy xuất lại trước khi sửa tiếp.",
                "Xem trước thay đổi trước khi áp dụng; cả file hợp lệ mới được nhập. File cũ 7, 8, 16 hoặc 20 cột vẫn được hỗ trợ (tối đa 2 MiB).");
    }
}
