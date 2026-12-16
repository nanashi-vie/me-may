package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.support.OrderTestSupport;
import java.util.UUID;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Money moved between two orders counts the same wherever the received amount is shown. */
class OrderTransferTotalsTest extends OrderTestSupport {
 @Autowired OrderQueryService orderQueries;
 private String code(long id){return jdbc.queryForObject("select order_code from orders where id=?",String.class,id);}
 private OrderSummary listed(long id){return orderQueries.list(new OrderFilter(code(id),"ALL",null,null,null,"ALL",0,20,"ALL"),owner).items().stream().filter(o->o.id().equals(Long.toString(id))).findFirst().orElseThrow();}
 private void transfer(long order,String type,long amount,UUID pair,String peer){jdbc.update("insert into order_payments(order_id,transaction_type,amount,occurred_at,created_by,transfer_id,transfer_order_code) values(?,?,?,current_timestamp,?,?,?)",order,type,amount,owner.getId(),pair,peer);}
 @Test void transfersCountInDetailAndList(){
  long from=draft(),to=draft();manual(from,700000,1,250);manual(to,500000,1,250);
  deposit(from,0,1200000);var pair=UUID.randomUUID();
  transfer(from,"TRANSFER_OUT",500000,pair,code(to));transfer(to,"TRANSFER_IN",500000,pair,code(from));
  assertThat(orders.require(from,false).totals().paidAmount()).isEqualTo(700000);
  assertThat(orders.require(to,false).totals().paidAmount()).isEqualTo(500000);
  assertThat(listed(from).totals().paidAmount()).isEqualTo(700000);
  assertThat(listed(to).totals().paidAmount()).isEqualTo(500000);
  assertThat(orders.require(to,false).payments().getFirst().transferOrderCode()).isEqualTo(code(from));
  assertThat(orders.require(from,false).payments().getFirst().transferOrderCode()).isNull();
 }
 @Test void cancelledOrderWhoseMoneyMovedOutIsTrashable(){
  long emptied=draft(),holding=draft(),open=draft();
  deposit(emptied,0,500000);transfer(emptied,"TRANSFER_OUT",500000,UUID.randomUUID(),code(holding));
  transfer(holding,"TRANSFER_IN",500000,UUID.randomUUID(),code(emptied));transfer(open,"TRANSFER_IN",500000,UUID.randomUUID(),code(emptied));
  jdbc.update("update orders set status='CANCELLED' where id in (?,?)",emptied,holding);
  assertThat(listed(emptied).trashable()).isTrue();
  assertThat(listed(holding).trashable()).isFalse();
  assertThat(listed(open).trashable()).isFalse();
 }
}
