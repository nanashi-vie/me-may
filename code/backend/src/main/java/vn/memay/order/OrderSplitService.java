package vn.memay.order;
import org.springframework.stereotype.Service;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookStockService;
import vn.memay.common.AdminApiException;
import java.sql.Timestamp;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.order.OrderValidation.*;
/**
 * Owner 16/12/2026: chosen books of a draft or kept order move to a new order of the same customer, in one save.
 * Held copies and received money change hands directly, so the sellable stock never moves and nobody is asked to pay twice.
 */
@Service
public class OrderSplitService {
 static final int NOTE_MAX=1000;
 private final OrderRepository db;private final OrderMutations mutations;private final OrderDraftService drafts;private final OrderInventory inventory;private final BookStockService stock;private final OrderLotService lots;
 public OrderSplitService(OrderRepository db,OrderMutations mutations,OrderDraftService drafts,OrderInventory inventory,BookStockService stock,OrderLotService lots){this.db=db;this.mutations=mutations;this.drafts=drafts;this.inventory=inventory;this.stock=stock;this.lots=lots;}

 public MutationResult split(long id,SplitRequest r,AdminUser actor){return mutations.runWithWarnings(actor,"ORDER_SPLIT",id,r.meta(),r,()->{
  lots.hold(); // A split line copies its lot name.
  var d=db.require(id,false);transition(d.status()==Status.DRAFT||d.status()==Status.KEEPING);boolean kept=d.status()==Status.KEEPING;
  var moved=chosen(d,r.items());
  long money=number(r.transferAmount(),"transferAmount",0,d.totals().paidAmount());
  stock.lockAll(new ArrayList<>(inventory.desired(id).keySet()));if(kept)inventory.verify(id,"ACTIVE");
  var now=Timestamp.from(db.clock.instant());
  // Not through OrderDraftService.create: an archived customer's open order can still be split.
  long created=db.jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,customer_phone_snapshot,status,fulfillment_type,keep_started_at,keep_until,keep_extension_count,required_deposit_vnd,recipient_name,recipient_phone,shipping_address,shipping_provider,created_by,created_at,updated_at) select customer_id,customer_code_snapshot,customer_name_snapshot,customer_phone_snapshot,status,fulfillment_type,keep_started_at,keep_until,keep_extension_count,required_deposit_vnd,recipient_name,recipient_phone,shipping_address,shipping_provider,?,?,? from orders where id=? returning id",Long.class,actor.getId(),now,now,id);
  for(var e:moved.entrySet()){var item=e.getKey();long line=Long.parseLong(item.id()),quantity=e.getValue();
   if(quantity==item.quantity()){db.jdbc.update("update order_items set order_id=? where id=? and order_id=?",created,line,id);continue;}
   db.jdbc.update("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,manual_match_override_reason,manual_match_evidence,created_by,added_at,sold_on,lot_label,category_id,flash_sale_campaign_id,checked_at,checked_by,combo_id) select ?,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,?,unit_weight_grams,manual_match_override_reason,manual_match_evidence,created_by,added_at,sold_on,lot_label,category_id,flash_sale_campaign_id,checked_at,checked_by,combo_id from order_items where id=?",created,quantity,line);
   db.jdbc.update("update order_items set quantity=quantity-? where id=?",quantity,line);
  }
  inventory.moveHeld(id,created);if(kept){inventory.verify(id,"ACTIVE");inventory.verify(created,"ACTIVE");}
  String newCode=db.jdbc.queryForObject("select order_code from orders where id=?",String.class,created);
  if(money>0){var pair=UUID.randomUUID();
   transfer(id,PaymentType.TRANSFER_OUT,money,pair,newCode,now,actor);transfer(created,PaymentType.TRANSFER_IN,money,pair,d.orderCode(),now,actor);
  }
  db.note(id,"ORDER_SPLIT",note("Tách sang "+newCode,moved,money),r.meta(),actor);
  db.note(created,"ORDER_SPLIT",note("Tách từ "+d.orderCode(),moved,money),r.meta(),actor);
  drafts.refresh(id,true,true);drafts.refresh(created,true,true);
  mutations.touchOther(actor,"ORDER_SPLIT",null,created);
  return new OrderMutations.WriteResult(id,List.of(),new CreatedOrder(Long.toString(created),newCode));
 });}

 /** The lines to move and how many copies of each, in request order; at least one copy has to stay behind. */
 private static Map<OrderItem,Long> chosen(OrderDetail d,List<SplitItem> items){
  if(items==null||items.isEmpty())throw AdminApiException.field("items","Chọn ít nhất một cuốn để tách");
  var byId=new HashMap<String,OrderItem>();for(var i:d.items())byId.put(i.id(),i);
  var result=new LinkedHashMap<OrderItem,Long>();long copies=0;
  for(int n=0;n<items.size();n++){var wanted=items.get(n);var item=wanted==null?null:byId.get(wanted.itemId());
   if(item==null)throw new AdminApiException(404,"not_found");
   long quantity=number(wanted.quantity(),"items["+n+"].quantity",1,item.quantity());
   if(result.put(item,quantity)!=null)throw AdminApiException.field("items","Mỗi dòng sách chỉ chọn một lần");
   copies+=quantity;
  }
  if(copies==d.totalQuantity())throw AdminApiException.field("items","Đơn cũ phải còn ít nhất một cuốn");
  return result;
 }
 private void transfer(long order,PaymentType type,long amount,UUID pair,String otherCode,Timestamp now,AdminUser actor){
  db.jdbc.update("insert into order_payments(order_id,transaction_type,amount,occurred_at,created_by,created_at,transfer_id,transfer_order_code) values(?,?,?,?,?,?,?,?)",order,type.name(),amount,now,actor.getId(),now,pair,otherCode);
 }
 /** Long book lists are cut; the other order's code and the money always stay. */
 private static String note(String head,Map<OrderItem,Long> moved,long money){
  var names=new ArrayList<String>();moved.forEach((i,quantity)->names.add(OrderDraftService.shorten(i.titleSnapshot())+" ×"+quantity));
  String body=String.join("; ",names),tail=money>0?". Chuyển "+OrderDraftService.vnd(money):"";int room=NOTE_MAX-head.length()-2-tail.length();
  return head+": "+(body.length()<=room?body:body.substring(0,room-1)+"…")+tail;
 }
}
