package vn.memay.order;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import vn.memay.support.OrderShippingTestSupport;
import vn.memay.common.AdminApiException;
import java.util.*;
import java.util.concurrent.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Owner 23/12/2026: a book left behind by a split goes to an order of the same customer that is already there. */
@Import(OrderKeepTest.FixedClock.class)
class OrderSplitExistingTest extends OrderShippingTestSupport {
 @Autowired OrderSplitService split;@Autowired OrderKeepService keep;@Autowired OrderInventory inventory;
 @Autowired org.springframework.transaction.PlatformTransactionManager transactions;
 private long book;
 private static SplitItem take(OrderItem i,long quantity){return new SplitItem(i.id(),quantity);}
 private long version(long id){return orders.require(id,false).version();}
 private SplitRequest to(long id,long target,long money,SplitItem... items){return new SplitRequest(version(id),UUID.randomUUID(),List.of(items),money,Long.toString(target),version(target));}
 private MutationResult move(long id,long target,long money,SplitItem... items){return split.split(id,to(id,target,money,items),owner);}
 /** The first split, which makes the other order. */
 private long apart(long id,long money,SplitItem... items){return Long.parseLong(split.split(id,new SplitRequest(version(id),UUID.randomUUID(),List.of(items),money),owner).createdOrder().id());}
 private List<OrderItem> lines(long id){return orders.items(id).stream().sorted(Comparator.comparingLong(i->Long.parseLong(i.id()))).toList();}
 private long stock(){return queries.detail(book,owner).totalStock();}
 private long held(long id){return jdbc.queryForObject("select coalesce(sum(quantity),0) from order_reservation where order_id=? and book_copy_id=? and state='ACTIVE'",Long.class,id,book);}
 private void verify(long... ids){new org.springframework.transaction.support.TransactionTemplate(transactions).executeWithoutResult(x->{for(long id:ids)inventory.verify(id,"ACTIVE");});}
 private AdminApiException refused(org.assertj.core.api.ThrowableAssert.ThrowingCallable call,int status,String error,String field){
  var thrown=catchThrowableOfType(AdminApiException.class,call);assertThat(thrown).as(error).isNotNull();assertThat(thrown.status).isEqualTo(status);assertThat(thrown.error).isEqualTo(error);assertThat(thrown.fieldErrors).containsKey(field);return thrown;
 }
 private List<?> state(long... ids){var all=new ArrayList<Object>();for(long id:ids){all.add(jdbc.queryForList("select * from orders where id=?",id));for(String table:List.of("order_items","order_reservation","order_payments","order_action_notes"))all.add(jdbc.queryForList("select * from "+table+" where order_id=? order by id",id));}all.add(jdbc.queryForObject("select count(*) from orders",Long.class));return all;}
 /** One website book on two lines (2 and 3 of 10 copies) and one outside book, kept. */
 private long kept(){long id=filled();keep.keep(id,new KeepRequest(version(id),UUID.randomUUID(),true,"Synthetic exception"),owner);return id;}
 private long filled(){
  var b=ready();book=Long.parseLong(b.id());jdbc.update("update book_variant set stock=10 where book_copy_id=?",book);
  long id=draft();add(id,"CATALOG",b.id(),null,100000L,2L,250L);add(id,"CATALOG",b.id(),null,120000L,3L,260L);add(id,"MANUAL",null,"Outside book",50000L,1L,100L);return id;
 }
 private void add(long id,String source,String bookId,String title,long price,long quantity,long grams){drafts.addItem(id,new ItemRequest(version(id),UUID.randomUUID(),source,bookId,title,price,quantity,grams,null,null,null,"L","MANUAL".equals(source)?"PICTURE_BOOK":null),owner);}
 private ReasonRequest reason(long id){return new ReasonRequest(version(id),UUID.randomUUID(),"Synthetic");}

 @Test void addsTheForgottenBookToTheOrderSplitBefore(){
  long id=kept();var old=lines(id);long other=apart(id,0,take(old.get(1),2));long count=jdbc.queryForObject("select count(*) from orders",Long.class),v=version(id),w=version(other);
  jdbc.update("update order_items set checked_at=current_timestamp,checked_by=? where id=?",owner.getId(),Long.parseLong(old.get(1).id()));
  var result=move(id,other,0,take(old.get(1),1));
  assertThat(result.id()).isEqualTo(Long.toString(id));assertThat(result.createdOrder()).isNull();assertThat(jdbc.queryForObject("select count(*) from orders",Long.class)).isEqualTo(count);
  assertThat(lines(other)).extracting(OrderItem::quantity).containsExactly(1L,2L);assertThat(lines(other).getFirst().id()).isEqualTo(old.get(1).id());assertThat(lines(other).getFirst().checkedAt()).isNotNull();
  assertThat(lines(id)).extracting(OrderItem::quantity).containsExactly(2L,1L);
  assertThat(List.of(stock(),held(id),held(other))).containsExactly(5L,2L,3L);verify(id,other);
  assertThat(List.of(version(id),version(other))).containsExactly(v+1,w+1);
 }
 @Test void keepsTheTargetsOwnDatesFeeAndRecipient(){
  long id=kept();long other=apart(id,0,take(lines(id).get(1),1));
  jdbc.update("update orders set recipient_name='Receiver',recipient_phone='0912345678',shipping_address='Other address',shipping_provider='SPX',shipping_fee=30000,cod_needs_review=false,keep_extension_count=1,keep_started_at='2026-10-20T05:00:00Z',keep_until='2026-11-03T17:00:00Z' where id=?",other);
  jdbc.update("update orders set shipping_fee=20000,cod_needs_review=false where id=?",id);
  var before=orders.require(other,false);move(id,other,0,take(lines(id).get(2),1));var after=orders.require(other,false);
  assertThat(after).usingRecursiveComparison().comparingOnlyFields("customerId","status","recipientName","recipientPhone","shippingAddress","shippingProvider","shippingFee","keepStartedAt","keepUntil","keepExtensionCount","requiredDepositVnd").isEqualTo(before);
  assertThat(after.codNeedsReview()).isTrue();assertThat(after.parcelWeightGrams()).isEqualTo(260+100);
  var source=orders.require(id,false);assertThat(source.shippingFee()).isEqualTo(20000);assertThat(source.codNeedsReview()).isTrue();assertThat(source.parcelWeightGrams()).isEqualTo(2*250+2*260);
 }
 @Test void asksToReviewATypedWeight(){
  long id=kept();long other=apart(id,0,take(lines(id).get(1),1));jdbc.update("update orders set parcel_weight_grams=1500,parcel_weight_overridden=true,parcel_weight_needs_review=false where id=?",other);
  move(id,other,0,take(lines(id).get(2),1));var d=orders.require(other,false);assertThat(d.parcelWeightGrams()).isEqualTo(1500);assertThat(d.parcelWeightNeedsReview()).isTrue();
 }
 @Test void movesMoneyAgainAndVoidsOnePairOnly(){
  long id=draft();for(int i=0;i<3;i++)manual(id,100000,1,100);deposit(id,0,300000);
  long other=apart(id,100000,take(lines(id).get(0),1));move(id,other,60000,take(lines(id).get(0),1));
  assertThat(orders.require(id,false).totals().paidAmount()).isEqualTo(140000);assertThat(orders.require(other,false).totals().paidAmount()).isEqualTo(160000);
  var second=orders.payments(other).getLast();assertThat(second.transactionType()).isEqualTo(PaymentType.TRANSFER_IN);assertThat(second.transferOrderCode()).isEqualTo(orders.require(id,false).orderCode());
  payments.voidPayment(other,Long.parseLong(second.id()),reason(other),owner);
  assertThat(orders.require(id,false).totals().paidAmount()).isEqualTo(200000);assertThat(orders.require(other,false).totals().paidAmount()).isEqualTo(100000);
  assertThat(lines(other)).hasSize(2);
 }
 @Test void movesBetweenDraftAndKeep(){
  long source=kept();var first=lines(source);long customer=Long.parseLong(orders.require(source,false).customerId());
  long target=draft();jdbc.update("update orders set customer_id=? where id=?",customer,target);manual(target,10000,1,100);
  move(source,target,0,take(first.get(1),2));
  assertThat(orders.require(target,false).status()).isEqualTo(Status.DRAFT);assertThat(orders.require(target,false).keepUntil()).isNull();
  assertThat(List.of(stock(),held(source),held(target))).containsExactly(5L,3L,2L);verify(source,target);
  move(target,source,0,take(lines(target).getLast(),2));
  assertThat(orders.require(source,false).status()).isEqualTo(Status.KEEPING);assertThat(List.of(stock(),held(source),held(target))).containsExactly(5L,5L,0L);verify(source,target);
 }
 @Test void cancellingEitherOrderReturnsItsOwnCopies(){
  long id=kept();long other=apart(id,0,take(lines(id).get(1),1));move(id,other,0,take(lines(id).get(1),1));
  keep.cancel(other,reason(other),owner);assertThat(stock()).isEqualTo(7);keep.cancel(id,reason(id),owner);assertThat(stock()).isEqualTo(10);
 }
 @Test void refusesAShortBookIntoAKeep(){
  long target=kept();long customer=Long.parseLong(orders.require(target,false).customerId());long source=draft();jdbc.update("update orders set customer_id=? where id=?",customer,source);
  jdbc.update("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) select ?,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,1000,1,100,created_by from order_items where id=?",source,Long.parseLong(lines(target).getFirst().id()));
  manual(source,10000,1,100);var state=state(source,target);
  assertThat(refused(()->move(source,target,0,take(lines(source).getFirst(),1)),409,"stock_conflict","items").fieldErrors.get("items").getFirst()).contains(lines(source).getFirst().titleSnapshot());
  assertThat(state(source,target)).isEqualTo(state);
  long open=apart(source,0,take(lines(source).getFirst(),1));assertThat(orders.require(open,false).items().getFirst().stockShort()).isTrue();
 }
 @Test void refusesATargetThatChanged(){
  long id=kept();long other=apart(id,0,take(lines(id).get(1),1));var item=take(lines(id).get(2),1);
  var stale=to(id,other,0,item);jdbc.update("update orders set version=version+1 where id=?",other);var state=state(id,other);
  refused(()->split.split(id,stale,owner),409,"target_changed","targetOrderId");assertThat(state(id,other)).isEqualTo(state);
  long stranger=draft();manual(stranger,1000,1,100);refused(()->move(id,stranger,0,item),409,"target_changed","targetOrderId");
  for(String status:List.of("READY_TO_SHIP","COMPLETED","CANCELLED")){jdbc.update("update orders set status=? where id=?",status,other);refused(()->move(id,other,0,item),409,"target_changed","targetOrderId");}
  jdbc.update("update orders set status='KEEPING' where id=?",other);var trashed=to(id,other,0,item);jdbc.update("update orders set deleted_at=current_timestamp where id=?",other);
  refused(()->split.split(id,trashed,owner),409,"target_changed","targetOrderId");
  refused(()->split.split(id,new SplitRequest(version(id),UUID.randomUUID(),List.of(item),0L,"999999999",0L),owner),409,"target_changed","targetOrderId");
  assertThat(lines(id)).hasSize(3);
 }
 @Test void refusesAHalfTargetAndTheSameOrder(){
  long id=kept();long other=apart(id,0,take(lines(id).get(1),1));var items=List.of(take(lines(id).get(2),1));var state=state(id,other);long v=version(id);String target=Long.toString(other);
  refused(()->split.split(id,new SplitRequest(v,UUID.randomUUID(),items,0L,target,null),owner),400,"validation_error","targetVersion");
  refused(()->split.split(id,new SplitRequest(v,UUID.randomUUID(),items,0L,null,1L),owner),400,"validation_error","targetOrderId");
  for(String bad:List.of("x","0",Long.toString(id)))refused(()->split.split(id,new SplitRequest(v,UUID.randomUUID(),items,0L,bad,v),owner),400,"validation_error","targetOrderId");
  refused(()->move(id,other,0,lines(id).stream().map(i->take(i,i.quantity())).toArray(SplitItem[]::new)),400,"validation_error","items");
  assertThat(state(id,other)).isEqualTo(state);
 }
 @Test void replayMovesOnce(){
  long id=kept();long other=apart(id,0,take(lines(id).get(1),1));var r=to(id,other,0,take(lines(id).get(1),1));
  var first=split.split(id,r,owner);assertThat(split.split(id,r,owner)).isEqualTo(first);assertThat(List.of(held(id),held(other))).containsExactly(3L,2L);
  assertThat(catchThrowableOfType(AdminApiException.class,()->split.split(id,new SplitRequest(r.version(),r.requestId(),r.items(),0L),owner)).error).isEqualTo("idempotency_conflict");
 }
 @Test void auditsAndNotesBothOrders(){
  long id=kept();long other=apart(id,0,take(lines(id).get(1),1));move(id,other,0,take(lines(id).get(2),1));
  assertThat(orders.notes(id).getLast().reason()).startsWith("Tách sang "+orders.require(other,false).orderCode()+": Outside book ×1");
  assertThat(orders.notes(other).getLast().reason()).startsWith("Tách từ "+orders.require(id,false).orderCode()+": Outside book ×1");
  assertThat(jdbc.queryForObject("select count(*) from audit_event where target_type='ORDER' and action='ORDER_SPLIT' and target_id=?",Long.class,other)).isEqualTo(2);
 }
 @RepeatedTest(5) void oppositeMovesAtOnceDoNotDeadlock()throws Exception{
  long id=kept();long other=apart(id,0,take(lines(id).get(1),2));var there=to(id,other,0,take(lines(id).get(0),1));var back=to(other,id,0,take(lines(other).get(0),1));var barrier=new CyclicBarrier(2);
  try(var pool=Executors.newFixedThreadPool(2)){
   var results=pool.invokeAll(List.<Callable<Object>>of(()->{barrier.await();try{return split.split(id,there,owner);}catch(AdminApiException e){return e.error;}},()->{barrier.await();try{return split.split(other,back,owner);}catch(AdminApiException e){return e.error;}}));
   var values=List.of(results.get(0).get(),results.get(1).get());
   assertThat(values.stream().filter(MutationResult.class::isInstance)).hasSize(1);assertThat(values).containsAnyOf("version_conflict","target_changed");
  }
  assertThat(jdbc.queryForObject("select sum(quantity) from order_items where book_copy_id=?",Long.class,book)).isEqualTo(5);assertThat(stock()).isEqualTo(5);verify(id,other);
 }
}
