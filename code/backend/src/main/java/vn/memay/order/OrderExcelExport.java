package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import vn.memay.order.OrderDtos.Status;
import java.io.*;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
/** Order lines by sale date, customer and status as one editable sheet. Text cells never become formulas. */
@Component
public class OrderExcelExport {
 static final int MAX_DAYS=366;
 /** from/to both null = every sale date. */
 public record ExportFilter(LocalDate from,LocalDate to,Long customerId,Set<Status> statuses){}
 private record Line(long itemId,boolean manual,String customerCode,String customerName,String channel,String orderCode,Status status,String bookCode,String lot,LocalDate soldOn,String category,String title,long quantity,long unitPrice,Long weight,String combo){}
 private final OrderRepository db;private final OrderMutations access;
 public OrderExcelExport(OrderRepository db,OrderMutations access){this.db=db;this.access=access;}
 static void validate(ExportFilter f){
  if(f.statuses()==null||f.statuses().isEmpty())throw AdminApiException.field("statuses","Chọn ít nhất một trạng thái đơn");
  if(!OrderExcelFormat.EXPORTABLE.containsAll(f.statuses()))throw AdminApiException.field("statuses","Chỉ xuất đơn Nháp, Đang keep, Đang đóng gói, Hoàn tất");
  if(f.from()==null&&f.to()==null)return;
  if(f.from()==null||f.to()==null)throw AdminApiException.field("range","Chọn đủ ngày bắt đầu và ngày kết thúc hợp lệ");
  if(f.to().isBefore(f.from()))throw AdminApiException.field("range","Ngày sau phải bằng hoặc sau ngày trước");
  if(ChronoUnit.DAYS.between(f.from(),f.to())>=MAX_DAYS)throw AdminApiException.field("range","Chọn tối đa "+MAX_DAYS+" ngày mỗi lần xuất");
 }
 /** me-may-don-hang-YYYYMMDD-YYYYMMDD.xlsx or me-may-don-hang-tat-ca.xlsx, with -KH-… when one customer is chosen. */
 @Transactional(readOnly=true)
 public String fileName(ExportFilter f){
  var day=DateTimeFormatter.BASIC_ISO_DATE;String name="me-may-don-hang-"+(f.from()==null?"tat-ca":f.from().format(day)+"-"+f.to().format(day));
  if(f.customerId()!=null)name+=db.jdbc.query("select customer_code from customer where id=?",(r,n)->"-"+r.getString(1),f.customerId()).stream().findFirst().orElse("");
  return name+".xlsx";
 }
 @Transactional(readOnly=true)
 public byte[] render(ExportFilter f,AdminUser actor){
  access.requireOwner(actor,false);validate(f);
  var sql=new StringBuilder("select oi.id,oi.source_type,o.customer_code_snapshot,o.customer_name_snapshot,o.order_code,o.status,oi.book_code_snapshot,oi.lot_label,oi.sold_on,cat.name category,oi.title_snapshot,oi.quantity,oi.unit_price_vnd,oi.unit_weight_grams,cb.code combo_code,"+OrderRepository.CHANNEL
   +" from order_items oi join orders o on o.id=oi.order_id left join customer c on c.id=o.customer_id left join listing l on l.book_copy_id=oi.book_copy_id left join category cat on cat.id=coalesce(oi.category_id,l.category_id) left join combo cb on cb.id=oi.combo_id where o.deleted_at is null and o.status in (");
  var args=new ArrayList<Object>();var statuses=f.statuses().stream().sorted().toList();
  for(int i=0;i<statuses.size();i++){sql.append(i==0?"?":",?");args.add(statuses.get(i).name());}
  sql.append(")");
  if(f.from()!=null){sql.append(" and oi.sold_on between ? and ?");args.add(f.from());args.add(f.to());}
  if(f.customerId()!=null){sql.append(" and o.customer_id=?");args.add(f.customerId());}
  sql.append(" order by lower(o.customer_name_snapshot),o.customer_code_snapshot,o.order_code,oi.sold_on,oi.id");
  var lines=new ArrayList<Line>();
  db.jdbc.query(sql.toString(),rs->{
   String type=rs.getString("channel_type");
   lines.add(new Line(rs.getLong("id"),"MANUAL".equals(rs.getString("source_type")),rs.getString("customer_code_snapshot"),rs.getString("customer_name_snapshot"),type==null?null:OrderExcelFormat.CHANNEL_LABELS.getOrDefault(type,type)+" · "+rs.getString("channel_value"),rs.getString("order_code"),Status.valueOf(rs.getString("status")),rs.getString("book_code_snapshot"),rs.getString("lot_label"),rs.getObject("sold_on",LocalDate.class),rs.getString("category"),rs.getString("title_snapshot"),rs.getLong("quantity"),rs.getLong("unit_price_vnd"),rs.getObject("unit_weight_grams",Long.class),rs.getString("combo_code")));
  },args.toArray());
  try(var book=new XSSFWorkbook();var out=new ByteArrayOutputStream()){
   var st=new Styles(book);var sheet=book.createSheet(OrderExcelFormat.MAIN);
   var header=sheet.createRow(0);for(int c=0;c<OrderExcelFormat.HEADERS.size();c++){var cell=header.createCell(c);cell.setCellValue(OrderExcelFormat.HEADERS.get(c));cell.setCellStyle(st.head);}
   for(int i=0;i<lines.size();i++){
    var l=lines.get(i);var row=sheet.createRow(i+1);boolean open=OrderExcelFormat.EDITABLE.contains(l.status()),metaOpen=open||l.status()==Status.COMPLETED,text=open&&l.manual();
    text(row,0,Long.toString(l.itemId()),st.lock);text(row,1,l.customerCode(),st.lock);text(row,2,l.customerName(),st.lock);text(row,3,l.channel(),st.lock);
    text(row,4,l.orderCode(),st.lock);text(row,5,OrderExcelFormat.STATUS_LABELS.get(l.status()),st.lock);text(row,6,l.bookCode(),st.lock);text(row,7,l.lot(),metaOpen?st.open:st.lock);
    var d=row.createCell(8);d.setCellValue(l.soldOn());d.setCellStyle(metaOpen?st.date:st.lockDate);
    text(row,9,l.category(),text?st.open:st.lock);text(row,10,l.title(),text?st.open:st.lock);
    number(row,11,l.quantity(),open?st.count:st.lockCount);number(row,12,l.unitPrice(),open?st.money:st.lockMoney);number(row,13,l.weight(),open?st.count:st.lockCount);text(row,14,l.combo(),st.lock);
   }
   sheet.createFreezePane(0,1);for(int c=0;c<OrderExcelFormat.HEADERS.size();c++)sheet.setColumnWidth(c,c==10?40*256:c==2||c==3?24*256:14*256);
   book.setActiveSheet(0);book.write(out);return out.toByteArray();
  }catch(IOException e){throw new IllegalStateException("order_export_failed",e);}
 }
 private static void text(Row row,int c,String v,CellStyle style){var cell=row.createCell(c,CellType.STRING);cell.setCellStyle(style);if(v!=null&&!v.isEmpty())cell.setCellValue(v);else cell.setBlank();}
 private static void number(Row row,int c,Long v,CellStyle style){var cell=row.createCell(c);if(v!=null)cell.setCellValue(v);cell.setCellStyle(style);}
 /** White = the re-import takes it, grey = it does not. */
 private static final class Styles{
  final CellStyle head,open,lock,date,lockDate,count,money,lockCount,lockMoney;
  Styles(Workbook book){
   var fmt=book.createDataFormat();var bold=book.createFont();bold.setBold(true);
   head=book.createCellStyle();head.setFont(bold);
   open=book.createCellStyle();lock=grey(book.createCellStyle());
   date=book.createCellStyle();date.setDataFormat(fmt.getFormat("dd/MM/yy"));
   lockDate=grey(book.createCellStyle());lockDate.setDataFormat(fmt.getFormat("dd/MM/yy"));
   count=book.createCellStyle();count.setDataFormat(fmt.getFormat("#,##0"));
   money=book.createCellStyle();money.setDataFormat(fmt.getFormat("#,##0;-#,##0;\"-\""));
   lockCount=grey(book.createCellStyle());lockCount.setDataFormat(fmt.getFormat("#,##0"));
   lockMoney=grey(book.createCellStyle());lockMoney.setDataFormat(fmt.getFormat("#,##0;-#,##0;\"-\""));
  }
  private static CellStyle grey(CellStyle s){s.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());s.setFillPattern(FillPatternType.SOLID_FOREGROUND);return s;}
 }
}
