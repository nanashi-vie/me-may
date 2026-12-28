package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderTestSupport;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;
class OrderLotServiceTest extends OrderTestSupport {
 @Autowired OrderLotService service;
 /** A line of one lot, added at that minute of 1 December. */
 private long line(long order,String lot,long quantity,int minute){long id=manual(order,1000,quantity,100);
  jdbc.update("update order_items set lot_label=?,added_at=cast(? as timestamptz) where id=?",lot,String.format("2026-12-01T00:%02d:00Z",minute),id);return id;}
 private static AdminApiException refused(org.assertj.core.api.ThrowableAssert.ThrowingCallable call){return catchThrowableOfType(AdminApiException.class,call);}
 @Test void createKeepsOneLotPerKey(){
  var a=service.create("  T7 - 2026 ",false,owner);assertThat(a.name()).isEqualTo("T7 - 2026");assertThat(a.books()).isZero();
  assertThat(service.create("t7  - 2026",false,owner).id()).isEqualTo(a.id());
  assertThat(service.create("t7  - 2026",false,owner).name()).isEqualTo("T7 - 2026");
  assertThat(jdbc.queryForObject("select count(*) from audit_event where target_type='ORDER_LOT' and action='LOT_CREATE' and target_id=?",Long.class,Long.parseLong(a.id()))).isEqualTo(1);
 }
 @Test void createAsksAboutANearlyIdenticalName(){
  service.create("T7 - 2026",false,owner);
  assertThatThrownBy(()->service.create("T7-2026",false,owner)).isInstanceOfSatisfying(OrderLotService.SimilarLotException.class,e->{assertThat(e.status).isEqualTo(409);assertThat(e.error).isEqualTo("lot_similar");assertThat(e.similar).isEqualTo("T7 - 2026");});
  assertThat(service.names(true)).doesNotContain("T7-2026");
  assertThat(service.create("T7-2026",true,owner).name()).isEqualTo("T7-2026");
 }
 @Test void createRefusesBlankAndLongNames(){
  for(String bad:new String[]{null,"","   ","x".repeat(61)}){var e=refused(()->service.create(bad,false,owner));assertThat(e.status).isEqualTo(400);assertThat(e.fieldErrors).containsOnlyKeys("name");}
 }
 @Test void namesAreNewestUsedFirstAndAnUnusedLotCountsFromItsCreation(){
  lots("Cũ","Mới","Chưa dùng");jdbc.update("update order_lot set created_at='2026-11-01T00:00:00Z'");jdbc.update("update order_lot set created_at='2026-12-01T00:05:00Z' where name='Chưa dùng'");
  long id=draft();line(id,"Cũ",1,1);line(id,"MỚI",1,9);
  assertThat(service.names(true)).containsExactly("Mới","Chưa dùng","Cũ","L");
  for(int i=0;i<12;i++)lots("Thêm "+i);
  assertThat(service.names(false)).hasSize(10);assertThat(service.names(true)).hasSize(16);
 }
 @Test void listCountsCopiesOfEveryOrderIncludingCancelledAndTrashed(){
  lots("T7 - 2026");long open=draft(),cancelled=draft(),trashed=draft();
  jdbc.update("update orders set status='CANCELLED' where id=?",cancelled);jdbc.update("update orders set deleted_at=now() where id=?",trashed);
  line(open,"T7 - 2026",2,1);line(cancelled,"t7  - 2026",3,2);line(trashed,"T7 - 2026",4,3);
  var rows=service.list(owner);
  assertThat(rows).extracting(LotRow::name,LotRow::books).containsExactlyInAnyOrder(tuple("T7 - 2026",9L),tuple("L",0L));
  assertThat(rows).filteredOn(r->r.name().equals("L")).singleElement().satisfies(r->assertThat(r.lastUsedAt()).isNull());
 }
 @Test void findGivesTheListedName(){lots("T7 - 2026");
  assertThat(service.find(" t7  - 2026 ")).contains("T7 - 2026");assertThat(service.find("T7- 2026")).isEmpty();assertThat(service.find(null)).isEmpty();}
 @Test void staffCannotReadOrCreate(){
  assertThat(refused(()->service.create("Lô mới",false,staff)).status).isEqualTo(403);assertThat(refused(()->service.list(staff)).status).isEqualTo(403);
 }
 @Autowired OrderDraftService drafts;@Autowired OrderSplitService splits;@Autowired OrderQueryService orderQueries;@Autowired vn.memay.catalogue.BookStockService stock;@Autowired org.springframework.transaction.PlatformTransactionManager transactions;
 private long lot(String name){lots(name);return jdbc.queryForObject("select id from order_lot where name=?",Long.class,name);}
 private SalesSummary sales(){return orderQueries.salesSummary(new OrderFilter("","ALL",null,null,null,"ALL",0,20,"ALL"),true,owner);}
 private long carrying(String name){return jdbc.queryForObject("select count(*) from order_items where lot_label=?",Long.class,name);}
 @Test void mergeMovesEveryLineAndLeavesMoneyStockAndVersionsAlone(){
  long right=lot("T7 - 2026"),wrong=lot("T7- 2026");var book=ready();
  long open=draft(),done=draft(),cancelled=draft(),trashed=draft();
  drafts.addItem(open,new ItemRequest(0L,UUID.randomUUID(),"CATALOG",book.id(),null,5000L,1L,100L,null,null,null,"T7- 2026"),owner);
  line(open,"T7 - 2026",4,1);line(done,"t7-  2026",2,2);line(cancelled,"T7- 2026",3,3);line(trashed,"T7- 2026",1,4);long other=line(open,"L",1,5);
  jdbc.update("update order_items set checked_at='2026-12-02T00:00:00Z',checked_by=? where order_id=?",owner.getId(),done);
  jdbc.update("update orders set status='COMPLETED',completed_at=now() where id=?",done);jdbc.update("update orders set status='CANCELLED' where id=?",cancelled);jdbc.update("update orders set deleted_at=now() where id=?",trashed);
  String rest="select id,order_id,unit_price_vnd,quantity,unit_weight_grams,sold_on,checked_at,added_at from order_items order by id";
  var lines=jdbc.queryForList(rest);var ordersBefore=jdbc.queryForList("select * from orders order by id");var stockBefore=jdbc.queryForList("select book_copy_id,stock from book_variant");
  var before=sales().lots();var a=before.stream().filter(l->"T7 - 2026".equals(l.label())).findFirst().orElseThrow();var b=before.stream().filter(l->l.label()!=null&&l.label().startsWith("T7-")||"t7-  2026".equals(l.label())).findFirst().orElseThrow();
  var change=service.delete(wrong,7L,Long.toString(right),owner);
  assertThat(change).isEqualTo(new LotChange("T7- 2026","T7 - 2026",7));
  assertThat(service.names(true)).contains("T7 - 2026").doesNotContain("T7- 2026");
  assertThat(jdbc.queryForList("select distinct lot_label from order_items where id<>?",String.class,other)).containsExactly("T7 - 2026");
  assertThat(jdbc.queryForList(rest)).isEqualTo(lines);assertThat(jdbc.queryForList("select * from orders order by id")).isEqualTo(ordersBefore);assertThat(jdbc.queryForList("select book_copy_id,stock from book_variant")).isEqualTo(stockBefore);
  assertThat(sales().lots()).filteredOn(l->"T7 - 2026".equals(l.label())).singleElement().satisfies(l->{
   assertThat(l.books()).isEqualTo(a.books()+b.books());assertThat(l.bookAmountVnd()).isEqualTo(a.bookAmountVnd()+b.bookAmountVnd());assertThat(l.weightGrams()).isEqualTo(a.weightGrams()+b.weightGrams());});
  assertThat(jdbc.queryForMap("select before_data->>'name' a,after_data->>'name' b,after_data->>'books' c,after_data->>'lines' d from audit_event where action='LOT_MERGE'")).containsEntry("a","T7- 2026").containsEntry("b","T7 - 2026").containsEntry("c","7").containsEntry("d","4");
 }
 @Test void emptyLotIsDeletedAndAUsedLotNeedsATarget(){
  long empty=lot("Trống"),used=lot("Đã dùng");line(draft(),"Đã dùng",2,1);
  assertThat(service.delete(empty,0L,null,owner)).isEqualTo(new LotChange("Trống",null,0));assertThat(service.names(true)).doesNotContain("Trống");
  assertThat(refused(()->service.delete(used,2L,null,owner)).error).isEqualTo("lot_in_use");
  assertThat(refused(()->service.delete(used,2L,Long.toString(used),owner)).fieldErrors).containsOnlyKeys("mergeIntoId");
  // Only the lot to move into is gone: nothing was merged, so another one can still be picked.
  assertThat(refused(()->service.delete(used,2L,"999999999",owner)).fieldErrors).containsOnlyKeys("mergeIntoId");
  assertThat(carrying("Đã dùng")).isEqualTo(1);
 }
 @Test void deleteAsksAgainWhenTheCountMoved(){
  long right=lot("Đúng"),wrong=lot("Sai");line(draft(),"Sai",2,1);
  for(Long seen:new Long[]{0L,1L,null})assertThat(refused(()->service.delete(wrong,seen,Long.toString(right),owner)).error).isEqualTo("lot_changed");
  assertThat(carrying("Sai")).isEqualTo(1);assertThat(service.names(true)).contains("Sai");
 }
 @Test void renameMovesEveryLineAndCanFixSpellingOnly(){
  long id=lot("t7");lots("T8 - 2026");long order=draft();line(order,"T7",1,1);line(order,"t7",2,2);
  assertThat(service.rename(id,"T7",false,owner)).isEqualTo(new LotChange("t7","T7",3));assertThat(carrying("T7")).isEqualTo(2);
  assertThat(service.rename(id," Lô Anh ",false,owner).to()).isEqualTo("Lô Anh");assertThat(carrying("Lô Anh")).isEqualTo(2);
  assertThat(refused(()->service.rename(id,"t8  - 2026",false,owner)).error).isEqualTo("lot_exists");
  assertThat(refused(()->service.rename(id,"T8-2026",false,owner)).error).isEqualTo("lot_similar");
  assertThat(service.rename(id,"T8-2026",true,owner).to()).isEqualTo("T8-2026");
  assertThat(refused(()->service.rename(id," ",false,owner)).fieldErrors).containsOnlyKeys("name");
  assertThat(jdbc.queryForObject("select count(*) from audit_event where action='LOT_RENAME'",Long.class)).isEqualTo(3);
 }
 @Test void secondMergeOfTheSameLotIsNotFound(){
  long right=lot("Đúng"),wrong=lot("Sai");line(draft(),"Sai",2,1);service.delete(wrong,2L,Long.toString(right),owner);
  var e=refused(()->service.delete(wrong,2L,Long.toString(right),owner));assertThat(e.status).isEqualTo(404);assertThat(e.error).isEqualTo("lot_not_found");assertThat(carrying("Đúng")).isEqualTo(1);
 }
 /** Runs write in a transaction, starts the merge of the wrong lot while it is still open, then lets both finish. */
 private void mergeDuring(long wrong,long right,long books,Runnable write)throws Exception{
  try(var pool=java.util.concurrent.Executors.newSingleThreadExecutor()){
   var merge=new org.springframework.transaction.support.TransactionTemplate(transactions).execute(s->{write.run();
    var started=pool.submit(()->service.delete(wrong,books,Long.toString(right),owner));
    assertThatThrownBy(()->started.get(700,java.util.concurrent.TimeUnit.MILLISECONDS)).isInstanceOf(java.util.concurrent.TimeoutException.class);return started;});
   assertThat(merge.get(10,java.util.concurrent.TimeUnit.SECONDS).books()).isEqualTo(books);
  }
  assertThat(carrying("T7- 2026")).isZero();
 }
 @Test void aLineStillBeingSavedIsMovedToo()throws Exception{
  long right=lot("T7 - 2026"),wrong=lot("T7- 2026"),id=draft();
  mergeDuring(wrong,right,1,()->drafts.addItem(id,new ItemRequest(0L,UUID.randomUUID(),"MANUAL",null,"Being saved",1000L,1L,100L,null,null,null,"T7- 2026","PICTURE_BOOK"),owner));
  assertThat(orders.require(id,false).items().getFirst().lotLabel()).isEqualTo("T7 - 2026");
 }
 @Test void aSplitStillBeingSavedIsMovedToo()throws Exception{
  long right=lot("T7 - 2026"),wrong=lot("T7- 2026"),id=draft();long item=line(id,"T7- 2026",3,1);
  mergeDuring(wrong,right,3,()->splits.split(id,new SplitRequest(0L,UUID.randomUUID(),List.of(new SplitItem(Long.toString(item),1L)),0L),owner));
  assertThat(jdbc.queryForList("select lot_label||quantity from order_items order by id",String.class)).containsExactly("T7 - 20262","T7 - 20261");
 }
}
