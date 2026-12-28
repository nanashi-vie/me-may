package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import vn.memay.support.OrderShippingTestSupport;
import vn.memay.common.AdminApiException;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Owner 16/12/2026: chosen books move to a new order of the same customer with their held stock and money. */
@Import(OrderKeepTest.FixedClock.class)
class OrderSplitTest extends OrderShippingTestSupport {
 @Autowired OrderSplitService split;@Autowired OrderKeepService keep;@Autowired OrderInventory inventory;
 @Autowired org.springframework.transaction.PlatformTransactionManager transactions;
 private long book;
 private static SplitItem take(OrderItem i,long quantity){return new SplitItem(i.id(),quantity);}
 private SplitRequest request(long id,long transfer,SplitItem... items){return new SplitRequest(orders.require(id,false).version(),UUID.randomUUID(),List.of(items),transfer);}
 private long split(long id,long transfer,SplitItem... items){return Long.parseLong(split.split(id,request(id,transfer,items),owner).createdOrder().id());}
 private List<OrderItem> lines(long id){return orders.items(id).stream().sorted(Comparator.comparingLong(i->Long.parseLong(i.id()))).toList();}
 private long stock(){return queries.detail(book,owner).totalStock();}
 private Map<String,Object> held(long id){return jdbc.queryForList("select quantity,state from order_reservation where order_id=? and book_copy_id=?",id,book).stream().findFirst().orElse(Map.of());}
 private void verify(long id){new org.springframework.transaction.support.TransactionTemplate(transactions).executeWithoutResult(x->inventory.verify(id,"ACTIVE"));}
 private Map<String,Object> row(String item){var m=jdbc.queryForMap("select * from order_items where id=?",Long.parseLong(item));m.keySet().removeAll(Set.of("id","order_id","quantity"));return m;}
 private void error(org.assertj.core.api.ThrowableAssert.ThrowingCallable call,int status,String error,String field){
  assertThatThrownBy(call).isInstanceOfSatisfying(AdminApiException.class,e->{assertThat(e.status).isEqualTo(status);assertThat(e.error).isEqualTo(error);if(field!=null)assertThat(e.fieldErrors).containsKey(field);});
 }
 /** One website book on two lines (2 copies at 100.000, 3 at 120.000) and one outside book; 10 copies in stock. */
 private long filled(){
  var b=ready();book=Long.parseLong(b.id());jdbc.update("update book_variant set stock=10 where book_copy_id=?",book);
  long id=Long.parseLong(drafts.create(new CreateRequest(Long.toString(customer()),"KEEP",UUID.randomUUID()),owner).id());
  drafts.addItem(id,new ItemRequest(0L,UUID.randomUUID(),"CATALOG",b.id(),null,100000L,2L,250L,null,null,null,"L"),owner);
  drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"CATALOG",b.id(),null,120000L,3L,260L,null,null,"2026-11-10","Lô 1"),owner);
  drafts.addItem(id,new ItemRequest(2L,UUID.randomUUID(),"MANUAL",null,"Outside split title",50000L,1L,100L,null,null,"2026-11-11","Lô 2","PICTURE_BOOK"),owner);
  return id;
 }
 private long kept(){long id=filled();keep.keep(id,new KeepRequest(3L,UUID.randomUUID(),true,"Synthetic exception"),owner);return id;}
 /** Two outside books of 700.000 and 500.000 with money received. */
 private long paid(long amount){long id=draft();manual(id,700000,1,250);manual(id,500000,1,300);deposit(id,0,amount);keep.keep(id,new KeepRequest(1L,UUID.randomUUID(),false,null),owner);return id;}

 @org.junit.jupiter.api.BeforeEach void knownLots(){lots("Lô 1","Lô 2");}
 @Test void movesWholeAndPartialLinesWithTheirHeldStock(){
  long id=kept();var old=lines(id);
  long campaign=jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values('Synthetic','2025-01-01','2025-01-02',?) returning id",Long.class,owner.getId());
  jdbc.update("update order_items set checked_at=current_timestamp,checked_by=?,flash_sale_campaign_id=? where id=?",owner.getId(),campaign,Long.parseLong(old.get(1).id()));
  jdbc.update("update order_items set manual_match_evidence='evidence',category_id=(select min(id) from category) where id=?",Long.parseLong(old.get(2).id()));
  var partial=row(old.get(1).id());var whole=row(old.get(2).id());long stock=stock(),version=queries.detail(book,owner).version();
  long created=split(id,0,take(old.get(1),1),take(old.get(2),1));
  assertThat(stock()).isEqualTo(stock).isEqualTo(5);assertThat(queries.detail(book,owner).version()).isEqualTo(version);
  assertThat(held(id)).containsEntry("quantity",4L).containsEntry("state","ACTIVE");assertThat(held(created)).containsEntry("quantity",1L).containsEntry("state","ACTIVE");
  verify(id);verify(created);
  assertThat(lines(id)).extracting(OrderItem::quantity).containsExactly(2L,2L);
  var moved=lines(created);assertThat(moved).extracting(OrderItem::quantity).containsExactly(1L,1L);
  var movedWhole=moved.stream().filter(i->i.bookCopyId()==null).findFirst().orElseThrow();var movedPart=moved.stream().filter(i->i.bookCopyId()!=null).findFirst().orElseThrow();
  assertThat(movedWhole.id()).isEqualTo(old.get(2).id());assertThat(row(movedWhole.id())).isEqualTo(whole);
  assertThat(row(movedPart.id())).isEqualTo(partial);assertThat(row(old.get(1).id())).isEqualTo(partial);
 }
 @Test void movingEveryCopyOfABookReleasesTheOldHoldWithoutStock(){
  long id=kept();var old=lines(id);long created=split(id,0,take(old.get(0),2),take(old.get(1),3));
  assertThat(stock()).isEqualTo(5);assertThat(held(id)).containsEntry("quantity",0L).containsEntry("state","RELEASED");assertThat(held(created)).containsEntry("quantity",5L);
  verify(id);verify(created);
 }
 @Test void newOrderCopiesCustomerRecipientAndKeepDates(){
  long id=kept();
  jdbc.update("update orders set recipient_name='Receiver',recipient_phone='0912345678',shipping_address='Other address',shipping_provider='SPX',shipping_fee=30000,customer_payment_mode='MONTHLY',cod_amount=5000,cod_needs_review=false,keep_extension_count=1,keep_started_at='2026-11-10T05:00:00Z',keep_until='2026-12-01T17:00:00Z',created_at='2026-11-01T00:00:00Z' where id=?",id);
  var d=orders.require(split(id,0,take(lines(id).get(2),1)),false);var old=orders.require(id,false);
  assertThat(d).usingRecursiveComparison().comparingOnlyFields("customerId","customerCodeSnapshot","customerNameSnapshot","customerPhoneSnapshot","status","fulfillmentType","recipientName","recipientPhone","shippingAddress","shippingProvider","keepStartedAt","keepUntil","keepExtensionCount","requiredDepositVnd").isEqualTo(old);
  assertThat(d.status()).isEqualTo(Status.KEEPING);assertThat(d.keepUntil()).isEqualTo(Instant.parse("2026-12-01T17:00:00Z"));
  assertThat(d.shippingFee()).isNull();assertThat(d.customerPaymentMode()).isNull();assertThat(d.trackingCode()).isNull();assertThat(d.declaredValue()).isNull();
  assertThat(d.codAmount()).isZero();assertThat(d.codNeedsReview()).isTrue();assertThat(d.createdAt()).isEqualTo(Instant.parse("2026-11-16T05:12:00Z"));
  assertThat(old.shippingFee()).isEqualTo(30000);assertThat(old.codNeedsReview()).isTrue();
 }
 @Test void movesMoneySoBothOrdersStayPaid(){
  long id=paid(1200000);long created=split(id,500000,take(lines(id).get(1),1));
  var a=orders.require(id,false);var b=orders.require(created,false);
  assertThat(a.totals().paidAmount()).isEqualTo(700000).isEqualTo(a.totals().goodsTotal());assertThat(b.totals().paidAmount()).isEqualTo(500000).isEqualTo(b.totals().goodsTotal());
  assertThat(a.payments().getLast().transactionType()).isEqualTo(PaymentType.TRANSFER_OUT);assertThat(a.payments().getLast().transferOrderCode()).isEqualTo(b.orderCode());
  assertThat(b.payments()).hasSize(1);assertThat(b.payments().getFirst().transactionType()).isEqualTo(PaymentType.TRANSFER_IN);assertThat(b.payments().getFirst().transferOrderCode()).isEqualTo(a.orderCode());
  assertThat(jdbc.queryForObject("select count(distinct transfer_id) from order_payments where order_id in (?,?) and transfer_id is not null",Long.class,id,created)).isOne();
 }
 @Test void depositOnlyOrderSplitsWithoutMovingMoney(){
  long id=paid(100000);var d=orders.require(split(id,0,take(lines(id).get(1),1)),false);
  assertThat(d.status()).isEqualTo(Status.KEEPING);assertThat(d.payments()).isEmpty();assertThat(orders.require(id,false).totals().paidAmount()).isEqualTo(100000);
 }
 @Test void draftSplitMovesLinesWithTheirHeldCopies(){
  long id=filled();long created=split(id,0,take(lines(id).get(1),2));
  assertThat(orders.require(created,false).status()).isEqualTo(Status.DRAFT);assertThat(orders.require(created,false).keepUntil()).isNull();
  assertThat(stock()).isEqualTo(5);verify(id);verify(created);assertThat(held(id)).containsEntry("quantity",3L);assertThat(held(created)).containsEntry("quantity",2L);
  assertThat(lines(id)).extracting(OrderItem::quantity).containsExactly(2L,1L,1L);assertThat(lines(created)).extracting(OrderItem::quantity).containsExactly(2L);
 }
 @Test void overdueKeepAndArchivedCustomerCanStillSplit(){
  long id=kept();jdbc.update("update orders set keep_started_at='2026-10-20T05:00:00Z',keep_until='2026-11-03T17:00:00Z' where id=?",id);
  jdbc.update("update customer set status='ARCHIVED' where id=(select customer_id from orders where id=?)",id);
  assertThat(orders.require(split(id,0,take(lines(id).get(0),1)),false).keepUntil()).isEqualTo(Instant.parse("2026-11-03T17:00:00Z"));
 }
 @Test void cancellingEachOrderReturnsOnlyItsOwnCopies(){
  long id=kept();long created=split(id,0,take(lines(id).get(1),1));
  keep.cancel(created,new ReasonRequest(orders.require(created,false).version(),UUID.randomUUID(),"Synthetic"),owner);assertThat(stock()).isEqualTo(6);
  keep.cancel(id,new ReasonRequest(orders.require(id,false).version(),UUID.randomUUID(),"Synthetic"),owner);assertThat(stock()).isEqualTo(10);
 }
 @Test void recalculatesWeightAndAsksForReview(){
  long auto=kept();long created=split(auto,0,take(lines(auto).get(1),1));
  assertThat(orders.require(auto,false).parcelWeightGrams()).isEqualTo(2*250+2*260+100);assertThat(orders.require(created,false).parcelWeightGrams()).isEqualTo(260);
  long typed=kept();jdbc.update("update orders set parcel_weight_grams=1500,parcel_weight_overridden=true where id=?",typed);
  var fresh=orders.require(split(typed,0,take(lines(typed).get(1),1)),false);var old=orders.require(typed,false);
  assertThat(old.parcelWeightGrams()).isEqualTo(1500);assertThat(old.parcelWeightNeedsReview()).isTrue();
  assertThat(fresh.parcelWeightGrams()).isEqualTo(260);assertThat(fresh.parcelWeightOverridden()).isFalse();assertThat(fresh.parcelWeightNeedsReview()).isFalse();
 }
 @Test void notesNameTheOtherOrderAndStayShort(){
  long id=draft();for(int i=0;i<61;i++)jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'MANUAL',?,10000,1,100,?)",id,"T".repeat(300),owner.getId());
  deposit(id,0,610000);var items=lines(id);
  long created=split(id,500000,items.subList(0,60).stream().map(i->take(i,1)).toArray(SplitItem[]::new));
  String out=orders.notes(id).getLast().reason(),in=orders.notes(created).getLast().reason();
  assertThat(orders.notes(id).getLast().operation()).isEqualTo("ORDER_SPLIT");assertThat(orders.notes(created)).hasSize(1);
  assertThat(out).hasSizeLessThanOrEqualTo(1000).startsWith("Tách sang "+orders.require(created,false).orderCode()+": ").contains("×1").endsWith("Chuyển 500.000đ");
  assertThat(in).hasSizeLessThanOrEqualTo(1000).startsWith("Tách từ "+orders.require(id,false).orderCode()+": ").endsWith("Chuyển 500.000đ");
 }
 @Test void replayReturnsTheSameNewOrder(){
  long id=kept();var i=lines(id).get(1);long before=jdbc.queryForObject("select count(*) from orders",Long.class);
  var r=request(id,0,take(i,1));var first=split.split(id,r,owner);
  assertThat(split.split(id,r,owner)).isEqualTo(first);assertThat(first.createdOrder()).isNotNull();
  error(()->split.split(id,new SplitRequest(r.version(),r.requestId(),List.of(take(i,2)),0L),owner),409,"idempotency_conflict",null);
  error(()->split.split(id,new SplitRequest(r.version(),UUID.randomUUID(),List.of(take(i,2)),0L),owner),409,"version_conflict",null);
  assertThat(jdbc.queryForObject("select count(*) from orders",Long.class)).isEqualTo(before+1);
 }
 private List<?> state(long id){return List.of(jdbc.queryForList("select * from orders where id=?",id),jdbc.queryForList("select * from order_items where order_id=? order by id",id),jdbc.queryForList("select * from order_reservation where order_id=? order by id",id),jdbc.queryForList("select * from order_payments where order_id=? order by id",id),jdbc.queryForObject("select count(*) from orders",Long.class));}
 @Test void refusesBadRequestsAndChangesNothing(){
  long id=kept();deposit(id,4,100000);long other=filled();long foreign=Long.parseLong(lines(other).get(0).id());var i=lines(id);var state=state(id);long v=orders.require(id,false).version();
  java.util.function.BiFunction<List<SplitItem>,Long,SplitRequest> r=(items,money)->new SplitRequest(v,UUID.randomUUID(),items,money);
  error(()->split.split(id,r.apply(null,0L),owner),400,"validation_error","items");
  error(()->split.split(id,r.apply(List.of(),0L),owner),400,"validation_error","items");
  error(()->split.split(id,r.apply(List.of(take(i.get(1),1),take(i.get(1),1)),0L),owner),400,"validation_error","items");
  error(()->split.split(id,r.apply(i.stream().map(x->take(x,x.quantity())).toList(),0L),owner),400,"validation_error","items");
  for(Long q:Arrays.asList(null,0L,4L))error(()->split.split(id,r.apply(List.of(new SplitItem(i.get(1).id(),q)),0L),owner),400,"validation_error","items[0].quantity");
  for(Long money:Arrays.asList(null,-1L,100001L))error(()->split.split(id,r.apply(List.of(take(i.get(1),1)),money),owner),400,"validation_error","transferAmount");
  error(()->split.split(id,r.apply(List.of(new SplitItem(Long.toString(foreign),1L)),0L),owner),404,"not_found",null);
  assertThat(state(id)).isEqualTo(state);
  for(String status:List.of("READY_TO_SHIP","COMPLETED","CANCELLED")){jdbc.update("update orders set status=? where id=?",status,id);error(()->split.split(id,r.apply(List.of(take(i.get(1),1)),0L),owner),409,"transition_conflict",null);}
 }
 @Test void auditsBothOrders(){
  long id=kept();long version=orders.require(id,false).version(),created=split(id,0,take(lines(id).get(1),1));
  assertThat(jdbc.queryForList("select target_id from audit_event where target_type='ORDER' and action='ORDER_SPLIT' and target_id in (?,?)",Long.class,id,created)).containsExactlyInAnyOrder(id,created);
  assertThat(orders.require(id,false).version()).isEqualTo(version+1);assertThat(orders.require(created,false).version()).isEqualTo(1);
 }
 @Test void auditFailureLeavesNothingBehind(){
  long id=kept();var i=lines(id).get(1);var state=state(id);jdbc.execute("alter table audit_event add constraint order_split_audit_failure check(target_type <> 'ORDER') not valid");
  try{assertThatThrownBy(()->split(id,0,take(i,1))).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);}finally{jdbc.execute("alter table audit_event drop constraint order_split_audit_failure");}
  assertThat(state(id)).isEqualTo(state);
 }
 @Test void twoSplitsAtOnceLetOneWin()throws Exception{
  long id=kept();var i=lines(id).get(1);var barrier=new CyclicBarrier(2);
  try(var pool=Executors.newFixedThreadPool(2)){
   var requests=List.of(request(id,0,take(i,1)),request(id,0,take(i,2)));
   var results=pool.invokeAll(requests.stream().<Callable<Object>>map(r->()->{barrier.await();try{return split.split(id,r,owner);}catch(AdminApiException e){return e;}}).toList());
   var values=List.of(results.get(0).get(),results.get(1).get());
   assertThat(values.stream().filter(MutationResult.class::isInstance).count()).isOne();
   assertThat(values.stream().filter(AdminApiException.class::isInstance).map(e->((AdminApiException)e).error)).containsExactly("version_conflict");
  }
  assertThat(jdbc.queryForObject("select sum(quantity) from order_items where book_copy_id=?",Long.class,book)).isEqualTo(5);assertThat(stock()).isEqualTo(5);
 }
 @Test void bothOrdersFinishIndependently(){
  long id=kept();long created=split(id,0,take(lines(id).get(1),1));var before=state(id).subList(0,4);
  checkAll(created);shipping.finalizeOrder(created,shipping(orders.require(created,false).version(),30000L,300L,0),owner);
  shipping.ship(created,new ShipRequest(orders.require(created,false).version(),UUID.randomUUID(),"SPLITTRACK01"),owner);
  assertThat(held(created)).containsEntry("state","CONSUMED");
  shipping.returnOrder(created,new ReturnRequest(orders.require(created,false).version(),UUID.randomUUID(),"Synthetic return",true,List.of(new ReturnItem(lines(created).getFirst().id(),1L,1L,"Synthetic"))),owner);
  assertThat(stock()).isEqualTo(6);assertThat(state(id).subList(0,4)).isEqualTo(before);verify(id);
 }
}
