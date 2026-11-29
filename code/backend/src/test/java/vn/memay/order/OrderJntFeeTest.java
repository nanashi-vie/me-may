package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderShippingTestSupport;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
/** Owner 29/11/2026: J&T fees, suggested customer fee and COD to type into J&T. */
class OrderJntFeeTest extends OrderShippingTestSupport {
 @Autowired OrderQueryService queries;
 @Test void quoteUsesSavedGoodsAndPaidMoney(){
  long id=sale(1);deposit(id,1,100000);
  var q=queries.shippingQuote(id,5747L,38000L,"JNT","RECIPIENT",owner);
  assertThat(q.actualFee()).isEqualTo(38000);assertThat(q.insuranceFee()).isEqualTo(540);assertThat(q.jntTotal()).isEqualTo(38540);
  assertThat(q.customerFeeSuggestion()).isEqualTo(34000);
  assertThat(q.codSuggestion()).isEqualTo(500000-100000+38000-38540);
 }
 @Test void quoteIsEmptyForOtherCarriersAndRejectsBadNumbers(){
  long id=sale(1);
  assertThat(queries.shippingQuote(id,1000L,20000L,"SPX","RECIPIENT",owner).jntTotal()).isNull();
  assertThatThrownBy(()->queries.shippingQuote(id,0L,null,"JNT",null,owner)).isInstanceOf(AdminApiException.class);
  assertThatThrownBy(()->queries.shippingQuote(id,1000L,-1L,"JNT",null,owner)).isInstanceOf(AdminApiException.class);
 }
 @Test void finalizedJntSnapshotKeepsTheFees(){
  long id=readyOrder();
  assertThat(orders.require(id,false).shipments().getFirst().shippingSnapshot())
   .containsEntry("jntActualFee",20000).containsEntry("jntInsuranceFee",540).containsEntry("jntTotalFee",20540);
 }
 @Test void spxSnapshotHasNoJntFees(){
  long id=sale(1);
  shipping.finalizeOrder(id,new ShippingRequest(1L,UUID.randomUUID(),"Synthetic receiver","0901234567","Synthetic address",30000L,300L,true,true,0L,true,"PP_CASH","RECIPIENT",null,0L,null,"SPX"),owner);
  assertThat(orders.require(id,false).shipments().getFirst().shippingSnapshot()).doesNotContainKey("jntTotalFee");
 }
}
