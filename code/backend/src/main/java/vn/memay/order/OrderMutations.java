package vn.memay.order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.audit.AuditService;
import vn.memay.common.AdminApiException;
import java.util.*;
import java.util.function.LongSupplier;
import java.util.function.Supplier;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import static vn.memay.order.OrderDtos.*;
@Service
public class OrderMutations {
 private final OrderRepository db;private final AuditService audit;
 public OrderMutations(OrderRepository db,AuditService audit){this.db=db;this.audit=audit;}
 public void requireOwner(AdminUser actor){requireOwner(actor,true);}
 public void requireOwner(AdminUser actor,boolean lock){
  if(actor==null||actor.getId()==null||db.jdbc.queryForList("select id from admin_user where id=? and active=true and role='OWNER'"+(lock?" for share":""),Long.class,actor.getId()).isEmpty())throw new AdminApiException(403,"forbidden");
 }
 /** A split only adds an order of the customer, but that insert also waits for the customer row; a void can lock two orders of that customer. */
 private static final Set<String> CUSTOMER_SYNC_OPS=Set.of("ORDER_SPLIT","PAYMENT_VOID","BILL_SAVE","FINALIZE","SHIPPING_UPDATE","UPDATE");
 public record WriteResult(long orderId,List<DuplicateCustomerMatch> duplicatePhoneMatches,CreatedOrder createdOrder,CreatedBook createdBook){
  public WriteResult(long orderId){this(orderId,List.of());}
  public WriteResult(long orderId,List<DuplicateCustomerMatch> duplicatePhoneMatches){this(orderId,duplicatePhoneMatches,null);}
  public WriteResult(long orderId,List<DuplicateCustomerMatch> duplicatePhoneMatches,CreatedOrder createdOrder){this(orderId,duplicatePhoneMatches,createdOrder,null);}
 }
 @Transactional
 public MutationResult run(AdminUser actor,String operation,Long orderId,MutationMeta meta,Object payload,LongSupplier write){
  return runWithWarnings(actor,operation,orderId,meta,payload,()->new WriteResult(write.getAsLong()));
 }
 /** lockFirst takes the rows a command needs besides its own order, before that order is locked. */
 @Transactional
 public MutationResult run(AdminUser actor,String operation,Long orderId,MutationMeta meta,Object payload,Runnable lockFirst,LongSupplier write){
  return run(actor,operation,orderId,meta,payload,lockFirst,()->new WriteResult(write.getAsLong()));
 }
 @Transactional
 public MutationResult runWithWarnings(AdminUser actor,String operation,Long orderId,MutationMeta meta,Object payload,Supplier<WriteResult> write){
  return run(actor,operation,orderId,meta,payload,()->{},write);
 }
 @Transactional
 public MutationResult runWithWarnings(AdminUser actor,String operation,Long orderId,MutationMeta meta,Object payload,Runnable lockFirst,Supplier<WriteResult> write){
  return run(actor,operation,orderId,meta,payload,lockFirst,write);
 }
 private MutationResult run(AdminUser actor,String operation,Long orderId,MutationMeta meta,Object payload,Runnable lockFirst,Supplier<WriteResult> write){
  requireOwner(actor);
  if(meta==null||meta.requestId()==null||orderId!=null&&(meta.version()==null||meta.version()<0))throw new AdminApiException(400,"invalid_request");
  Object fields=db.json.convertValue(payload,Object.class);
  if (payload instanceof OrderDtos.ShippingRequest request && fields instanceof Map<?,?> map){
   if(request.customerPaymentMode()==null)map.remove("customerPaymentMode"); // Retain fingerprints of pre-V37 requests.
   if(request.syncCustomerProfile()==null)map.remove("syncCustomerProfile"); // Retain fingerprints of pre-V48 requests.
  }
  if (payload instanceof OrderDtos.UpdateRequest request && request.syncCustomerProfile()==null && fields instanceof Map<?,?> map)
   map.remove("syncCustomerProfile");
  if (payload instanceof SplitRequest && fields instanceof Map<?,?> map){ // Retain fingerprints of splits sent before 23/12/2026.
   if(map.get("targetOrderId")==null)map.remove("targetOrderId");if(map.get("targetVersion")==null)map.remove("targetVersion");
  }
  if (payload instanceof OrderDtos.ItemRequest && fields instanceof Map<?,?> map){ // Retain fingerprints of pre-V41 requests.
   if(map.get("soldOn")==null)map.remove("soldOn");if(map.get("lotLabel")==null)map.remove("lotLabel");if(map.get("categoryCode")==null)map.remove("categoryCode");
   if(map.get("addStock")==null)map.remove("addStock");if(map.get("expectedStock")==null)map.remove("expectedStock");if(map.get("expectedReserved")==null)map.remove("expectedReserved");
   if(!Boolean.TRUE.equals(map.get("saveToCatalogue")))map.remove("saveToCatalogue");
  }
  String fingerprint=hash(Arrays.asList(orderId,meta.version(),canonical(fields)));
  db.jdbc.update("insert into order_mutation_receipt(actor_id,operation,request_id,fingerprint) values(?,?,?,?) on conflict do nothing",actor.getId(),operation,meta.requestId(),fingerprint);
  var receipt=db.jdbc.queryForMap("select fingerprint,result_json::text as result from order_mutation_receipt where actor_id=? and operation=? and request_id=? for update",actor.getId(),operation,meta.requestId());
  if(!fingerprint.equals(receipt.get("fingerprint")))throw new AdminApiException(409,"idempotency_conflict");
  if(receipt.get("result")!=null)return db.json.readValue(receipt.get("result").toString(),MutationResult.class);
  // Lock customer before orders to match CustomerService.update lock order and prevent deadlocks.
  if(orderId!=null&&CUSTOMER_SYNC_OPS.contains(operation)){
   var custIds=db.jdbc.queryForList("select customer_id from orders where id=? and deleted_at is null",Long.class,orderId);
   if(!custIds.isEmpty()&&custIds.getFirst()!=null)db.jdbc.queryForList("select id from customer where id=? and deleted_at is null for update",Long.class,custIds.getFirst());
  }
  lockFirst.run();
  var before=orderId==null?null:db.require(orderId,true);
  if(before!=null&&before.version()!=meta.version())throw AdminApiException.conflict(before.version());
  var outcome=write.get();
  long changedId=outcome.orderId();
  if(orderId!=null&&changedId!=orderId)throw new IllegalStateException("Command changed wrong order");
  if(orderId!=null)db.jdbc.update("update orders set version=version+1,updated_at=? where id=?",java.sql.Timestamp.from(db.clock.instant()),orderId);
  var after=db.require(changedId,false);var old=snapshot(before);var fresh=snapshot(after);
  for(String field:List.of("recipientName","recipientPhone","shippingAddress")){
   Object a=before==null?null:switch(field){case "recipientName"->before.recipientName();case "recipientPhone"->before.recipientPhone();default->before.shippingAddress();};
   Object b=switch(field){case "recipientName"->after.recipientName();case "recipientPhone"->after.recipientPhone();default->after.shippingAddress();};
   if(!Objects.equals(a,b))fresh.put(field+"Changed",true);
  }
  audit.recordOrder(actor,changedId,operation,old,fresh,after.version());
  var result=new MutationResult(after.id(),after.orderCode(),after.version(),after.status(),outcome.duplicatePhoneMatches(),outcome.createdOrder(),outcome.createdBook());
  db.jdbc.update("update order_mutation_receipt set order_id=?,result_json=cast(? as jsonb) where actor_id=? and operation=? and request_id=?",changedId,db.json.writeValueAsString(result),actor.getId(),operation,meta.requestId());
  return result;
 }
 /** A command that also changes a second order: one version up and its own audit row; no before means the order is new. */
 void touchOther(AdminUser actor,String operation,OrderDetail before,long id){
  db.jdbc.update("update orders set version=version+1,updated_at=? where id=?",java.sql.Timestamp.from(db.clock.instant()),id);
  var after=db.require(id,false);audit.recordOrder(actor,id,operation,snapshot(before),snapshot(after),after.version());
 }
 public String hash(Object value){
  try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(db.json.writeValueAsString(value).getBytes(StandardCharsets.UTF_8)));}
  catch(java.security.NoSuchAlgorithmException e){throw new IllegalStateException(e);}
 }
 private Object canonical(Object v){
  if(v instanceof Map<?,?> m){var result=new TreeMap<String,Object>();m.forEach((k,x)->result.put(k.toString(),canonical(x)));return result;}
  if(v instanceof List<?> list)return list.stream().map(this::canonical).toList();return v;
 }
 private Map<String,Object> snapshot(OrderDetail d){
  var m=new LinkedHashMap<String,Object>();if(d==null)return m;
  m.put("status",d.status());m.put("fulfillmentType",d.fulfillmentType());m.put("customerId",d.customerId());m.put("keepUntil",d.keepUntil());
  m.put("shippingFee",d.shippingFee());m.put("parcelWeightGrams",d.parcelWeightGrams());m.put("codAmount",d.codAmount());m.put("declaredValue",d.declaredValue());m.put("shippingProvider",d.shippingProvider());m.put("customerPaymentMode",d.customerPaymentMode());m.put("shippingPaymentType",d.shippingPaymentType());
  m.put("orderItems",d.items().stream().map(i->Arrays.asList(i.id(),i.bookCopyId(),i.listingId(),i.unitPriceVnd(),i.quantity(),i.unitWeightGrams(),hash(i.titleSnapshot()),String.valueOf(i.soldOn()),String.valueOf(i.lotLabel()),String.valueOf(i.categoryCode()),String.valueOf(i.comboId()))).toList());
  m.put("orderPayments",d.payments().stream().map(p->Arrays.asList(p.id(),p.transactionType(),p.amount(),p.voidedAt())).toList());
  m.put("orderReturns",d.returns().stream().map(r->List.of(r.id(),r.itemId(),r.quantityReceived(),r.quantityRestocked())).toList());
  m.put("orderNotes",d.notes().stream().map(n->List.of(n.id(),n.operation(),n.version())).toList());
  m.put("orderShipments",d.shipments().stream().map(s->Arrays.asList(s.id(),s.attemptNo(),s.state(),s.trackingCode())).toList());
  return m;
 }
}
