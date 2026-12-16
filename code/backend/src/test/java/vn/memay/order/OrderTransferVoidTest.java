package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.support.OrderTestSupport;
import vn.memay.common.AdminApiException;
import java.util.*;
import java.util.concurrent.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Money moved by a split is taken back on both orders or on neither. */
class OrderTransferVoidTest extends OrderTestSupport {
 @Autowired OrderSplitService split;@Autowired org.springframework.transaction.PlatformTransactionManager transactions;
 private record Pair(long from,long to){}
 private Pair moved(){
  long id=draft();manual(id,700000,1,250);long line=manual(id,500000,1,250);deposit(id,0,1200000);
  var r=split.split(id,new SplitRequest(1L,UUID.randomUUID(),List.of(new SplitItem(Long.toString(line),1L)),500000L),owner);
  return new Pair(id,Long.parseLong(r.createdOrder().id()));
 }
 private OrderDetail order(long id){return orders.require(id,false);}
 private OrderPayment transfer(long id){return order(id).payments().stream().filter(p->p.transactionType().transfer()).findFirst().orElseThrow();}
 private MutationResult undo(long id){return payments.voidPayment(id,Long.parseLong(transfer(id).id()),new ReasonRequest(order(id).version(),UUID.randomUUID(),"Wrong amount"),owner);}
 private void locked(long id,String code){assertThatThrownBy(()->undo(id)).isInstanceOfSatisfying(AdminApiException.class,e->{assertThat(e.status).isEqualTo(409);assertThat(e.error).isEqualTo("transfer_locked");assertThat(e.fieldErrors.get("transfer").getFirst()).contains(code);});}
 @Test void voidingEitherSideVoidsBoth(){
  for(boolean fromNew:List.of(false,true)){
   var p=moved();long id=fromNew?p.to():p.from();long a=order(p.from()).version(),b=order(p.to()).version();
   jdbc.update("update orders set cod_needs_review=false where id in (?,?)",p.from(),p.to());undo(id);
   for(long each:List.of(p.from(),p.to())){assertThat(transfer(each).voidedAt()).isNotNull();assertThat(transfer(each).voidReason()).isEqualTo("Wrong amount");assertThat(order(each).codNeedsReview()).isTrue();}
   assertThat(order(p.from()).totals().paidAmount()).isEqualTo(1200000);assertThat(order(p.to()).totals().paidAmount()).isZero();
   assertThat(order(p.from()).version()).isEqualTo(a+1);assertThat(order(p.to()).version()).isEqualTo(b+1);
   assertThat(jdbc.queryForObject("select count(*) from audit_event where target_type='ORDER' and action='PAYMENT_VOID' and target_id in (?,?)",Long.class,p.from(),p.to())).isEqualTo(2);
  }
 }
 @Test void refusesWhenTheReceivingOrderAlreadyRefunded(){
  var p=moved();payments.record(p.to(),new PaymentRequest(order(p.to()).version(),UUID.randomUUID(),PaymentType.REFUND,1L,null,true),PNG,owner);
  for(long id:List.of(p.from(),p.to()))locked(id,order(p.to()).orderCode());
  assertThat(transfer(p.from()).voidedAt()).isNull();assertThat(transfer(p.to()).voidedAt()).isNull();
 }
 @Test void refusesWhenTheOtherOrderIsTrashedOrGone(){
  var p=moved();String code=order(p.to()).orderCode();
  jdbc.update("update orders set deleted_at=current_timestamp where id=?",p.to());locked(p.from(),code);
  jdbc.update("delete from order_payments where order_id=?",p.to());locked(p.from(),code);
  assertThat(transfer(p.from()).voidedAt()).isNull();
 }
 @Test void secondVoidIsRefused(){
  var p=moved();undo(p.from());
  assertThatThrownBy(()->undo(p.to())).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.error).isEqualTo("transition_conflict"));
 }
 @Test void ordinaryPaymentOfASplitOrderVoidsAlone(){
  var p=moved();var extra=payments.record(p.from(),new PaymentRequest(order(p.from()).version(),UUID.randomUUID(),PaymentType.DEPOSIT,1000L,null,false),PNG,owner);long other=order(p.to()).version();
  payments.voidPayment(p.from(),Long.parseLong(order(p.from()).payments().getLast().id()),new ReasonRequest(extra.version(),UUID.randomUUID(),"Wrong amount"),owner);
  assertThat(transfer(p.from()).voidedAt()).isNull();assertThat(order(p.to()).version()).isEqualTo(other);
 }
 @Test void saysThatLaterTransfersCanBeTheReasonToo(){
  var p=moved();manual(p.to(),100000,1,250);long line=Long.parseLong(order(p.to()).items().getFirst().id());
  split.split(p.to(),new SplitRequest(order(p.to()).version(),UUID.randomUUID(),List.of(new SplitItem(Long.toString(line),1L)),500000L),owner);
  long in=order(p.to()).payments().stream().filter(x->x.transactionType()==PaymentType.TRANSFER_IN).map(x->Long.parseLong(x.id())).findFirst().orElseThrow();
  assertThatThrownBy(()->payments.voidPayment(p.to(),in,new ReasonRequest(order(p.to()).version(),UUID.randomUUID(),"Wrong amount"),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors.get("transfer").getFirst()).contains("hoàn hoặc chuyển đi"));
  long deposit=Long.parseLong(order(p.from()).payments().getFirst().id());
  assertThatThrownBy(()->payments.voidPayment(p.from(),deposit,new ReasonRequest(order(p.from()).version(),UUID.randomUUID(),"Wrong amount"),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors.get("amount").getFirst()).contains("hoàn hoặc chuyển đi"));
 }
 /** Bill commands take the customer, then sibling orders; a void that skipped the customer could deadlock with them. */
 @Test void waitsForTheCustomerBeforeLockingBothOrders()throws Exception{
  var p=moved();long customer=jdbc.queryForObject("select customer_id from orders where id=?",Long.class,p.from());
  var held=new CountDownLatch(1);var release=new CountDownLatch(1);
  try(var pool=Executors.newFixedThreadPool(2)){
   var holder=pool.submit(()->new org.springframework.transaction.support.TransactionTemplate(transactions).execute(s->{jdbc.queryForList("select id from customer where id=? for update",customer);held.countDown();try{release.await(20,TimeUnit.SECONDS);}catch(InterruptedException e){throw new IllegalStateException(e);}return null;}));
   try{held.await();var undone=pool.submit(()->undo(p.to()));assertThatThrownBy(()->undone.get(1,TimeUnit.SECONDS)).isInstanceOf(TimeoutException.class);
    assertThat(jdbc.queryForList("select id from orders where id in (?,?) for update skip locked",p.from(),p.to())).hasSize(2);
    release.countDown();holder.get();assertThat(undone.get()).isNotNull();}
   finally{release.countDown();}
  }
 }
 @Test void voidingFromBothSidesAtOnceAppliesOnce()throws Exception{
  for(int round=0;round<5;round++){
   var p=moved();var barrier=new CyclicBarrier(2);
   var calls=new ArrayList<Callable<Object>>();
   for(long id:List.of(p.from(),p.to())){long payment=Long.parseLong(transfer(id).id());var r=new ReasonRequest(order(id).version(),UUID.randomUUID(),"Wrong amount");calls.add(()->{barrier.await();try{return payments.voidPayment(id,payment,r,owner);}catch(AdminApiException e){return e;}});}
   try(var pool=Executors.newFixedThreadPool(2)){
    var results=pool.invokeAll(calls);var values=List.of(results.get(0).get(),results.get(1).get());
    assertThat(values.stream().filter(MutationResult.class::isInstance).count()).isOne();
    assertThat(values.stream().filter(AdminApiException.class::isInstance).map(e->((AdminApiException)e).status)).containsExactly(409);
   }
   assertThat(order(p.from()).totals().paidAmount()).isEqualTo(1200000);assertThat(order(p.to()).totals().paidAmount()).isZero();
  }
 }
}
