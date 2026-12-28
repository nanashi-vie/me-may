package vn.memay.order;
import org.junit.jupiter.api.Test;
import vn.memay.support.OrderShippingTestSupport;
import vn.memay.common.AdminApiException;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
class OrderReturnTest extends OrderShippingTestSupport {
 private ReturnRequest returned(long id,long version,boolean actual,long received,long restocked){var line=orders.require(id,false).items().getFirst();return new ReturnRequest(version,UUID.randomUUID(),"Carrier return confirmed",actual,List.of(new ReturnItem(line.id(),received,restocked,"Actual stock received")));}
 @Test void actualReturnRestocksOnce(){
  long id=shippedOrder();long book=Long.parseLong(orders.require(id,false).items().getFirst().bookCopyId());var r=returned(id,3,true,1,1);
  var first=shipping.returnOrder(id,r,owner);assertThat(first.status()).isEqualTo(Status.CANCELLED);assertThat(shipping.returnOrder(id,r,owner)).isEqualTo(first);
  var d=orders.require(id,false);assertThat(queries.detail(book,owner).totalStock()).isEqualTo(1);assertThat(d.payments()).isEmpty();assertThat(d.returns()).hasSize(1);assertThat(d.returns().getFirst().quantityRestocked()).isEqualTo(1);
 }
 @Test void returnFromCompletedMarksShipmentFailedAndRestocksOnce(){
  long id=shippedOrder();long book=Long.parseLong(orders.require(id,false).items().getFirst().bookCopyId());var r=returned(id,3,true,1,1);
  shipping.returnOrder(id,r,owner);shipping.returnOrder(id,r,owner);
  var d=orders.require(id,false);assertThat(d.status()).isEqualTo(Status.CANCELLED);assertThat(d.returns()).hasSize(1);
  assertThat(d.shipments().getLast().state()).isEqualTo("FAILED");assertThat(d.shipments().getLast().failureReason()).isEqualTo("Carrier return confirmed");
  assertThat(queries.detail(book,owner).totalStock()).isEqualTo(1);assertThat(d.totals().paidAmount()).isZero();
 }
 @Test void returnRejectsDraftKeepingReady(){
  long ready=readyOrder();
  assertThatThrownBy(()->shipping.returnOrder(ready,returned(ready,2,true,1,1),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(409));
  long draft=sale(1);
  assertThatThrownBy(()->shipping.returnOrder(draft,returned(draft,1,true,1,1),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(409));
 }
 @Test void invalidActualQuantitiesAndMissingConfirmationDoNotChangeStock(){
  long id=shippedOrder();long book=Long.parseLong(orders.require(id,false).items().getFirst().bookCopyId());
  assertThatThrownBy(()->shipping.returnOrder(id,returned(id,3,false,1,1),owner)).isInstanceOf(AdminApiException.class);
  assertThatThrownBy(()->shipping.returnOrder(id,returned(id,3,true,0,1),owner)).isInstanceOf(AdminApiException.class);
  assertThatThrownBy(()->shipping.returnOrder(id,returned(id,3,true,2,2),owner)).isInstanceOf(AdminApiException.class);
  assertThat(queries.detail(book,owner).totalStock()).isZero();assertThat(orders.require(id,false).status()).isEqualTo(Status.COMPLETED);assertThat(orders.require(id,false).returns()).isEmpty();
 }
 @Test void partialResellableCopiesAndManualItemsAreRecordedSeparately(){
  long id=sale(2);drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"MANUAL",null,"Outside stock",50000L,1L,100L,null,null,null,"L","PICTURE_BOOK"),owner);checkAll(id);shipping.finalizeOrder(id,shipping(2,30000L,650L,0),owner);shipping.ship(id,new ShipRequest(3L,UUID.randomUUID(),"TRACKRETURN01"),owner);
  var d=orders.require(id,false);var catalog=d.items().getFirst();var manual=d.items().getLast();
  var r=new ReturnRequest(4L,UUID.randomUUID(),"Partial resellable return",true,List.of(new ReturnItem(catalog.id(),2L,1L,"One damaged"),new ReturnItem(manual.id(),1L,0L,"Outside stock")));
  shipping.returnOrder(id,r,owner);assertThat(queries.detail(Long.parseLong(catalog.bookCopyId()),owner).totalStock()).isEqualTo(1);assertThat(orders.require(id,false).returns()).hasSize(2);
  assertThat(jdbc.queryForObject("select returned_quantity from order_reservation where order_id=?",Long.class,id)).isEqualTo(2);assertThat(jdbc.queryForObject("select restocked_quantity from order_reservation where order_id=?",Long.class,id)).isEqualTo(1);
 }
 @Test void returnAuditFailureRollsBackStockAndRecords(){
  long id=shippedOrder();long book=Long.parseLong(orders.require(id,false).items().getFirst().bookCopyId());jdbc.execute("alter table audit_event add constraint order_return_audit_failure check(target_type <> 'ORDER') not valid");
  try{assertThatThrownBy(()->shipping.returnOrder(id,returned(id,3,true,1,1),owner)).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);assertThat(queries.detail(book,owner).totalStock()).isZero();assertThat(orders.require(id,false).status()).isEqualTo(Status.COMPLETED);assertThat(orders.require(id,false).returns()).isEmpty();}
  finally{jdbc.execute("alter table audit_event drop constraint order_return_audit_failure");}
 }
 /** Before 26/11/2026 a failed delivery could be packed again; such an order still has to be closable. */
 @Test void aLegacyResendThatNeverLeftCanBeReturned(){
  long id=shippedOrder();long book=Long.parseLong(orders.require(id,false).items().getFirst().bookCopyId());
  jdbc.update("update order_shipments set state='FAILED',failed_at=current_timestamp,failed_by=?,failure_reason='Legacy failed attempt' where order_id=?",owner.getId(),id);
  jdbc.update("insert into order_shipments(order_id,attempt_no,state,shipping_snapshot) values(?,2,'PLANNED','{}'::jsonb)",id);
  jdbc.update("update orders set status='READY_TO_SHIP',tracking_code=null,completed_at=null,completed_by=null where id=?",id);
  shipping.returnOrder(id,returned(id,3,true,1,1),owner);var d=orders.require(id,false);
  assertThat(d.status()).isEqualTo(Status.CANCELLED);assertThat(d.returns()).hasSize(1);assertThat(queries.detail(book,owner).totalStock()).isEqualTo(1);
  assertThat(d.shipments()).extracting(Shipment::state).containsExactly("FAILED","ABORTED");assertThat(d.shipments().getFirst().failureReason()).isEqualTo("Legacy failed attempt");
 }
}
