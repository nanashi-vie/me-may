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
        return List.of("Mẹ Mây — import schema 4. Sheet Sach có 8 header; có thể bỏ cột don_gia_kg để dùng file 7 cột.",
                "Mỗi dòng là một sách riêng, tối đa 100 sách/2 MiB. Không ghép theo tên hoặc ISBN.",
                "Tự điền Tiếng Anh và tồn 1. Thêm ảnh, chỉnh tồn gộp rồi tự xuất bản.",
                "Bắt buộc: ten_sach, the_loai, trong_luong_g. nha_xuat_ban, tac_gia, mo_ta_sach để trống được.",
                "Kiểu bìa: Paperback hoặc Hardcover; Board Book để trống. Có thể bổ sung kiểu bìa trước khi xuất bản.",
                "Có thể dùng nhãn dễ đọc hoặc code chuẩn. Trọng lượng gram nguyên dương, không dấu phân nhóm.",
                "don_gia_kg không bắt buộc. Nhập số nguyên VND/kg không dấu nhóm, ví dụ 80000; tự tính hai giá theo trọng lượng và làm tròn như form. Trống thì bổ sung khi thêm ảnh.",
                "Khi thêm ảnh vẫn sửa đơn giá và hai giá được; đủ giá và ảnh mới xuất bản. File cũ 7, 16 hoặc 20 cột vẫn được hỗ trợ, giữ nguyên receipt và giá cũ.",
                "Không công thức, macro, ngày, ô gộp hoặc external link. CSV UTF-8, dấu phẩy; quote kép khi ô có dấu phẩy/xuống dòng.",
                "Dòng CSV tính theo bản ghi logic, header=1; XLSX dùng số hàng thật. Sửa lỗi ngoài website rồi kiểm lại, cả file hợp lệ mới nhập.",
                "Import tạo sách Ẩn; cùng nội dung thử lại trả biên nhận cũ. Đổi nội dung là lô mới, không dùng để cập nhật sách cũ.");
    }
}
