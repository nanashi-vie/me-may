package vn.memay.order;
import org.apache.poi.ss.usermodel.Sheet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.catalogue.BookImportException;
import vn.memay.catalogue.BookImportGate;
import vn.memay.order.OrderExcelExport.ExportFilter;
import vn.memay.support.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderExcelExportTest.*;
import static vn.memay.order.OrderImportPlannerTest.add;
class OrderImportServiceTest extends OrderTestSupport {
 @Autowired OrderExcelExport export;@Autowired OrderImportService imports;@Autowired OrderDraftService drafts;@Autowired OrderKeepService keeps;@Value("${local.server.port}") int port;
 long line(long order,String title,long price,long qty){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"MANUAL",null,title,price,qty,250L,null,null,DAY.toString(),"L",null),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 long catalogLine(long order,String bookId,long qty){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"CATALOG",bookId,null,10000L,qty,null,null,null,DAY.toString(),null,null),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 String code(long order){return jdbc.queryForObject("select order_code from orders where id=?",String.class,order);}
 String bookCode(String id){return jdbc.queryForObject("select book_code from book_copy where id=?",String.class,Long.parseLong(id));}
 byte[] exported(){return export.render(new ExportFilter(FROM,TO,null,ALL),owner);}
 static byte[] edit(byte[] file,Consumer<Sheet> change){return OrderImportReaderTest.edit(file,wb->change.accept(wb.getSheet(OrderExcelFormat.MAIN)));}
 OrderImportDtos.Result confirm(byte[] file){return imports.confirm(owner,file,imports.preview(owner,file).fingerprint());}
 List<String> titles(long order){return jdbc.queryForList("select title_snapshot||' x'||quantity||' @'||unit_price_vnd from order_items where order_id=? order by id",String.class,order);}
 long reserved(String bookId){return jdbc.queryForObject("select coalesce(sum(quantity),0) from order_reservation where book_copy_id=? and state='ACTIVE'",Long.class,Long.parseLong(bookId));}
 void keep(long order){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  jdbc.update("update orders set fulfillment_type='KEEP' where id=?",order);
  keeps.keep(order,new OrderDtos.KeepRequest(v,UUID.randomUUID(),true,"Owner exception"),owner);
 }
 @Test void confirmAppliesAllKindsAndNotes(){
  long o=draft();line(o,"Alpha",1000,1);line(o,"Beta",2000,1);line(o,"Gamma",3000,1);
  var file=edit(exported(),s->{s.getRow(1).getCell(11).setCellValue(3);s.removeRow(s.getRow(2));add(s,10,code(o),null,"Outside","Lô 2","Picture book",1,60000,300);});
  var result=confirm(file);
  assertThat(result.orders()).isEqualTo(1);assertThat(result.added()).isEqualTo(1);assertThat(result.updated()).isEqualTo(1);assertThat(result.removed()).isEqualTo(1);
  assertThat(result.links()).singleElement().satisfies(l->assertThat(l.orderCode()).isEqualTo(code(o)));
  assertThat(titles(o)).containsExactly("Alpha x3 @1000","Gamma x1 @3000","Outside x1 @60000");
  assertThat(jdbc.queryForObject("select lot_label from order_items where order_id=? and title_snapshot='Outside'",String.class,o)).isEqualTo("Lô 2");
  assertThat(jdbc.queryForList("select operation from order_action_notes where order_id=? order by id",String.class,o)).contains("ITEM_REMOVE","RECONCILE_IMPORT");
  assertThat(jdbc.queryForObject("select reason from order_action_notes where order_id=? and operation='RECONCILE_IMPORT'",String.class,o)).startsWith("Nhập đối chiếu Excel · file xuất ");
 }
 @Test void keepingOrderStockFollowsChanges(){
  var web=ready();jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();catalogLine(o,web.id(),2);keep(o);assertThat(reserved(web.id())).isEqualTo(2);
  confirm(edit(exported(),s->s.getRow(1).getCell(11).setCellValue(1)));
  assertThat(reserved(web.id())).isEqualTo(1);
  assertThat(jdbc.queryForList("select operation from order_action_notes where order_id=?",String.class,o)).contains("ITEM_QUANTITY_REDUCED");
 }
 @Test void removesOnlyTheExportedDuplicateLine(){
  var web=ready();jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();long first=catalogLine(o,web.id(),1);long second=catalogLine(o,web.id(),1);keep(o);
  confirm(edit(exported(),s->s.removeRow(s.getRow(2))));
  assertThat(jdbc.queryForList("select id from order_items where order_id=?",Long.class,o)).containsExactly(first);
  assertThat(reserved(web.id())).isEqualTo(1);assertThat(second).isNotEqualTo(first);
 }
 @Test void reduceThenAddWithTightStock(){
  var web=ready();jdbc.update("update book_variant set stock=1 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();catalogLine(o,web.id(),1);keep(o);
  confirm(edit(exported(),s->{s.removeRow(s.getRow(1));add(s,5,code(o),bookCode(web.id()),null,null,null,1,9000,null);}));
  assertThat(titles(o)).singleElement().asString().endsWith(" x1 @9000");assertThat(reserved(web.id())).isEqualTo(1);
 }
 @Test void moveBookBetweenOrdersWithTightStock(){
  var web=ready();jdbc.update("update book_variant set stock=1 where book_copy_id=?",Long.parseLong(web.id()));
  long b=draft();jdbc.update("update orders set customer_name_snapshot='Trang' where id=?",b);catalogLine(b,web.id(),1);keep(b);
  long a=draft();jdbc.update("update orders set customer_name_snapshot='An' where id=?",a);line(a,"Alpha",1000,1);keep(a);
  confirm(edit(exported(),s->{
   for(int r=1;r<=s.getLastRowNum();r++)if(s.getRow(r)!=null&&code(b).equals(s.getRow(r).getCell(4).getStringCellValue())){s.removeRow(s.getRow(r));break;}
   add(s,10,code(a),bookCode(web.id()),null,null,null,1,9000,null);}));
  assertThat(titles(b)).isEmpty();assertThat(titles(a)).hasSize(2);assertThat(reserved(web.id())).isEqualTo(1);
 }
 @Test void decreaseBeforeIncreaseOfTheSameBook(){
  var web=ready();jdbc.update("update book_variant set stock=3 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();long first=catalogLine(o,web.id(),1);long second=catalogLine(o,web.id(),2);keep(o);
  confirm(edit(exported(),s->{s.getRow(1).getCell(11).setCellValue(2);s.getRow(2).getCell(11).setCellValue(1);}));
  assertThat(jdbc.queryForObject("select quantity from order_items where id=?",Long.class,first)).isEqualTo(2);
  assertThat(jdbc.queryForObject("select quantity from order_items where id=?",Long.class,second)).isEqualTo(1);
  assertThat(reserved(web.id())).isEqualTo(3);
 }
 @Test void failureRollsBackEverything(){
  var web=ready();jdbc.update("update book_variant set stock=1 where book_copy_id=?",Long.parseLong(web.id()));
  long a=draft();line(a,"Alpha",1000,1);long b=draft();catalogLine(b,web.id(),1);keep(b);
  var file=edit(exported(),s->{s.getRow(1).getCell(11).setCellValue(4);add(s,10,code(b),bookCode(web.id()),null,null,null,1,1000,null);});
  var before=List.of(titles(a),titles(b));
  assertThatThrownBy(()->confirm(file)).isInstanceOfSatisfying(BookImportException.class,e->{assertThat(e.status).isEqualTo(422);assertThat(e.issues.getFirst().row()).isEqualTo(11);assertThat(e.issues.getFirst().message()).isEqualTo("Không đủ tồn kho cho sách này.");});
  assertThat(List.of(titles(a),titles(b))).isEqualTo(before);
  assertThat(jdbc.queryForObject("select count(*) from order_action_notes where operation='RECONCILE_IMPORT'",Long.class)).isZero();
 }
 @Test void secondConfirmSameFileIsAlreadyImported(){
  long o=draft();line(o,"Alpha",1000,1);
  var file=edit(exported(),s->add(s,5,code(o),null,"Added",null,null,1,500,100));
  confirm(file);
  var again=imports.preview(owner,file);assertThat(again.alreadyImported()).isTrue();assertThat(again.fingerprint()).isNull();
  assertThatThrownBy(()->imports.confirm(owner,file,"x")).isInstanceOfSatisfying(BookImportException.class,e->{assertThat(e.status).isEqualTo(409);assertThat(e.error).isEqualTo("already_imported");});
  assertThat(titles(o)).containsExactly("Alpha x1 @1000","Added x1 @500");
 }
 @Test void concurrentConfirmWritesOnce()throws Exception{
  long o=draft();line(o,"Alpha",1000,1);
  var file=edit(exported(),s->add(s,5,code(o),null,"Added",null,null,1,500,100));String fp=imports.preview(owner,file).fingerprint();
  var pool=Executors.newFixedThreadPool(2);var start=new CountDownLatch(1);
  Callable<Boolean> task=()->{start.await();try{imports.confirm(owner,file,fp);return true;}catch(BookImportException|BookImportGate.Limited e){return false;}};
  var f1=pool.submit(task);var f2=pool.submit(task);start.countDown();
  assertThat(List.of(f1.get(30,TimeUnit.SECONDS),f2.get(30,TimeUnit.SECONDS))).containsExactlyInAnyOrder(true,false);pool.shutdown();
  assertThat(titles(o)).containsExactly("Alpha x1 @1000","Added x1 @500");
 }
 @Test void fingerprintMismatch409(){
  long o=draft();line(o,"Alpha",1000,1);
  var file=edit(exported(),s->s.getRow(1).getCell(11).setCellValue(2));
  assertThatThrownBy(()->imports.confirm(owner,file,"deadbeef")).isInstanceOfSatisfying(BookImportException.class,e->{assertThat(e.status).isEqualTo(409);assertThat(e.error).isEqualTo("fingerprint_mismatch");});
  assertThat(titles(o)).containsExactly("Alpha x1 @1000");
 }
 @Test void apiOwnerOnlyNoStoreAndBadRequests()throws Exception{
  long o=draft();line(o,"Alpha",1000,1);var file=edit(exported(),s->s.getRow(1).getCell(11).setCellValue(2));
  var a=new AdminHttpClient(port);a.login("owner@catalogue.test");
  var preview=a.multipart("/api/v1/admin/orders/reconcile-import/preview","don.xlsx",file,Map.of(),true);
  assertThat(preview.statusCode()).isEqualTo(200);assertThat(preview.headers().firstValue("cache-control").orElse("")).contains("no-store");
  String fp=AdminHttpClient.tree(preview).path("fingerprint").asString();assertThat(fp).isNotBlank();
  var ok=a.multipart("/api/v1/admin/orders/reconcile-import/confirm","don.xlsx",file,Map.of("fingerprint",fp),true);
  assertThat(ok.statusCode()).isEqualTo(200);assertThat(AdminHttpClient.tree(ok).path("updated").asInt()).isEqualTo(1);
  var bad=a.multipart("/api/v1/admin/orders/reconcile-import/preview","don.xlsx","nope".getBytes(),Map.of(),true);
  assertThat(bad.statusCode()).isEqualTo(422);assertThat(AdminHttpClient.tree(bad).path("issues").get(0).path("message").asString()).isNotBlank();
  assertThat(a.parts("/api/v1/admin/orders/reconcile-import/confirm",List.of(new AdminHttpClient.Part("fingerprint",null,"text/plain",fp.getBytes())),true).statusCode()).isEqualTo(400);
  a.login("staff@catalogue.test");
  assertThat(a.multipart("/api/v1/admin/orders/reconcile-import/preview","don.xlsx",file,Map.of(),true).statusCode()).isEqualTo(403);
  assertThat(a.multipart("/api/v1/admin/orders/reconcile-import/confirm","don.xlsx",file,Map.of("fingerprint",fp),true).statusCode()).isEqualTo(403);
 }
}
