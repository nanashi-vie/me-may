package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.support.OrderShippingTestSupport;
import vn.memay.common.AdminApiException;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Reopening a COMPLETED order whose parcel is still at the shop (spec 2026-12-02). */
class OrderReopenCompletedTest extends OrderShippingTestSupport {
 @Autowired OrderKeepService keeps;
 private long version(long id){return orders.require(id,false).version();}
 private long book(long id){return Long.parseLong(orders.require(id,false).items().getFirst().bookCopyId());}
 private long stock(long book){return queries.detail(book,owner).totalStock();}
 private String reservation(long id){return jdbc.queryForObject("select state from order_reservation where order_id=?",String.class,id);}
 private ReasonRequest reason(long id){return new ReasonRequest(version(id),UUID.randomUUID(),"Customer adds another book");}
 private long keepShipped(){
  var b=ready();var d=drafts.create(new CreateRequest(Long.toString(customer()),"KEEP",UUID.randomUUID()),owner);long id=Long.parseLong(d.id());
  drafts.addItem(id,new ItemRequest(0L,UUID.randomUUID(),"CATALOG",b.id(),null,100000L,1L,250L,null,null,null,"L"),owner);
  checkAll(id);keeps.keep(id,new KeepRequest(1L,UUID.randomUUID(),true,"Owner exception"),owner);shipping.finalizeOrder(id,shipping(2,0L,300L,0),owner);
  shipping.ship(id,new ShipRequest(3L,UUID.randomUUID(),"TRACKKEEP01"),owner);return id;
 }

 @Test void neverKeptCompletedReopensToKeepingWithAFreshDeadlineAndHoldsStock(){
  long id=shippedOrder();long book=book(id);long before=stock(book);var r=reason(id);
  var first=keeps.reopen(id,r,owner);assertThat(keeps.reopen(id,r,owner)).isEqualTo(first);
  var d=orders.require(id,false);
  assertThat(d.status()).isEqualTo(Status.KEEPING);assertThat(d.keepUntil()).isEqualTo(OrderValidation.keepUntil(d.keepStartedAt(),14));assertThat(d.trackingCode()).isNull();assertThat(d.completedAt()).isNull();assertThat(d.codNeedsReview()).isTrue();
  var s=d.shipments().getFirst();assertThat(s.state()).isEqualTo("ABORTED");assertThat(s.trackingCode()).isEqualTo("TRACKONE01");assertThat(s.handedOverAt()).isNotNull();
  assertThat(reservation(id)).isEqualTo("ACTIVE");assertThat(stock(book)).isEqualTo(before);
  assertThat(d.notes().getLast().reason()).isEqualTo("Customer adds another book");
 }

 @Test void keepCompletedReopensToKeepingAndHoldsStock(){
  long id=keepShipped();long book=book(id);var before=orders.require(id,false);
  keeps.reopen(id,reason(id),owner);var d=orders.require(id,false);
  assertThat(d.status()).isEqualTo(Status.KEEPING);assertThat(d.keepUntil()).isEqualTo(before.keepUntil());
  assertThat(reservation(id)).isEqualTo("ACTIVE");assertThat(stock(book)).isZero();
  drafts.removeItem(id,Long.parseLong(d.items().getFirst().id()),reason(id),owner);
  assertThat(stock(book)).isEqualTo(1);
 }

 @Test void cancellingAReopenedOrderRestocksOnce(){
  long id=shippedOrder();long book=book(id);keeps.reopen(id,reason(id),owner);long afterReopen=stock(book);
  assertThat(keeps.cancel(id,reason(id),owner).status()).isEqualTo(Status.CANCELLED);
  assertThat(stock(book)).isEqualTo(afterReopen+1);assertThat(reservation(id)).isEqualTo("RELEASED");
 }

 @Test void reshipRequiresNewTrackingCodeAndReturnUsesLatestAttempt(){
  long id=shippedOrder();keeps.reopen(id,reason(id),owner);
  shipping.finalizeOrder(id,shipping(version(id),30000L,300L,0),owner);
  assertThatThrownBy(()->shipping.ship(id,new ShipRequest(version(id),UUID.randomUUID(),"TRACKONE01"),owner)).isInstanceOf(AdminApiException.class);
  assertThat(shipping.ship(id,new ShipRequest(version(id),UUID.randomUUID(),"TRACKTWO02"),owner).status()).isEqualTo(Status.COMPLETED);
  var d=orders.require(id,false);assertThat(d.trackingCode()).isEqualTo("TRACKTWO02");assertThat(reservation(id)).isEqualTo("CONSUMED");
  assertThat(d.shipments()).extracting(Shipment::state).containsExactly("ABORTED","HANDED_OVER");
  var line=d.items().getFirst();
  shipping.returnOrder(id,new ReturnRequest(d.version(),UUID.randomUUID(),"Carrier return confirmed",true,List.of(new ReturnItem(line.id(),1L,1L,"Actual stock received"))),owner);
  assertThat(orders.require(id,false).shipments()).extracting(Shipment::state).containsExactly("ABORTED","FAILED");
 }

 @Test void legacyResentOrderCannotReopen(){
  long id=shippedOrder();
  jdbc.update("update order_shipments set state='FAILED',failed_at=current_timestamp,failed_by=?,failure_reason='Legacy failed attempt' where order_id=?",owner.getId(),id);
  jdbc.update("insert into order_shipments(order_id,attempt_no,state,shipping_snapshot,tracking_code,handed_over_at,handed_over_by) values(?,2,'HANDED_OVER','{}'::jsonb,'TRACKLEG02',current_timestamp,?)",id,owner.getId());
  assertThatThrownBy(()->keeps.reopen(id,reason(id),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.error).isEqualTo("transition_conflict"));
 }

 @Test void pickupAndReturnedOrdersCannotReopen(){
  long pickup=shippedOrder();jdbc.update("update orders set shipping_provider='PICKUP' where id=?",pickup);
  assertThatThrownBy(()->keeps.reopen(pickup,reason(pickup),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.error).isEqualTo("transition_conflict"));
  long returned=readyOrder();shipping.ship(returned,new ShipRequest(version(returned),UUID.randomUUID(),"TRACKRET02"),owner);var line=orders.require(returned,false).items().getFirst();
  shipping.returnOrder(returned,new ReturnRequest(version(returned),UUID.randomUUID(),"Carrier return confirmed",true,List.of(new ReturnItem(line.id(),1L,1L,"Actual stock received"))),owner);
  assertThatThrownBy(()->keeps.reopen(returned,reason(returned),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.error).isEqualTo("transition_conflict"));
 }
 @Test void anExpiredKeepStartsAgainWhenReopenedAndCanBeExtendedAndShippedAgain(){
  long id=keepShipped();var now=orders.clock.instant();
  jdbc.update("update orders set keep_started_at=?,keep_until=? where id=?",java.sql.Timestamp.from(now.minus(java.time.Duration.ofDays(40))),java.sql.Timestamp.from(now.minus(java.time.Duration.ofDays(26))),id);
  keeps.reopen(id,reason(id),owner);var d=orders.require(id,false);
  assertThat(d.keepUntil()).isAfter(now).isEqualTo(OrderValidation.keepUntil(d.keepStartedAt(),14));
  String later=d.keepStartedAt().atZone(OrderValidation.ZONE).toLocalDate().plusDays(20).toString();
  keeps.extend(id,new ExtendRequest(version(id),UUID.randomUUID(),later,"Customer asks for more time"),owner);
  shipping.finalizeOrder(id,shipping(version(id),0L,300L,0),owner);
  assertThat(shipping.ship(id,new ShipRequest(version(id),UUID.randomUUID(),"TRACKKEEP02"),owner).status()).isEqualTo(Status.COMPLETED);
  assertThat(reservation(id)).isEqualTo("CONSUMED");assertThat(stock(book(id))).isZero();
 }
 @Test void aRunningKeepIsNotProlongedByReopening(){
  long id=keepShipped();var now=orders.clock.instant();var started=now.minus(java.time.Duration.ofDays(13));var until=now.plus(java.time.Duration.ofHours(5));
  jdbc.update("update orders set keep_started_at=?,keep_until=? where id=?",java.sql.Timestamp.from(started),java.sql.Timestamp.from(until),id);var before=orders.require(id,false);
  keeps.reopen(id,reason(id),owner);var d=orders.require(id,false);
  assertThat(d.keepUntil()).isEqualTo(before.keepUntil());assertThat(d.keepStartedAt()).isEqualTo(before.keepStartedAt());
 }
}
