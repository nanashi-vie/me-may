package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderTestSupport;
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
}
