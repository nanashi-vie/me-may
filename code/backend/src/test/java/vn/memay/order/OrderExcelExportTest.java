package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.common.AdminApiException;
import vn.memay.order.OrderDtos.Status;
import vn.memay.order.OrderExcelExport.ExportFilter;
import vn.memay.support.*;
import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.IntStream;
import static org.assertj.core.api.Assertions.*;
class OrderExcelExportTest extends OrderTestSupport {
 @Autowired OrderExcelExport export;@Autowired OrderDraftService drafts;@Value("${local.server.port}") int port;
 static final LocalDate FROM=LocalDate.of(2026,11,1),TO=LocalDate.of(2026,11,30),DAY=LocalDate.of(2026,11,15);
 static final Set<Status> ALL=EnumSet.of(Status.DRAFT,Status.KEEPING,Status.READY_TO_SHIP,Status.COMPLETED);
 static final int ID=0,CUSTOMER_CODE=1,CUSTOMER=2,SOURCE=3,ORDER=4,STATUS=5,BOOK=6,LOT=7,SOLD=8,CATEGORY=9,TITLE=10,QTY=11,PRICE=12,WEIGHT=13;
 static ExportFilter range(LocalDate from,LocalDate to){return new ExportFilter(from,to,null,ALL);}
 private long order(String name){long id=draft();jdbc.update("update orders set customer_name_snapshot=? where id=?",name,id);return id;}
 private long status(long id,String status){jdbc.update("update orders set status=? where id=?",status,id);return id;}
 private long line(long order,String source,String book,String title,long price,String soldOn,String lot,String category){return line(order,source,book,title,price,soldOn,lot,category,1L,250L);}
 private long line(long order,String source,String book,String title,long price,String soldOn,String lot,String category,Long qty,Long weight){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),source,book,title,price,qty,weight,null,null,soldOn,lot==null?"L":lot,category==null&&"MANUAL".equals(source)?"PICTURE_BOOK":category),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 private String code(long order){return jdbc.queryForObject("select order_code from orders where id=?",String.class,order);}
 private Sheet sheet(byte[] bytes)throws Exception{return new XSSFWorkbook(new ByteArrayInputStream(bytes)).getSheet(OrderExcelFormat.MAIN);}
 private static String text(Row r,int c){var cell=r.getCell(c);return cell==null||cell.getCellType()==CellType.BLANK?"":cell.getStringCellValue();}
 private static List<String> column(Sheet s,int c){return IntStream.rangeClosed(1,s.getLastRowNum()).mapToObj(i->text(s.getRow(i),c)).toList();}
 @org.junit.jupiter.api.BeforeEach void knownLots(){lots("@lot","Lô 1");}
 @Test void exportsAllColumnsSortedByCustomerThenOrder()throws Exception{
  var web=ready();jdbc.update("update listing set category_id=(select id from category where code='BOARD_BOOK') where book_copy_id=?",Long.parseLong(web.id()));jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long b=order("B Khách"),a2=order("a Khách"),a1=order("a Khách");
  line(b,"CATALOG",web.id(),null,90000,DAY.toString(),null,null);
  long first=line(a1,"MANUAL",null,"Outside book",120000,DAY.toString(),"Lô 1","PICTURE_BOOK");
  line(a2,"MANUAL",null,"Second order",1000,DAY.minusDays(5).toString(),null,null);
  status(b,"KEEPING");status(a1,"COMPLETED");
  var s=sheet(export.render(range(FROM,TO),owner));
  var h=s.getRow(0);assertThat(h.getLastCellNum()).isEqualTo((short)15);
  assertThat(IntStream.range(0,15).mapToObj(c->text(h,c)).toList()).containsExactlyElementsOf(OrderExcelFormat.HEADERS);
  assertThat(OrderExcelFormat.HEADERS).containsExactly("Mã dòng","Mã khách","Tên khách","Nguồn khách","Mã đơn","Trạng thái","Mã sách","Lô hàng","Ngày bán","Thể loại","Tên sách","Số lượng","Giá bán","Trọng lượng","Mã combo");
  assertThat(column(s,ORDER)).containsExactly(code(a2),code(a1),code(b));
  var r=s.getRow(2);assertThat(text(r,ID)).isEqualTo(Long.toString(first));assertThat(r.getCell(ID).getCellType()).isEqualTo(CellType.STRING);
  assertThat(text(r,CUSTOMER_CODE)).isEqualTo("KH-TEST");assertThat(text(r,CUSTOMER)).isEqualTo("a Khách");assertThat(text(r,STATUS)).isEqualTo("Hoàn tất");
  assertThat(text(r,LOT)).isEqualTo("Lô 1");assertThat(text(r,CATEGORY)).isEqualTo("Picture book");assertThat(text(r,TITLE)).isEqualTo("Outside book");assertThat(text(r,BOOK)).isEmpty();
  assertThat(DateUtil.isCellDateFormatted(r.getCell(SOLD))).isTrue();assertThat(r.getCell(SOLD).getCellStyle().getDataFormatString()).isEqualTo("dd/MM/yy");
  assertThat(r.getCell(SOLD).getLocalDateTimeCellValue().toLocalDate()).isEqualTo(DAY);
  assertThat(r.getCell(QTY).getNumericCellValue()).isEqualTo(1);assertThat(r.getCell(PRICE).getNumericCellValue()).isEqualTo(120000);assertThat(r.getCell(WEIGHT).getNumericCellValue()).isEqualTo(250);
  var w=s.getRow(3);assertThat(text(w,STATUS)).isEqualTo("Đang keep");assertThat(text(w,BOOK)).startsWith("MM-");assertThat(text(w,CATEGORY)).isEqualTo("Board book");
  assertThat(text(s.getRow(1),STATUS)).isEqualTo("Nháp");
 }
 @Test void respectsStatusSetAndNeverExportsCancelledOrTrashed()throws Exception{
  long d=order("D");line(d,"MANUAL",null,"Draft line",1000,DAY.toString(),null,null);
  long k=order("K");line(k,"MANUAL",null,"Keep line",1000,DAY.toString(),null,null);status(k,"KEEPING");
  long c=order("C");line(c,"MANUAL",null,"Cancelled line",1000,DAY.toString(),null,null);status(c,"CANCELLED");
  long t=order("T");line(t,"MANUAL",null,"Trashed line",1000,DAY.toString(),null,null);status(t,"COMPLETED");jdbc.update("update orders set deleted_at=current_timestamp where id=?",t);
  assertThat(column(sheet(export.render(range(FROM,TO),owner)),TITLE)).containsExactlyInAnyOrder("Draft line","Keep line");
  assertThat(column(sheet(export.render(new ExportFilter(FROM,TO,null,EnumSet.of(Status.KEEPING)),owner)),TITLE)).containsExactly("Keep line");
 }
 @Test void rangeEdgesAndAllDates()throws Exception{
  long o=order("O");line(o,"MANUAL",null,"Old",1000,"2020-01-01",null,null);line(o,"MANUAL",null,"Edge end",1000,TO.toString(),null,null);line(o,"MANUAL",null,"Too early",1000,FROM.minusDays(1).toString(),null,null);
  assertThat(column(sheet(export.render(range(FROM,TO),owner)),TITLE)).containsExactly("Edge end");
  assertThat(column(sheet(export.render(range(null,null),owner)),TITLE)).containsExactly("Old","Too early","Edge end");
 }
 @Test void customerFilterAndChannelLabel()throws Exception{
  long a=order("A"),b=order("B");line(a,"MANUAL",null,"A book",1000,DAY.toString(),null,null);line(b,"MANUAL",null,"B book",1000,DAY.toString(),null,null);
  long customerA=jdbc.queryForObject("select customer_id from orders where id=?",Long.class,a);
  jdbc.update("update customer set zalo_name='embechuche' where id=?",customerA);
  var all=sheet(export.render(range(FROM,TO),owner));
  assertThat(text(all.getRow(1),SOURCE)).isEqualTo("Zalo · embechuche");assertThat(text(all.getRow(2),SOURCE)).isEmpty();
  assertThat(column(sheet(export.render(new ExportFilter(FROM,TO,customerA,ALL),owner)),TITLE)).containsExactly("A book");
 }
 @Test void fileHasOnlyTheOrderSheet()throws Exception{
  long o=order("O");line(o,"MANUAL",null,"Book",5000,DAY.toString(),"L","PICTURE_BOOK");
  var wb=new XSSFWorkbook(new ByteArrayInputStream(export.render(range(FROM,TO),owner)));
  assertThat(wb.getNumberOfSheets()).isEqualTo(1);assertThat(wb.getSheetName(0)).isEqualTo("Don hang");assertThat(wb.getSheetAt(0).getProtect()).isFalse();
 }
 @Test void editableCellsAreWhite()throws Exception{
  var web=ready();long o=order("O");line(o,"MANUAL",null,"Book",5000,DAY.toString(),null,null);line(o,"CATALOG",web.id(),null,5000,DAY.toString(),null,null);
  jdbc.update("update order_items set unit_weight_grams=null where order_id=?",o);
  for(String editable:List.of("DRAFT","KEEPING")){status(o,editable);var s=sheet(export.render(range(FROM,TO),owner));
   assertThat(white(s.getRow(1))).containsExactly(LOT,SOLD,CATEGORY,TITLE,QTY,PRICE,WEIGHT);assertThat(white(s.getRow(2))).containsExactly(LOT,SOLD,QTY,PRICE,WEIGHT);
   assertThat(s.getRow(1).getCell(SOLD).getCellStyle().getDataFormatString()).isEqualTo("dd/MM/yy");}
  status(o,"READY_TO_SHIP");var locked=sheet(export.render(range(FROM,TO),owner));assertThat(white(locked.getRow(1))).isEmpty();assertThat(white(locked.getRow(2))).isEmpty();
  status(o,"COMPLETED");var completed=sheet(export.render(range(FROM,TO),owner));
  assertThat(white(completed.getRow(1))).containsExactly(LOT,SOLD);assertThat(white(completed.getRow(2))).containsExactly(LOT,SOLD);
  assertThat(completed.getRow(1).getCell(SOLD).getCellStyle().getDataFormatString()).isEqualTo("dd/MM/yy");
 }
 private static List<Integer> white(Row r){return IntStream.range(0,15).filter(c->r.getCell(c).getCellStyle().getFillPattern()==FillPatternType.NO_FILL).boxed().toList();}
 @Test void zeroPriceShowsDashAndFormulaLikeTextStaysText()throws Exception{
  long o=order("Z");line(o,"MANUAL",null,"=1+1",0,DAY.toString(),"@lot",null);
  var r=sheet(export.render(range(FROM,TO),owner)).getRow(1);
  assertThat(r.getCell(TITLE).getCellType()).isEqualTo(CellType.STRING);assertThat(r.getCell(TITLE).getStringCellValue()).isEqualTo("=1+1");assertThat(r.getCell(LOT).getCellType()).isEqualTo(CellType.STRING);
  assertThat(r.getCell(PRICE).getCellStyle().getDataFormatString()).contains("\"-\"");
 }
 @Test void quantityAndMissingWeightAreExported()throws Exception{
  long o=order("Q");long id=line(o,"MANUAL",null,"Multi",5000,DAY.toString(),null,null,3L,250L);jdbc.update("update order_items set unit_weight_grams=null where id=?",id);
  var r=sheet(export.render(range(FROM,TO),owner)).getRow(1);
  assertThat(r.getCell(QTY).getNumericCellValue()).isEqualTo(3);assertThat(text(r,WEIGHT)).isEmpty();
 }
 @Test void emptyExportHasHeaderOnly()throws Exception{
  var s=sheet(export.render(range(LocalDate.of(2020,1,1),LocalDate.of(2020,1,2)),owner));
  assertThat(s.getLastRowNum()).isZero();assertThat(text(s.getRow(0),0)).isEqualTo("Mã dòng");
 }
 @Test void rejectsBadFiltersAndNonOwner(){
  assertThatThrownBy(()->export.render(range(TO,FROM),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors).containsKey("range"));
  assertThatThrownBy(()->export.render(range(FROM,FROM.plusDays(366)),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors).containsKey("range"));
  assertThatThrownBy(()->export.render(range(FROM,null),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors).containsKey("range"));
  assertThatThrownBy(()->export.render(new ExportFilter(FROM,TO,null,Set.of()),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors).containsKey("statuses"));
  assertThatThrownBy(()->export.render(new ExportFilter(FROM,TO,null,EnumSet.of(Status.CANCELLED)),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors).containsKey("statuses"));
  assertThatCode(()->export.render(range(FROM,FROM.plusDays(365)),owner)).doesNotThrowAnyException();
  assertThatThrownBy(()->export.render(range(FROM,TO),staff)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(403));
 }
 @Test void apiSendsAttachmentWithNoStoreAndRejectsStaffAndBadParams()throws Exception{
  var a=new AdminHttpClient(port);a.login("owner@catalogue.test");
  var r=a.download("/api/v1/admin/orders/sales-export?from=2026-11-01&to=2026-11-30&statuses=DRAFT,KEEPING");
  assertThat(r.statusCode()).isEqualTo(200);assertThat(r.headers().firstValue("cache-control").orElse("")).contains("no-store");
  assertThat(r.headers().firstValue("content-disposition").orElse("")).contains("me-may-don-hang-20261101-20261130.xlsx");
  assertThat(r.headers().firstValue("content-type").orElse("")).contains("spreadsheetml.sheet");
  assertThat(a.download("/api/v1/admin/orders/sales-export?all=true").headers().firstValue("content-disposition").orElse("")).contains("me-may-don-hang-tat-ca.xlsx");
  long o=draft();long customer=jdbc.queryForObject("select customer_id from orders where id=?",Long.class,o);
  String customerCode=jdbc.queryForObject("select customer_code from customer where id=?",String.class,customer);
  assertThat(a.download("/api/v1/admin/orders/sales-export?all=true&customerId="+customer).headers().firstValue("content-disposition").orElse("")).contains("me-may-don-hang-tat-ca-"+customerCode+".xlsx");
  assertThat(a.send("GET","/api/v1/admin/orders/sales-export?from=bad&to=2026-11-30",null,false).statusCode()).isEqualTo(400);
  assertThat(a.send("GET","/api/v1/admin/orders/sales-export?all=true&from=2026-11-01&to=2026-11-30",null,false).statusCode()).isEqualTo(400);
  assertThat(a.send("GET","/api/v1/admin/orders/sales-export?all=true&statuses=SHIPPED",null,false).statusCode()).isEqualTo(400);
  a.login("staff@catalogue.test");assertThat(a.send("GET","/api/v1/admin/orders/sales-export?all=true",null,false).statusCode()).isEqualTo(403);
 }
}
