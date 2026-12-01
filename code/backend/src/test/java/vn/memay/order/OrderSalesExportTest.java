package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.common.AdminApiException;
import vn.memay.support.*;
import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
class OrderSalesExportTest extends OrderTestSupport {
 @Autowired OrderSalesExport export;@Autowired OrderDraftService drafts;@Value("${local.server.port}") int port;
 private static final LocalDate FROM=LocalDate.of(2026,11,1),TO=LocalDate.of(2026,11,30),DAY=LocalDate.of(2026,11,15);
 private long order(String name){long id=draft();jdbc.update("update orders set customer_name_snapshot=? where id=?",name,id);return id;}
 private long order(String name,String status){long id=order(name);return status(id,status);}
 private long status(long id,String status){jdbc.update("update orders set status=? where id=?",status,id);return id;}
 private long line(long order,String source,String book,String title,long price,String soldOn,String lot,String category){return line(order,source,book,title,price,soldOn,lot,category,1L,250L);}
 private long line(long order,String source,String book,String title,long price,String soldOn,String lot,String category,Long qty,Long weight){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),source,book,title,price,qty,weight,null,null,soldOn,lot,category),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 private Sheet sheet(byte[] bytes)throws Exception{return new XSSFWorkbook(new ByteArrayInputStream(bytes)).getSheetAt(0);}
 private static String text(Row r,int c){var cell=r.getCell(c);return cell==null||cell.getCellType()==CellType.BLANK?"":cell.getStringCellValue();}
 @Test void exportsSoldLinesInRangeSortedByCustomer()throws Exception{
  var web=ready();jdbc.update("update listing set category_id=(select id from category where code='BOARD_BOOK') where book_copy_id=?",Long.parseLong(web.id()));jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long b=order("B Khách"),a=order("a Khách");
  line(b,"CATALOG",web.id(),null,90000,DAY.toString(),null,null);
  line(a,"MANUAL",null,"Outside book",120000,DAY.toString(),"Lô 1","PICTURE_BOOK");status(b,"KEEPING");status(a,"COMPLETED");
  var s=sheet(export.render(FROM,TO,owner));
  assertThat(s.getSheetName()).isEqualTo("Sách đã bán");
  assertThat(s.getLastRowNum()).isEqualTo(2);
  var h=s.getRow(0);assertThat(h.getLastCellNum()).isEqualTo((short)8);
  assertThat(List.of(0,1,2,3,4,5,6,7).stream().map(c->text(h,c)).toList()).containsExactly("Lô","Ngày bán","Tên khách","Thể loại","Tên sách","Số lượng","Giá bán","Trọng lượng");
  var r1=s.getRow(1);assertThat(text(r1,2)).isEqualTo("a Khách");assertThat(text(r1,0)).isEqualTo("Lô 1");assertThat(text(r1,3)).isEqualTo("Picture book");assertThat(text(r1,4)).isEqualTo("Outside book");
  assertThat(r1.getCell(1).getCellType()).isEqualTo(CellType.NUMERIC);assertThat(DateUtil.isCellDateFormatted(r1.getCell(1))).isTrue();assertThat(r1.getCell(1).getCellStyle().getDataFormatString()).isEqualTo("dd/MM/yy");
  assertThat(r1.getCell(5).getCellType()).isEqualTo(CellType.NUMERIC);assertThat(r1.getCell(6).getCellType()).isEqualTo(CellType.NUMERIC);assertThat(r1.getCell(6).getNumericCellValue()).isEqualTo(120000);assertThat(r1.getCell(7).getNumericCellValue()).isEqualTo(250);
  assertThat(r1.getCell(1).getLocalDateTimeCellValue().toLocalDate()).isEqualTo(DAY);
  var r2=s.getRow(2);assertThat(text(r2,2)).isEqualTo("B Khách");assertThat(text(r2,0)).isEmpty();assertThat(text(r2,3)).isEqualTo("Board book");
 }
 @Test void excludesDraftCancelledTrashedAndOutOfRange()throws Exception{
  long ok=order("Ok");line(ok,"MANUAL",null,"Kept line",1000,DAY.toString(),null,null);line(ok,"MANUAL",null,"Too early",1000,FROM.minusDays(1).toString(),null,null);line(ok,"MANUAL",null,"Edge end",1000,TO.toString(),null,null);status(ok,"COMPLETED");
  long rs=order("Rs");line(rs,"MANUAL",null,"Ready line",1000,DAY.toString(),null,null);status(rs,"READY_TO_SHIP");
  line(order("D"),"MANUAL",null,"Draft line",1000,DAY.toString(),null,null);  long c=order("C2");line(c,"MANUAL",null,"Cancelled line",1000,DAY.toString(),null,null);status(c,"CANCELLED");
  long t=order("T");line(t,"MANUAL",null,"Trashed line",1000,DAY.toString(),null,null);status(t,"COMPLETED");jdbc.update("update orders set deleted_at=current_timestamp where id=?",t);
  var s=sheet(export.render(FROM,TO,owner));
  assertThat(java.util.stream.IntStream.rangeClosed(1,s.getLastRowNum()).mapToObj(i->text(s.getRow(i),4)).toList()).containsExactlyInAnyOrder("Kept line","Edge end","Ready line");
  var empty=sheet(export.render(LocalDate.of(2020,1,1),LocalDate.of(2020,1,2),owner));assertThat(empty.getLastRowNum()).isZero();assertThat(text(empty.getRow(0),0)).isEqualTo("Lô");
 }
 @Test void zeroPriceShowsDashAndFormulaLikeTextStaysText()throws Exception{
  long o=order("Z");line(o,"MANUAL",null,"=1+1",0,DAY.toString(),"@lot",null);status(o,"COMPLETED");
  var s=sheet(export.render(FROM,TO,owner));var r=s.getRow(1);
  assertThat(r.getCell(4).getCellType()).isEqualTo(CellType.STRING);assertThat(r.getCell(4).getStringCellValue()).isEqualTo("=1+1");assertThat(r.getCell(0).getCellType()).isEqualTo(CellType.STRING);
  assertThat(r.getCell(6).getCellStyle().getDataFormatString()).contains("\"-\"");
 }
 @Test void quantityAndMissingWeightAreExported()throws Exception{
  long o=order("Q");long id=line(o,"MANUAL",null,"Multi",5000,DAY.toString(),null,null,3L,250L);jdbc.update("update order_items set unit_weight_grams=null where id=?",id);status(o,"COMPLETED");
  var r=sheet(export.render(FROM,TO,owner)).getRow(1);
  assertThat(r.getCell(5).getNumericCellValue()).isEqualTo(3);assertThat(text(r,7)).isEmpty();
 }
 @Test void sameNameCustomersAreGroupedByCodeThenSaleDate()throws Exception{
  long x=order("Same"),y=order("Same");jdbc.update("update orders set customer_code_snapshot='KH-A' where id=?",x);jdbc.update("update orders set customer_code_snapshot='KH-B' where id=?",y);
  line(y,"MANUAL",null,"B early",1000,DAY.minusDays(3).toString(),null,null);
  line(x,"MANUAL",null,"A late",1000,DAY.plusDays(2).toString(),null,null);
  line(y,"MANUAL",null,"B late",1000,DAY.toString(),null,null);
  line(x,"MANUAL",null,"A early",1000,DAY.toString(),null,null);status(x,"COMPLETED");status(y,"COMPLETED");
  var s=sheet(export.render(FROM,TO,owner));
  assertThat(java.util.stream.IntStream.rangeClosed(1,s.getLastRowNum()).mapToObj(i->text(s.getRow(i),4)).toList()).containsExactly("A early","A late","B early","B late");
 }
 @Test void rejectsBadRangeAndNonOwner()throws Exception{
  assertThatThrownBy(()->export.render(TO,FROM,owner)).isInstanceOfSatisfying(AdminApiException.class,e->{assertThat(e.status).isEqualTo(400);assertThat(e.fieldErrors).containsKey("range");});
  assertThatThrownBy(()->export.render(FROM,FROM.plusDays(366),owner)).isInstanceOfSatisfying(AdminApiException.class,e->{assertThat(e.status).isEqualTo(400);assertThat(e.fieldErrors).containsKey("range");});
  assertThat(export.render(FROM,FROM.plusDays(365),owner)).isNotEmpty();
  assertThatThrownBy(()->export.render(FROM,TO,staff)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(403));
 }
 @Test void apiSendsAttachmentWithNoStoreAndRejectsStaffAndBadDates()throws Exception{
  var a=new AdminHttpClient(port);a.login("owner@catalogue.test");
  var r=a.download("/api/v1/admin/orders/sales-export?from=2026-11-01&to=2026-11-30");
  assertThat(r.statusCode()).isEqualTo(200);assertThat(r.headers().firstValue("cache-control").orElse("")).contains("no-store");
  assertThat(r.headers().firstValue("content-disposition").orElse("")).contains("me-may-sach-da-ban-20261101-20261130.xlsx");
  assertThat(r.headers().firstValue("content-type").orElse("")).contains("spreadsheetml.sheet");
  assertThat(a.send("GET","/api/v1/admin/orders/sales-export?from=bad&to=2026-11-30",null,false).statusCode()).isEqualTo(400);
  assertThat(a.send("GET","/api/v1/admin/orders/sales-export?to=2026-11-30",null,false).statusCode()).isEqualTo(400);
  a.login("staff@catalogue.test");assertThat(a.send("GET","/api/v1/admin/orders/sales-export?from=2026-11-01&to=2026-11-30",null,false).statusCode()).isEqualTo(403);
 }
}
