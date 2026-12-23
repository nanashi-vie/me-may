package vn.memay.order;
import org.springframework.stereotype.Service;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import java.time.*;
import java.sql.Timestamp;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.order.OrderValidation.*;
@Service
public class OrderKeepService {
 private final OrderRepository db;private final OrderMutations mutations;private final OrderInventory inventory;
 public OrderKeepService(OrderRepository db,OrderMutations mutations,OrderInventory inventory){this.db=db;this.mutations=mutations;this.inventory=inventory;}
 public MutationResult keep(long id,KeepRequest r,AdminUser actor){return mutations.run(actor,"KEEP",id,r.meta(),r,()->{
  var d=db.require(id,false);transition(d.status()==Status.DRAFT);requireItems(d);
  // A keep needs the standard deposit, or the whole book total when the books cost less (02/12/2026).
  if(d.totals().paidAmount()<Math.min(d.requiredDepositVnd(),d.totals().goodsTotal())){
   if(!Boolean.TRUE.equals(r.allowInsufficientDeposit()))throw new AdminApiException(409,"deposit_required");
   String reason=text(r.reason(),"reason",1000,true);db.jdbc.update("update orders set deposit_override_reason=?,deposit_override_by=?,deposit_override_at=? where id=?",reason,actor.getId(),Timestamp.from(db.clock.instant()),id);db.note(id,"KEEP_OVERRIDE",reason,r.meta(),actor);
  }
  inventory.sync(id,actor);var started=db.clock.instant();db.jdbc.update("update orders set status='KEEPING',keep_started_at=?,keep_until=? where id=?",Timestamp.from(started),Timestamp.from(keepUntil(started,14)),id);return id;
 });}
 public MutationResult extend(long id,ExtendRequest r,AdminUser actor){return mutations.run(actor,"EXTEND_KEEP",id,r.meta(),r,()->{
  var d=db.require(id,false);transition(d.status()==Status.KEEPING&&d.keepStartedAt()!=null&&d.keepUntil()!=null);
  Instant until;try{until=LocalDate.parse(r.keepUntilDate()).plusDays(1).atStartOfDay(ZONE).toInstant();}catch(RuntimeException e){throw AdminApiException.field("keepUntilDate","Ngày gia hạn không hợp lệ");}
  if(!until.isAfter(d.keepUntil())||until.isAfter(keepUntil(d.keepStartedAt(),30)))throw AdminApiException.field("keepUntilDate","Hạn mới phải sau hạn cũ và không vượt 30 ngày từ đầu");
  String reason=text(r.reason(),"reason",1000,true);db.jdbc.update("update orders set keep_until=?,keep_extension_count=keep_extension_count+1 where id=?",Timestamp.from(until),id);db.note(id,"EXTEND_KEEP",reason,r.meta(),actor);return id;
 });}
 public MutationResult reopen(long id,ReasonRequest r,AdminUser actor){return mutations.run(actor,"REOPEN",id,r.meta(),r,()->{
  var d=db.require(id,false);boolean completed=reopenableCompleted(d);transition(completed||d.status()==Status.READY_TO_SHIP&&!everShipped(d));String reason=text(r.reason(),"reason",1000,true);
  if(completed){ // Parcel still at the shop: undo the hand-over, then reopen like an unsent order.
   inventory.verify(id,"CONSUMED");db.jdbc.update("update order_reservation set state='ACTIVE',updated_at=current_timestamp where order_id=? and state='CONSUMED'",id);
   db.jdbc.update("update order_shipments set state='ABORTED' where order_id=? and state='HANDED_OVER'",id);
   db.jdbc.update("update orders set tracking_code=null,completed_at=null,completed_by=null where id=?",id);
  }
  // Always back to keeping with the stock still held. A running keep keeps its deadline; one that never started, or already ran out, gets 14 days from now.
  inventory.verify(id,"ACTIVE");var started=db.clock.instant();boolean kept=d.keepStartedAt()!=null&&d.keepUntil()!=null&&d.keepUntil().isAfter(started);
  db.jdbc.update("update orders set status='KEEPING',keep_started_at=?,keep_until=?,declared_value=null,cod_needs_review=true where id=?",Timestamp.from(kept?d.keepStartedAt():started),Timestamp.from(kept?d.keepUntil():keepUntil(started,14)),id);
  db.jdbc.update("update order_shipments set state='ABORTED' where order_id=? and state='PLANNED'",id);db.note(id,"REOPEN",reason,r.meta(),actor);return id;
 });}
 public MutationResult cancel(long id,ReasonRequest r,AdminUser actor){return mutations.run(actor,"CANCEL",id,r.meta(),r,()->{
  var d=db.require(id,false);transition((d.status()==Status.DRAFT||d.status()==Status.KEEPING||d.status()==Status.READY_TO_SHIP)&&!everShipped(d));
  String reason=text(r.reason(),"reason",1000,true);inventory.release(id,actor);db.jdbc.update("update orders set status='CANCELLED',cancelled_at=?,cancelled_by=?,cancellation_reason=? where id=?",Timestamp.from(db.clock.instant()),actor.getId(),reason,id);
  db.jdbc.update("update order_shipments set state='ABORTED' where order_id=? and state='PLANNED'",id);db.note(id,"CANCEL",reason,r.meta(),actor);return id;
 });}
 /** A hand-over that still counts: one undone by reopening a completed order (ABORTED) does not. */
 static boolean everShipped(OrderDetail d){return d.shipments().stream().anyMatch(s->s.handedOverAt()!=null&&!"ABORTED".equals(s.state()));}
 private static boolean reopenableCompleted(OrderDetail d){
  if(d.status()!=Status.COMPLETED||OrderShippingService.PICKUP.equals(d.shippingProvider()))return false;
  // The latest attempt is the only live hand-over: a legacy resend leaves a FAILED one that would block re-finalizing.
  // Returned orders are CANCELLED, so the status check already excludes them.
  var live=d.shipments().stream().filter(s->s.handedOverAt()!=null&&!"ABORTED".equals(s.state())).toList();
  return live.size()==1&&"HANDED_OVER".equals(live.getFirst().state())&&d.shipments().stream().mapToInt(Shipment::attemptNo).max().orElse(0)==live.getFirst().attemptNo();
 }
 static void requireItems(OrderDetail d){if(d.items().isEmpty())throw AdminApiException.field("items","Thêm ít nhất một cuốn");if(d.items().stream().anyMatch(i->i.unitWeightGrams()==null))throw AdminApiException.field("unitWeightGrams","Bổ sung trọng lượng từng cuốn");}
}
