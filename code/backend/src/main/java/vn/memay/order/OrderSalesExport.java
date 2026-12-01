package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import java.io.*;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
/** Sold order lines in a sale-date range as one sheet; text cells never become formulas. */
@Component
public class OrderSalesExport {
 static final int MAX_DAYS=366;
 private static final String[] HEADERS={"Lô","Ngày bán","Tên khách","Thể loại","Tên sách","Số lượng","Giá bán","Trọng lượng"};
 private static final String SQL="select oi.lot_label,oi.sold_on,o.customer_name_snapshot,c.name category,oi.title_snapshot,oi.quantity,oi.unit_price_vnd,oi.unit_weight_grams from order_items oi join orders o on o.id=oi.order_id left join listing l on l.book_copy_id=oi.book_copy_id left join category c on c.id=coalesce(oi.category_id,l.category_id) where oi.sold_on between ? and ? and o.status in ('KEEPING','READY_TO_SHIP','COMPLETED') and o.deleted_at is null order by lower(o.customer_name_snapshot),o.customer_code_snapshot,oi.sold_on,oi.id";
 private final OrderRepository db;private final OrderMutations access;
 public OrderSalesExport(OrderRepository db,OrderMutations access){this.db=db;this.access=access;}
 @Transactional(readOnly=true)
 public byte[] render(LocalDate from,LocalDate to,AdminUser actor){
  access.requireOwner(actor,false);
  if(from==null||to==null||to.isBefore(from))throw AdminApiException.field("range","Ngày sau phải bằng hoặc sau ngày trước");
  if(ChronoUnit.DAYS.between(from,to)>=MAX_DAYS)throw AdminApiException.field("range","Chọn tối đa "+MAX_DAYS+" ngày mỗi lần xuất");
  try(var book=new XSSFWorkbook();var out=new ByteArrayOutputStream()){
   var sheet=book.createSheet("Sach da ban");var fmt=book.createDataFormat();
   var bold=book.createFont();bold.setBold(true);var head=book.createCellStyle();head.setFont(bold);
   var date=book.createCellStyle();date.setDataFormat(fmt.getFormat("dd/MM/yy"));
   var count=book.createCellStyle();count.setDataFormat(fmt.getFormat("#,##0"));
   var money=book.createCellStyle();money.setDataFormat(fmt.getFormat("#,##0;-#,##0;\"-\""));
   var header=sheet.createRow(0);for(int c=0;c<HEADERS.length;c++){var cell=header.createCell(c);cell.setCellValue(HEADERS[c]);cell.setCellStyle(head);}
   sheet.createFreezePane(0,1);int[] widths={16,12,26,24,48,10,14,14};for(int c=0;c<widths.length;c++)sheet.setColumnWidth(c,widths[c]*256);
   int[] next={1};
   db.jdbc.query(SQL,rs->{
    var row=sheet.createRow(next[0]++);var lot=rs.getString("lot_label");var category=rs.getString("category");var weight=rs.getObject("unit_weight_grams",Long.class);
    if(lot!=null)row.createCell(0,CellType.STRING).setCellValue(lot);
    var d=row.createCell(1);d.setCellValue(rs.getObject("sold_on",LocalDate.class));d.setCellStyle(date);
    row.createCell(2,CellType.STRING).setCellValue(rs.getString("customer_name_snapshot"));
    if(category!=null)row.createCell(3,CellType.STRING).setCellValue(category);
    row.createCell(4,CellType.STRING).setCellValue(rs.getString("title_snapshot"));
    var q=row.createCell(5);q.setCellValue(rs.getLong("quantity"));q.setCellStyle(count);
    var p=row.createCell(6);p.setCellValue(rs.getLong("unit_price_vnd"));p.setCellStyle(money);
    if(weight!=null){var w=row.createCell(7);w.setCellValue(weight);w.setCellStyle(count);}
   },from,to);
   book.write(out);return out.toByteArray();
  }catch(IOException e){throw new IllegalStateException("sales_export_failed",e);}
 }
}
