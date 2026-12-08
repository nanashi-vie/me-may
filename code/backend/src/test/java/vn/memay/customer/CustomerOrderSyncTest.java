package vn.memay.customer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.order.OrderDraftService;
import vn.memay.order.OrderShippingService;
import vn.memay.support.OrderTestSupport;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Bidirectional sync between customer profile and open orders / bills. */
class CustomerOrderSyncTest extends OrderTestSupport {
 @Autowired CustomerService customers;@Autowired OrderDraftService drafts;@Autowired OrderShippingService shipping;
 private long bare(){return jdbc.queryForObject("insert into customer(full_name,created_by) values('Bare customer',?) returning id",Long.class,owner.getId());}
 private long order(long customer){return Long.parseLong(drafts.create(new CreateRequest(Long.toString(customer),"IMMEDIATE",UUID.randomUUID()),owner).id());}
 private void fill(long customer,String name,String phone,String address){
  var c=customers.detail(customer,owner);
  customers.update(customer,new CustomerDtos.UpdateRequest(name,phone,address,null,null,null,null,c.version(),null,null),owner);
 }
 private ShippingRequest billReq(long version,String name,String phone,String address,String provider,Boolean sync){
  return new ShippingRequest(version,UUID.randomUUID(),name,phone,address,25000L,500L,true,true,125000L,true,"PP_CASH","RECIPIENT",null,0L,null,provider,sync);
 }
 @Test void syncsCustomerProfileToOpenOrdersIncludingPackingAndPreservesCustomRecipients(){
  long c=bare();long draftOrder=order(c);long customOrder=order(c);long packing=order(c);long completed=order(c);
  jdbc.update("update orders set recipient_name='Gift Receiver',recipient_phone='0999000111',shipping_address='Typed for relative' where id=?",customOrder);
  jdbc.update("update orders set status='COMPLETED',completed_at=current_timestamp where id=?",completed);
  manual(packing,100000,1,300);
  long pv=orders.require(packing,false).version();
  shipping.finalizeOrder(packing,billReq(pv,"Bare customer","0900111222","Temp address","JNT",false),owner);
  long beforeDraft=orders.require(draftOrder,false).version();
  long beforePacking=orders.require(packing,false).version();

  // First fill from customer: bare customer -> phone/addr filled everywhere except custom fields; packing matches old bare name & gets updated phone? Wait: packing had 0900111222 synced into customer!
  var custAfterBill=customers.detail(c,owner);
  assertThat(custAfterBill.phone()).isEqualTo("0900111222");
  assertThat(custAfterBill.defaultAddress()).isEqualTo("Temp address");

  // Now update customer's name, phone and address; draftOrder and packing matched the previous customer values, customOrder did not.
  fill(c,"Updated Customer","0912345678","12 New street");
  var oDraft=orders.require(draftOrder,false);
  assertThat(oDraft.customerNameSnapshot()).isEqualTo("Updated Customer");
  assertThat(oDraft.customerPhoneSnapshot()).isEqualTo("0912345678");
  assertThat(oDraft.recipientName()).isEqualTo("Updated Customer");
  assertThat(oDraft.recipientPhone()).isEqualTo("0912345678");
  assertThat(oDraft.shippingAddress()).isEqualTo("12 New street");
  assertThat(oDraft.version()).isEqualTo(beforeDraft+1);

  var oCustom=orders.require(customOrder,false);
  assertThat(oCustom.customerNameSnapshot()).isEqualTo("Updated Customer");
  assertThat(oCustom.customerPhoneSnapshot()).isEqualTo("0912345678");
  assertThat(oCustom.recipientName()).isEqualTo("Gift Receiver");
  assertThat(oCustom.recipientPhone()).isEqualTo("0999000111");
  assertThat(oCustom.shippingAddress()).isEqualTo("Typed for relative");

  var oPacking=orders.require(packing,false);
  assertThat(oPacking.recipientName()).isEqualTo("Updated Customer");
  assertThat(oPacking.recipientPhone()).isEqualTo("0912345678");
  assertThat(oPacking.shippingAddress()).isEqualTo("12 New street");
  assertThat(oPacking.version()).isEqualTo(beforePacking+1);
  var snap=oPacking.shipments().getFirst().shippingSnapshot();
  assertThat(snap.get("recipientName")).isEqualTo("Updated Customer");
  assertThat(snap.get("recipientPhone")).isEqualTo("0912345678");
  assertThat(snap.get("shippingAddress")).isEqualTo("12 New street");

  var oDone=orders.require(completed,false);
  assertThat(oDone.customerNameSnapshot()).isEqualTo("Bare customer");
  assertThat(oDone.recipientPhone()).isNull();
  assertThat(oDone.shippingAddress()).isNull();
 }
 @Test void clearingCustomerPhoneOrAddressDoesNotBreakReadyToShip(){
  long c=customer();long packing=order(c);manual(packing,100000,1,300);
  long v=orders.require(packing,false).version();
  shipping.finalizeOrder(packing,billReq(v,"Synthetic customer","0901234567","Synthetic address","JNT",null),owner);
  fill(c,"Synthetic customer",null,null);
  var o=orders.require(packing,false);
  assertThat(o.recipientPhone()).isEqualTo("0901234567");
  assertThat(o.shippingAddress()).isEqualTo("Synthetic address");
  assertThat(o.customerPhoneSnapshot()).isNull();
 }
 @Test void saveBillAndFinalizeSyncToCustomerWithOptInOverwriteAndNonBlockingDuplicateWarning(){
  // Pre-existing customer with the phone we will later enter on bare's bill.
  long other=bare();
  fill(other,"Khách Trùng","0988777666","Other addr");

  long c=bare();long o1=order(c);long o2=order(c);
  manual(o1,100000,1,200);
  long v1=orders.require(o1,false).version();

  // Save draft bill on o1: auto-fills blank phone & address onto customer and sibling o2, and returns duplicate warning!
  var res1=shipping.saveBill(o1,billReq(v1,"Bare customer","0988777666","Bill Addr 1","JNT",false),owner);
  assertThat(res1.duplicatePhoneMatches()).hasSize(1);
  assertThat(res1.duplicatePhoneMatches().getFirst().id()).isEqualTo(Long.toString(other));
  assertThat(res1.duplicatePhoneMatches().getFirst().fullName()).isEqualTo("Khách Trùng");

  var cDetail=customers.detail(c,owner);
  assertThat(cDetail.phone()).isEqualTo("0988777666");
  assertThat(cDetail.defaultAddress()).isEqualTo("Bill Addr 1");
  assertThat(orders.require(o1,false).customerPhoneSnapshot()).isEqualTo("0988777666");
  assertThat(orders.require(o2,false).recipientPhone()).isEqualTo("0988777666");
  assertThat(orders.require(o2,false).shippingAddress()).isEqualTo("Bill Addr 1");

  // Changing phone/address on bill WITHOUT syncCustomerProfile leaves existing customer profile untouched.
  long v1b=orders.require(o1,false).version();
  var res2=shipping.saveBill(o1,billReq(v1b,"Gift Receiver","0911222333","Gift Addr","JNT",false),owner);
  assertThat(res2.duplicatePhoneMatches()).isEmpty();
  assertThat(customers.detail(c,owner).fullName()).isEqualTo("Bare customer");
  assertThat(customers.detail(c,owner).phone()).isEqualTo("0988777666");
  assertThat(customers.detail(c,owner).defaultAddress()).isEqualTo("Bill Addr 1");

  // Finalizing WITH syncCustomerProfile=true overwrites customer fullName/phone/address and propagates to o2.
  long v1c=orders.require(o1,false).version();
  var res3=shipping.finalizeOrder(o1,billReq(v1c,"Hương Thi","0922333444","New Primary Addr","JNT",true),owner);
  assertThat(res3.duplicatePhoneMatches()).isEmpty();
  var cAfter=customers.detail(c,owner);
  assertThat(cAfter.fullName()).isEqualTo("Hương Thi");
  assertThat(cAfter.phone()).isEqualTo("0922333444");
  assertThat(cAfter.defaultAddress()).isEqualTo("New Primary Addr");
  var o2After=orders.require(o2,false);
  assertThat(o2After.customerNameSnapshot()).isEqualTo("Hương Thi");
  assertThat(o2After.recipientName()).isEqualTo("Hương Thi");
  assertThat(o2After.recipientPhone()).isEqualTo("0922333444");
  assertThat(o2After.shippingAddress()).isEqualTo("New Primary Addr");

  // PICKUP never clears customer's defaultAddress when syncCustomerProfile=true.
  long v1d=orders.require(o1,false).version();
  shipping.updateShipping(o1,billReq(v1d,"Hương Thi Pick","0922333444","","PICKUP",true),owner);
  assertThat(customers.detail(c,owner).fullName()).isEqualTo("Hương Thi Pick");
  assertThat(customers.detail(c,owner).defaultAddress()).isEqualTo("New Primary Addr");
 }
 @Test void draftUpdateSyncsToCustomerAndReplayKeepsWarnings(){
  long other=bare();fill(other,"Khách Trùng","0977666555",null);
  long c=bare();long o=order(c);long v=orders.require(o,false).version();
  UUID reqId=UUID.randomUUID();
  var req=new UpdateRequest(v,reqId,Long.toString(c),"IMMEDIATE",null,"Bare customer","0977666555","Via Edit Addr",null,null,false,false);
  var first=drafts.update(o,req,owner);
  var replay=drafts.update(o,req,owner);
  assertThat(first.duplicatePhoneMatches()).hasSize(1);
  assertThat(replay).isEqualTo(first);
  assertThat(customers.detail(c,owner).phone()).isEqualTo("0977666555");
  assertThat(customers.detail(c,owner).defaultAddress()).isEqualTo("Via Edit Addr");
 }
}
