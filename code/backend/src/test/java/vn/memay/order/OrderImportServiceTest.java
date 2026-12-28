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
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"MANUAL",null,title,price,qty,250L,null,null,DAY.toString(),"L","PICTURE_BOOK"),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 long catalogLine(long order,String bookId,long qty){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"CATALOG",bookId,null,10000L,qty,null,null,null,DAY.toString(),"L",null),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 String code(long order){return jdbc.queryForObject("select order_code from orders where id=?",String.class,order);}
 String bookCode(String id){return jdbc.queryForObject("select book_code from book_copy where id=?",String.class,Long.parseLong(id));}
 byte[] exported(){return export.render(new ExportFilter(FROM,TO,null,ALL),owner);}
 static byte[] edit(byte[] file,Consumer<Sheet> change){return OrderSheetReaderTest.edit(file,wb->change.accept(wb.getSheet(OrderExcelFormat.MAIN)));}
 OrderImportDtos.Result confirm(byte[] file,Object... removed){return confirm(file,Arrays.stream(removed).map(i->(Long)i).toList(),List.of());}
 OrderImportDtos.Result confirm(byte[] file,List<Long> remove,List<Integer> add){return imports.confirm(owner,file,imports.preview(owner,file).fingerprint(),remove,add);}
 private void rejected(int status,String error,org.assertj.core.api.ThrowableAssert.ThrowingCallable call){assertThatThrownBy(call).isInstanceOfSatisfying(BookImportException.class,e->{assertThat(e.status).isEqualTo(status);assertThat(e.error).isEqualTo(error);});}
 private Map<String,Object> itemRow(long id){return jdbc.queryForMap("select * from order_items where id=?",id);}
 List<String> titles(long order){return jdbc.queryForList("select title_snapshot||' x'||quantity||' @'||unit_price_vnd from order_items where order_id=? order by id",String.class,order);}
 long reserved(String bookId){return jdbc.queryForObject("select coalesce(sum(quantity),0) from order_reservation where book_copy_id=? and state='ACTIVE'",Long.class,Long.parseLong(bookId));}
 void keep(long order){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  jdbc.update("update orders set fulfillment_type='KEEP' where id=?",order);
  keeps.keep(order,new OrderDtos.KeepRequest(v,UUID.randomUUID(),true,"Owner exception"),owner);
 }
 @org.junit.jupiter.api.BeforeEach void knownLots(){lots("Lô 2","Lô 3","Lô 5","Lô A","Lô A2","Lô B");}
 @Test void websiteLotSurvivesOtherEditsAndImportsOnce(){
  var web=ready();long o=draft();long id=catalogLine(o,web.id(),1);jdbc.update("update order_items set lot_label='Lô 3' where id=?",id);
  confirm(edit(exported(),s->s.getRow(1).getCell(8).setCellValue(DAY.minusDays(2))));
  assertThat(itemRow(id)).containsEntry("lot_label","Lô 3").containsEntry("sold_on",java.sql.Date.valueOf(DAY.minusDays(2)));
  var file=edit(exported(),s->s.getRow(1).getCell(7).setCellValue("Lô 5"));confirm(file);
  assertThat(itemRow(id)).containsEntry("lot_label","Lô 5");
  assertThat(imports.preview(owner,file).orders()).isEmpty();assertThat(imports.preview(owner,exported()).orders()).isEmpty();
 }
 @Test void confirmAppliesAllKindsAndNotes(){
  long o=draft();line(o,"Alpha",1000,1);long beta=line(o,"Beta",2000,1);line(o,"Gamma",3000,1);
  var file=edit(exported(),s->{s.getRow(1).getCell(11).setCellValue(3);s.removeRow(s.getRow(2));add(s,10,code(o),null,"Outside","Lô 2","Picture book",1,60000,300);});
  var result=confirm(file,beta);
  assertThat(result.orders()).isEqualTo(1);assertThat(result.added()).isEqualTo(1);assertThat(result.updated()).isEqualTo(1);assertThat(result.removed()).isEqualTo(1);
  assertThat(result.links()).singleElement().satisfies(l->assertThat(l.orderCode()).isEqualTo(code(o)));
  assertThat(titles(o)).containsExactly("Alpha x3 @1000","Gamma x1 @3000","Outside x1 @60000");
  assertThat(jdbc.queryForObject("select lot_label from order_items where order_id=? and title_snapshot='Outside'",String.class,o)).isEqualTo("Lô 2");
  assertThat(jdbc.queryForList("select operation from order_action_notes where order_id=? order by id",String.class,o)).contains("ITEM_REMOVE","RECONCILE_IMPORT");
  assertThat(jdbc.queryForObject("select reason from order_action_notes where order_id=? and operation='RECONCILE_IMPORT'",String.class,o)).matches("Nhập Excel theo mã đơn · \\d\\d/\\d\\d \\d\\d:\\d\\d");
 }
 @Test void keepingOrderStockFollowsChanges(){
  var web=ready();jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();catalogLine(o,web.id(),2);keep(o);assertThat(reserved(web.id())).isEqualTo(2);
  confirm(edit(exported(),s->s.getRow(1).getCell(11).setCellValue(1)));
  assertThat(reserved(web.id())).isEqualTo(1);
  assertThat(jdbc.queryForList("select operation from order_action_notes where order_id=?",String.class,o)).contains("ITEM_QUANTITY_REDUCED");
 }
 @Test void removesOnlyTheTickedDuplicateLine(){
  var web=ready();jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();long first=catalogLine(o,web.id(),1);long second=catalogLine(o,web.id(),1);keep(o);
  confirm(edit(exported(),s->s.removeRow(s.getRow(2))),second);
  assertThat(jdbc.queryForList("select id from order_items where order_id=?",Long.class,o)).containsExactly(first);
  assertThat(reserved(web.id())).isEqualTo(1);
 }
 @Test void removeThenAddWithTightStock(){
  var web=ready();jdbc.update("update book_variant set stock=1 where book_copy_id=?",Long.parseLong(web.id()));
  long a=draft();long gone=catalogLine(a,web.id(),1);line(a,"Alpha",1000,1);keep(a);long b=draft();line(b,"Beta",1000,1);keep(b);
  confirm(edit(exported(),s->{for(int r=1;r<=3;r++)if(Long.toString(gone).equals(s.getRow(r).getCell(0).getStringCellValue())){s.removeRow(s.getRow(r));break;}add(s,9,code(b),bookCode(web.id()),null,"L",null,1,9000,null);}),gone);
  assertThat(titles(a)).containsExactly("Alpha x1 @1000");assertThat(titles(b)).hasSize(2);assertThat(reserved(web.id())).isEqualTo(1);
 }
 @Test void moveBookBetweenOrdersWithTightStock(){
  var web=ready();jdbc.update("update book_variant set stock=1 where book_copy_id=?",Long.parseLong(web.id()));
  long b=draft();jdbc.update("update orders set customer_name_snapshot='Trang' where id=?",b);long moved=catalogLine(b,web.id(),1);line(b,"Beta",1000,1);keep(b);
  long a=draft();jdbc.update("update orders set customer_name_snapshot='An' where id=?",a);line(a,"Alpha",1000,1);keep(a);
  confirm(edit(exported(),s->{
   for(int r=1;r<=s.getLastRowNum();r++)if(s.getRow(r)!=null&&Long.toString(moved).equals(s.getRow(r).getCell(0).getStringCellValue())){s.removeRow(s.getRow(r));break;}
   add(s,10,code(a),bookCode(web.id()),null,"L",null,1,9000,null);}),moved);
  assertThat(titles(b)).containsExactly("Beta x1 @1000");assertThat(titles(a)).hasSize(2);assertThat(reserved(web.id())).isEqualTo(1);
 }
 @Test void decreaseBeforeIncreaseOfTheSameBook(){
  var web=ready();jdbc.update("update book_variant set stock=3 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();long first=catalogLine(o,web.id(),1);long second=catalogLine(o,web.id(),2);keep(o);
  confirm(edit(exported(),s->{s.getRow(1).getCell(11).setCellValue(2);s.getRow(2).getCell(11).setCellValue(1);}));
  assertThat(jdbc.queryForObject("select quantity from order_items where id=?",Long.class,first)).isEqualTo(2);
  assertThat(jdbc.queryForObject("select quantity from order_items where id=?",Long.class,second)).isEqualTo(1);
  assertThat(reserved(web.id())).isEqualTo(3);
 }
 @Test void draftShortageNamesTheOrder(){
  var web=ready();jdbc.update("update book_variant set stock=1 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();catalogLine(o,web.id(),1);line(o,"Alpha",1000,1);
  jdbc.update("update book_variant set stock=0 where book_copy_id=?",Long.parseLong(web.id()));
  confirm(edit(exported(),s->{for(int r=1;r<=s.getLastRowNum();r++)if("Alpha".equals(s.getRow(r).getCell(10).getStringCellValue()))s.getRow(r).getCell(8).setCellValue(DAY.minusDays(1));}));
  assertThat(orders.require(o,false).items()).filteredOn(i->i.bookCopyId()==null).extracting(OrderDtos.OrderItem::soldOn).containsExactly(DAY.minusDays(1));
  var file=edit(exported(),s->{for(int r=1;r<=s.getLastRowNum();r++)if(!"Alpha".equals(s.getRow(r).getCell(10).getStringCellValue()))s.getRow(r).getCell(11).setCellValue(2);});
  assertThatThrownBy(()->confirm(file)).isInstanceOfSatisfying(BookImportException.class,e->assertThat(e.issues.getFirst().message()).contains(code(o)));
 }
 @Test void failureRollsBackEverything(){
  var web=ready();jdbc.update("update book_variant set stock=1 where book_copy_id=?",Long.parseLong(web.id()));
  long a=draft();line(a,"Alpha",1000,1);long b=draft();catalogLine(b,web.id(),1);keep(b);
  var file=edit(exported(),s->{s.getRow(1).getCell(11).setCellValue(4);add(s,10,code(b),bookCode(web.id()),null,"L",null,1,1000,null);});
  var before=List.of(titles(a),titles(b));
  assertThatThrownBy(()->confirm(file)).isInstanceOfSatisfying(BookImportException.class,e->{assertThat(e.status).isEqualTo(422);assertThat(e.issues.getFirst().row()).isEqualTo(11);assertThat(e.issues.getFirst().message()).startsWith("Không đủ tồn kho cho sách này trong đơn DH-");});
  assertThat(List.of(titles(a),titles(b))).isEqualTo(before);
  assertThat(jdbc.queryForObject("select count(*) from order_action_notes where operation='RECONCILE_IMPORT'",Long.class)).isZero();
 }
 @Test void sameFileTwiceThenEditedAgain(){
  long o=draft();line(o,"Alpha",1000,1);
  var file=edit(exported(),s->{s.getRow(1).getCell(12).setCellValue(900);add(s,5,code(o),null,"Added","L",null,1,500,100);});
  confirm(file);
  assertThat(imports.preview(owner,file).orders()).isEmpty();rejected(400,"nothing_to_import",()->confirm(file));
  assertThat(titles(o)).containsExactly("Alpha x1 @900","Added x1 @500");
  confirm(edit(file,s->s.getRow(5).getCell(12).setCellValue(700)));
  assertThat(titles(o)).containsExactly("Alpha x1 @900","Added x1 @700");
 }
 @Test void revertOnWebThenReimportAppliesAgain(){
  long o=draft();long a=line(o,"Alpha",1000,1);var file=edit(exported(),s->s.getRow(1).getCell(12).setCellValue(900));confirm(file);
  drafts.updateItem(o,a,new OrderDtos.ItemRequest(orders.require(o,false).version(),UUID.randomUUID(),null,null,"Alpha",1000L,1L,250L,null,null,null,"L","PICTURE_BOOK"),owner);
  confirm(file);assertThat(titles(o)).containsExactly("Alpha x1 @900");
 }
 @Test void dateOnlyEditKeepsStockMoneyAndChecks(){
  var web=ready();jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();long a=catalogLine(o,web.id(),2);long b=line(o,"Beta",1000,1);keep(o);
  jdbc.update("update order_items set checked_at=current_timestamp,checked_by=? where order_id=?",owner.getId(),o);jdbc.update("update orders set cod_needs_review=false where id=?",o);
  var before=Map.of(a,itemRow(a),b,itemRow(b));
  var r=confirm(edit(exported(),s->{s.getRow(1).getCell(8).setCellValue(DAY.minusDays(2));s.getRow(2).getCell(8).setCellValue(DAY.minusDays(3));}));
  assertThat(r.updated()).isEqualTo(2);assertThat(r.added()+r.removed()).isZero();
  for(long id:List.of(a,b)){var now=new HashMap<>(itemRow(id));assertThat(now.remove("sold_on").toString()).isEqualTo(DAY.minusDays(id==a?2:3).toString());var old=new HashMap<>(before.get(id));old.remove("sold_on");assertThat(now).isEqualTo(old);}
  assertThat(reserved(web.id())).isEqualTo(2);assertThat(jdbc.queryForObject("select cod_needs_review from orders where id=?",Boolean.class,o)).isFalse();
 }
 @Test void dateOnlyEditWorksWhenTitleEqualsCatalogueBook(){
  var web=ready();long o=draft();long a=line(o,"Alpha",1000,1);keep(o);jdbc.update("update book_copy set title='Alpha' where id=?",Long.parseLong(web.id()));
  confirm(edit(exported(),s->s.getRow(1).getCell(8).setCellValue(DAY.minusDays(2))));
  assertThat(itemRow(a)).containsEntry("source_type","MANUAL").containsEntry("sold_on",java.sql.Date.valueOf(DAY.minusDays(2)));
 }
 @Test void renameAndAddWithCatalogueTitleAreConfirmedByTheOwnerReview(){
  var web=ready();jdbc.update("update book_copy set title='Alpha' where id=?",Long.parseLong(web.id()));long o=draft();line(o,"Beta",1000,1);
  confirm(edit(exported(),s->{s.getRow(1).getCell(10).setCellValue("Alpha");add(s,5,code(o),null,"ALPHA","L",null,1,500,100);}));
  assertThat(titles(o)).containsExactly("Alpha x1 @1000","ALPHA x1 @500");
 }
 @Test void everyColumnIsWritten(){
  long o=draft();long a=line(o,"Alpha",1000,1);
  confirm(edit(exported(),s->{var r=s.getRow(1);r.getCell(7).setCellValue("Lô 2");r.getCell(9).setCellValue("Picture book");r.getCell(10).setCellValue("Alpha 2");r.getCell(13).setCellValue(260);}));
  var i=orders.require(o,false).items().getFirst();assertThat(i.id()).isEqualTo(Long.toString(a));assertThat(i.lotLabel()).isEqualTo("Lô 2");assertThat(i.categoryCode()).isEqualTo("PICTURE_BOOK");assertThat(i.titleSnapshot()).isEqualTo("Alpha 2");assertThat(i.unitWeightGrams()).isEqualTo(260);assertThat(i.soldOn()).isEqualTo(DAY);
 }
 @Test void extrasStayUnlessTicked(){
  var web=ready();jdbc.update("update book_variant set stock=5 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();line(o,"Alpha",1000,1);long extra=catalogLine(o,web.id(),1);keep(o);
  confirm(edit(exported(),s->{s.getRow(1).getCell(12).setCellValue(900);s.removeRow(s.getRow(2));}));
  assertThat(titles(o)).hasSize(2);assertThat(reserved(web.id())).isEqualTo(1);
  var r=confirm(edit(exported(),s->s.removeRow(s.getRow(2))),extra);
  assertThat(r.removed()).isEqualTo(1);assertThat(titles(o)).containsExactly("Alpha x1 @900");assertThat(reserved(web.id())).isZero();
 }
 @Test void optionalAddNeedsTick(){
  long o=draft();line(o,"World History atlas",1000,1);
  var file=edit(exported(),s->{s.getRow(1).getCell(12).setCellValue(900);add(s,5,code(o),null,"History atlas two","L",null,1,500,100);s.getRow(5).getCell(10).setCellValue("History atlas");});
  // The exported line keeps its Mã dòng, so the near title is compared with leftover lines only.
  assertThat(imports.preview(owner,file).orders().getFirst().changes()).filteredOn(c->c.kind()==OrderImportDtos.Kind.ADD).allMatch(c->!c.optional());
  var near=OrderSheetReaderTest.file("S",0,List.of("Mã đơn","Tên sách","Giá bán","Trọng lượng","Lô hàng","Thể loại"),new Object[]{code(o),"History atlas",500,100,"L","Picture book"});
  rejected(400,"nothing_to_import",()->confirm(near));assertThat(titles(o)).hasSize(1);
  confirm(near,List.of(),List.of(2));assertThat(titles(o)).containsExactly("World History atlas x1 @1000","History atlas x1 @500");
 }
 @Test void selectionOutsidePreviewIs400(){
  long o=draft();long a=line(o,"Alpha",1000,1);long other=draft();long foreign=line(other,"Beta",1000,1);
  var file=OrderSheetReaderTest.file("S",0,List.of("Mã đơn","Tên sách","Giá bán"),new Object[]{code(o),"Alpha",5});
  for(long id:List.of(a,foreign))rejected(400,"invalid_selection",()->confirm(file,List.of(id),List.of()));
  rejected(400,"invalid_selection",()->confirm(file,List.of(),List.of(2)));assertThat(titles(o)).containsExactly("Alpha x1 @1000");assertThat(titles(other)).hasSize(1);
 }
 @Test void badRowDoesNotBlockOthers(){
  long o=draft();line(o,"Alpha",1000,1);line(o,"Beta",1000,1);
  var r=confirm(edit(exported(),s->{s.getRow(1).getCell(12).setCellValue("abc");s.getRow(2).getCell(12).setCellValue(7);add(s,6,"DH-999999",null,"X","L",null,1,1,1);}));
  assertThat(r.updated()).isEqualTo(1);assertThat(titles(o)).containsExactly("Alpha x1 @1000","Beta x1 @7");
 }
 @Test void webChangeBetweenPreviewAndConfirmIs409(){
  long o=draft();line(o,"Alpha",1000,1);var file=edit(exported(),s->s.getRow(1).getCell(12).setCellValue(900));String fp=imports.preview(owner,file).fingerprint();line(o,"Late",1,1);
  assertThatThrownBy(()->imports.confirm(owner,file,fp,List.of(),List.of())).isInstanceOfSatisfying(BookImportException.class,e->{assertThat(e.status).isEqualTo(409);assertThat(e.error).isEqualTo("fingerprint_mismatch");assertThat(e.issues.getFirst().message()).isEqualTo("Đơn hoặc file vừa thay đổi. Kiểm tra lại trước khi nhập.");});
  assertThat(titles(o)).contains("Alpha x1 @1000");
 }
 @Test void concurrentConfirmWritesOnce()throws Exception{
  long o=draft();line(o,"Alpha",1000,1);
  var file=edit(exported(),s->add(s,5,code(o),null,"Added","L",null,1,500,100));String fp=imports.preview(owner,file).fingerprint();
  var pool=Executors.newFixedThreadPool(2);var start=new CountDownLatch(1);
  Callable<Boolean> task=()->{start.await();try{imports.confirm(owner,file,fp,List.of(),List.of());return true;}catch(BookImportException|BookImportGate.Limited e){return false;}};
  var f1=pool.submit(task);var f2=pool.submit(task);start.countDown();
  assertThat(List.of(f1.get(30,TimeUnit.SECONDS),f2.get(30,TimeUnit.SECONDS))).containsExactlyInAnyOrder(true,false);pool.shutdown();
  assertThat(titles(o)).containsExactly("Alpha x1 @1000","Added x1 @500");
 }
 @Test void manyTicksFitInOneRequest()throws Exception{
  long o=draft();line(o,"Alpha",1000,1);var ids=new ArrayList<Long>();for(int i=0;i<60;i++)ids.add(line(o,"Extra "+i,1000,1));
  var file=edit(exported(),s->{for(int r=2;r<=61;r++)s.removeRow(s.getRow(r));});var a=new AdminHttpClient(port);a.login(owner.getEmail());
  var ok=a.multipart("/api/v1/admin/orders/reconcile-import/confirm","don.xlsx",file,Map.of("fingerprint",imports.preview(owner,file).fingerprint(),"removeItemIds",ids.stream().map(String::valueOf).collect(java.util.stream.Collectors.joining(","))),true);
  assertThat(ok.statusCode()).isEqualTo(200);assertThat(AdminHttpClient.tree(ok).path("removed").asInt()).isEqualTo(60);
 }
 @Test void apiOwnerOnlyNoStoreAndBadRequests()throws Exception{
  long o=draft();line(o,"Alpha",1000,1);long beta=line(o,"Beta",1000,1);long gamma=line(o,"Gamma",1000,1);var file=edit(exported(),s->{s.getRow(1).getCell(11).setCellValue(2);s.removeRow(s.getRow(2));s.removeRow(s.getRow(3));});
  var a=new AdminHttpClient(port);a.login("owner@catalogue.test");
  var preview=a.multipart("/api/v1/admin/orders/reconcile-import/preview","don.xlsx",file,Map.of(),true);
  assertThat(preview.statusCode()).isEqualTo(200);assertThat(preview.headers().firstValue("cache-control").orElse("")).contains("no-store");
  String fp=AdminHttpClient.tree(preview).path("fingerprint").asString();assertThat(fp).isNotBlank();
  assertThat(a.multipart("/api/v1/admin/orders/reconcile-import/confirm","don.xlsx",file,Map.of("fingerprint",fp,"removeItemIds","abc"),true).statusCode()).isEqualTo(400);
  var ok=a.parts("/api/v1/admin/orders/reconcile-import/confirm",List.of(new AdminHttpClient.Part("file","don.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",file),new AdminHttpClient.Part("fingerprint",null,"text/plain",fp.getBytes()),new AdminHttpClient.Part("removeItemIds",null,"text/plain",Long.toString(beta).getBytes()),new AdminHttpClient.Part("removeItemIds",null,"text/plain",Long.toString(gamma).getBytes())),true);
  assertThat(ok.statusCode()).isEqualTo(200);assertThat(AdminHttpClient.tree(ok).path("updated").asInt()).isEqualTo(1);assertThat(AdminHttpClient.tree(ok).path("removed").asInt()).isEqualTo(2);
  var bad=a.multipart("/api/v1/admin/orders/reconcile-import/preview","don.xlsx","nope".getBytes(),Map.of(),true);
  assertThat(bad.statusCode()).isEqualTo(422);assertThat(AdminHttpClient.tree(bad).path("issues").get(0).path("message").asString()).isNotBlank();
  assertThat(a.parts("/api/v1/admin/orders/reconcile-import/confirm",List.of(new AdminHttpClient.Part("fingerprint",null,"text/plain",fp.getBytes())),true).statusCode()).isEqualTo(400);
  a.login("staff@catalogue.test");
  assertThat(a.multipart("/api/v1/admin/orders/reconcile-import/preview","don.xlsx",file,Map.of(),true).statusCode()).isEqualTo(403);
  assertThat(a.multipart("/api/v1/admin/orders/reconcile-import/confirm","don.xlsx",file,Map.of("fingerprint",fp),true).statusCode()).isEqualTo(403);
 }
 @Autowired OrderLotService lotList;
 @Test void aLotMergedAfterThePreviewAsksToCheckAgain(){
  long o=draft();long a=line(o,"Alpha",1000,1);
  var file=edit(exported(),s->s.getRow(1).getCell(7).setCellValue("Lô A"));String fp=imports.preview(owner,file).fingerprint();
  lotList.delete(jdbc.queryForObject("select id from order_lot where name='Lô A'",Long.class),0L,jdbc.queryForObject("select id::text from order_lot where name='Lô B'",String.class),owner);
  rejected(409,"fingerprint_mismatch",()->imports.confirm(owner,file,fp,List.of(),List.of()));
  assertThat(itemRow(a)).containsEntry("lot_label","L");
 }
 @Test void completedOrderUpdatesLotAndSoldOnOnly(){
  var web=ready();jdbc.update("update book_variant set stock=4 where book_copy_id=?",Long.parseLong(web.id()));
  long o=draft();long manualId=line(o,"Alpha",1000,1);long catalogId=catalogLine(o,web.id(),2);
  jdbc.update("update order_items set unit_weight_grams=null where id=?",manualId);
  jdbc.update("update order_items set checked_at=current_timestamp,checked_by=? where order_id=?",owner.getId(),o);
  jdbc.update("update orders set status='COMPLETED',completed_at=current_timestamp,cod_needs_review=false where id=?",o);
  var beforeManual=itemRow(manualId);var beforeCatalog=itemRow(catalogId);
  var completedAt=jdbc.queryForObject("select completed_at from orders where id=?",java.sql.Timestamp.class,o);

  var file=edit(exported(),s->{s.getRow(1).getCell(7).setCellValue("Lô A");s.getRow(1).getCell(8).setCellValue(DAY.minusDays(3));s.getRow(2).getCell(7).setCellValue("Lô B");s.getRow(2).getCell(8).setCellValue(DAY.minusDays(1));});
  var res=confirm(file);
  assertThat(res.orders()).isEqualTo(1);assertThat(res.updated()).isEqualTo(2);assertThat(res.added()+res.removed()).isZero();
  assertThat(jdbc.queryForObject("select status from orders where id=?",String.class,o)).isEqualTo("COMPLETED");
  assertThat(jdbc.queryForObject("select completed_at from orders where id=?",java.sql.Timestamp.class,o)).isEqualTo(completedAt);
  assertThat(jdbc.queryForObject("select cod_needs_review from orders where id=?",Boolean.class,o)).isFalse();
  assertThat(jdbc.queryForObject("select stock from book_variant where book_copy_id=?",Long.class,Long.parseLong(web.id()))).isEqualTo(2);

  for(var entry:List.of(Map.entry(manualId,beforeManual),Map.entry(catalogId,beforeCatalog))){
   var now=new HashMap<>(itemRow(entry.getKey()));var old=new HashMap<>(entry.getValue());
   assertThat(now.remove("lot_label")).isEqualTo(entry.getKey().equals(manualId)?"Lô A":"Lô B");
   assertThat(now.remove("sold_on").toString()).isEqualTo((entry.getKey().equals(manualId)?DAY.minusDays(3):DAY.minusDays(1)).toString());
   old.remove("lot_label");old.remove("sold_on");
   assertThat(now).isEqualTo(old);
  }
  assertThat(jdbc.queryForList("select operation from order_action_notes where order_id=? order by id",String.class,o)).contains("RECONCILE_IMPORT");
  assertThat(imports.preview(owner,file).orders()).isEmpty();
  rejected(400,"nothing_to_import",()->confirm(file));

  // Missing row in file does not trigger removal on COMPLETED, while remaining row updates lot/soldOn.
  var partial=edit(exported(),s->{s.getRow(1).getCell(7).setCellValue("Lô A2");s.removeRow(s.getRow(2));});
  var partialRes=confirm(partial);
  assertThat(partialRes.updated()).isEqualTo(1);assertThat(partialRes.removed()).isZero();
  assertThat(itemRow(manualId)).containsEntry("lot_label","Lô A2");
  assertThat(itemRow(catalogId)).containsEntry("lot_label","Lô B");
 }
 private void setStock(String book,long stock){jdbc.update("update book_variant set stock=? where book_copy_id=?",stock,Long.parseLong(book));}
 private static void row(Sheet s,long item,Consumer<org.apache.poi.ss.usermodel.Row> change){
  for(int r=1;r<=s.getLastRowNum();r++)if(s.getRow(r)!=null&&Long.toString(item).equals(s.getRow(r).getCell(0).getStringCellValue())){change.accept(s.getRow(r));return;}
  throw new AssertionError("No row for line "+item);
 }
 @Test void aShortDraftInTheSameFileDoesNotTakeTheMovedCopy(){
  var web=ready();setStock(web.id(),1);
  long b=draft();long beta=line(b,"Beta",1000,1);catalogLine(b,web.id(),1);
  jdbc.update("delete from order_reservation where order_id=?",b);setStock(web.id(),1); // B lists the book but holds no copy.
  long a=draft();long moved=catalogLine(a,web.id(),1);line(a,"Alpha",1000,1);long c=draft();line(c,"Gamma",1000,1);
  confirm(edit(exported(),s->{row(s,beta,r->r.getCell(12).setCellValue(900));row(s,moved,s::removeRow);add(s,12,code(c),bookCode(web.id()),null,"L",null,1,9000,null);}),moved);
  assertThat(titles(c)).hasSize(2);assertThat(titles(b)).contains("Beta x1 @900");
  assertThat(jdbc.queryForList("select order_id from order_reservation where book_copy_id=? and state='ACTIVE'",Long.class,Long.parseLong(web.id()))).containsExactly(c);
 }
 @Test void aShortDraftStillGetsACopyNobodyElseInTheFileNeeds(){
  var web=ready();setStock(web.id(),1);
  long b=draft();long beta=line(b,"Beta",1000,1);catalogLine(b,web.id(),1);jdbc.update("delete from order_reservation where order_id=?",b);setStock(web.id(),1);
  long a=draft();long gone=catalogLine(a,web.id(),1);line(a,"Alpha",1000,1);
  confirm(edit(exported(),s->{row(s,beta,r->r.getCell(12).setCellValue(900));row(s,gone,s::removeRow);}),gone);
  assertThat(jdbc.queryForList("select order_id from order_reservation where book_copy_id=? and state='ACTIVE'",Long.class,Long.parseLong(web.id()))).containsExactly(b);
  assertThat(jdbc.queryForObject("select stock from book_variant where book_copy_id=?",Long.class,Long.parseLong(web.id()))).isZero();
 }
 /** Another edit locks its books in id order: the import must not sit on a later book while it waits for an earlier one. */
 @Test void waitsForTheFirstBookBeforeHoldingAnyOther()throws Exception{
  var one=ready();var two=ready();String low=Long.parseLong(one.id())<Long.parseLong(two.id())?one.id():two.id(),high=low.equals(one.id())?two.id():one.id();setStock(low,5);setStock(high,5);
  long a=draft();jdbc.update("update orders set customer_name_snapshot='An' where id=?",a);long first=catalogLine(a,high,1);
  long b=draft();jdbc.update("update orders set customer_name_snapshot='Trang' where id=?",b);long second=catalogLine(b,low,1);
  var file=edit(exported(),s->{row(s,first,r->r.getCell(12).setCellValue(900));row(s,second,r->r.getCell(12).setCellValue(900));});String fp=imports.preview(owner,file).fingerprint();
  var pool=Executors.newSingleThreadExecutor();
  try(var other=jdbc.getDataSource().getConnection();var sql=other.createStatement()){
   other.setAutoCommit(false);sql.execute("select id from book_copy where id="+low+" for update");
   var running=pool.submit(()->imports.confirm(owner,file,fp,List.of(),List.of()));
   long until=System.nanoTime()+TimeUnit.SECONDS.toNanos(20);
   while(jdbc.queryForObject("select count(*) from pg_stat_activity where datname=current_database() and wait_event_type='Lock'",Long.class)==0){assertThat(System.nanoTime()).as("the import never waited").isLessThan(until);Thread.sleep(20);}
   assertThatCode(()->sql.execute("select id from book_copy where id="+high+" for update nowait")).doesNotThrowAnyException();
   other.rollback();assertThat(running.get(30,TimeUnit.SECONDS).updated()).isEqualTo(2);
  }finally{pool.shutdown();pool.awaitTermination(30,TimeUnit.SECONDS);}
 }
}
