package vn.memay.customer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.order.OrderDraftService;
import vn.memay.support.OrderTestSupport;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Filling a customer's missing phone/address later reaches their open orders (02/12/2026). */
class CustomerOrderSyncTest extends OrderTestSupport {
 @Autowired CustomerService customers;@Autowired OrderDraftService drafts;
 private long bare(){return jdbc.queryForObject("insert into customer(full_name,created_by) values('Bare customer',?) returning id",Long.class,owner.getId());}
 private long order(long customer){return Long.parseLong(drafts.create(new CreateRequest(Long.toString(customer),"IMMEDIATE",UUID.randomUUID()),owner).id());}
 private void fill(long customer){var c=customers.detail(customer,owner);
  customers.update(customer,new CustomerDtos.UpdateRequest(c.fullName(),"0912345678","12 New street",null,null,null,null,c.version(),null,null),owner);}
 @Test void fillsMissingContactOnOpenOrdersOnly(){
  long c=bare();long open=order(c);long typed=order(c);long done=order(c);
  jdbc.update("update orders set shipping_address='Typed for relative' where id=?",typed);
  jdbc.update("update orders set status='CANCELLED',cancelled_at=current_timestamp where id=?",done);
  long before=orders.require(open,false).version();
  fill(c);
  var o=orders.require(open,false);
  assertThat(o.recipientPhone()).isEqualTo("0912345678");assertThat(o.shippingAddress()).isEqualTo("12 New street");
  assertThat(o.customerPhoneSnapshot()).isEqualTo("0912345678");assertThat(o.version()).isEqualTo(before+1);
  var t=orders.require(typed,false);assertThat(t.shippingAddress()).isEqualTo("Typed for relative");assertThat(t.recipientPhone()).isEqualTo("0912345678");
  var d=orders.require(done,false);assertThat(d.recipientPhone()).isNull();assertThat(d.shippingAddress()).isNull();
 }
 @Test void keepsContactAlreadyOnOrder(){
  long c=customer();long id=order(c);long before=orders.require(id,false).version();
  fill(c);
  var o=orders.require(id,false);assertThat(o.recipientPhone()).isEqualTo("0901234567");assertThat(o.shippingAddress()).isEqualTo("Synthetic address");assertThat(o.version()).isEqualTo(before);
 }
}
