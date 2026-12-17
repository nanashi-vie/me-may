package vn.memay.order;
import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import static vn.memay.order.OrderDtos.*;
@Component
public class OrderRepository {
 final JdbcTemplate jdbc;final ObjectMapper json;final Clock clock;
 public OrderRepository(JdbcTemplate jdbc,ObjectMapper json,Clock clock){this.jdbc=jdbc;this.json=json;this.clock=clock;}
 public Optional<OrderDetail> find(long id,boolean lock){return find(id,lock,false);}
 /** The contact channel is only for the detail page; it rides on the same query, never on locked or internal reads. */
 private Optional<OrderDetail> find(long id,boolean lock,boolean channel){
  var rows=jdbc.queryForList(channel
   ?"select o.*,"+CHANNEL+",c.full_name customer_live_name,c.phone customer_live_phone,c.default_address customer_live_address from orders o left join customer c on c.id=o.customer_id where o.id=? and o.deleted_at is null"
   :"select * from orders where id=? and deleted_at is null"+(lock?" for update":""),id);
  if(rows.isEmpty())return Optional.empty();var r=rows.getFirst();var items=items(id);var payments=payments(id);
  var totals=OrderValidation.totals(items.stream().map(OrderItem::value).toList(),nullableLong(r,"shipping_fee"),payments.stream().map(OrderPayment::value).toList());
  var profile=channel&&r.get("customer_live_name")!=null?new CustomerProfile(str(r,"customer_live_name"),str(r,"customer_live_phone"),str(r,"customer_live_address")):null;
  return Optional.of(new OrderDetail(str(r,"id"),str(r,"order_code"),str(r,"customer_id"),str(r,"customer_code_snapshot"),str(r,"customer_name_snapshot"),str(r,"customer_phone_snapshot"),Status.valueOf(str(r,"status")),str(r,"fulfillment_type"),lng(r,"version"),time(r,"created_at"),time(r,"updated_at"),time(r,"keep_started_at"),time(r,"keep_until"),(int)lng(r,"keep_extension_count"),lng(r,"required_deposit_vnd"),str(r,"recipient_name"),str(r,"recipient_phone"),str(r,"shipping_address"),nullableLong(r,"shipping_fee"),nullableLong(r,"parcel_weight_grams"),Boolean.TRUE.equals(r.get("parcel_weight_overridden")),Boolean.TRUE.equals(r.get("parcel_weight_needs_review")),lng(r,"cod_amount"),Boolean.TRUE.equals(r.get("cod_needs_review")),nullableLong(r,"declared_value"),str(r,"shipping_payment_type"),str(r,"customer_payment_mode"),str(r,"tracking_code"),str(r,"shipping_provider"),items,payments,shipments(id),notes(id),returns(id),totals,items.stream().mapToLong(OrderItem::quantity).sum(),clock.instant(),time(r,"completed_at"),time(r,"cancelled_at"),r.get("channel_type")==null?null:new CustomerChannel(str(r,"channel_type"),str(r,"channel_value")),profile));
 }
 /** One contact handle from the live customer profile: TikTok, Threads, Zalo, Facebook, then Instagram. Needs customer alias {@code c}. */
 public static final String CHANNEL="case when nullif(btrim(c.tiktok_id),'') is not null then 'TIKTOK' when nullif(btrim(c.threads_id),'') is not null then 'THREADS' when nullif(btrim(c.zalo_name),'') is not null then 'ZALO' when nullif(btrim(c.facebook_name),'') is not null then 'FACEBOOK' when nullif(btrim(c.instagram_id),'') is not null then 'INSTAGRAM' end channel_type,coalesce(nullif(btrim(c.tiktok_id),''),nullif(btrim(c.threads_id),''),nullif(btrim(c.zalo_name),''),nullif(btrim(c.facebook_name),''),nullif(btrim(c.instagram_id),'')) channel_value";
 /** The order as the detail page shows it, with the customer's contact channel. */
 public OrderDetail requireDetail(long id){return find(id,false,true).orElseThrow(()->new vn.memay.common.AdminApiException(404,"not_found"));}
 public OrderDetail require(long id,boolean lock){return find(id,lock).orElseThrow(()->new vn.memay.common.AdminApiException(404,"not_found"));}
 public List<OrderItem> items(long id){return jdbc.query("select i.*,exists(select 1 from book_media m where m.book_copy_id=i.book_copy_id and m.role='FRONT' and m.state='ACTIVE') has_cover,c.code category_code,c.name category_name,fc.name flash_sale_campaign_name,(i.book_copy_id is not null and (select o.status from orders o where o.id=i.order_id)='DRAFT' and coalesce((select r.quantity from order_reservation r where r.order_id=i.order_id and r.book_copy_id=i.book_copy_id and r.state='ACTIVE'),0)<sum(i.quantity) over(partition by i.book_copy_id)) stock_short from order_items i left join category c on c.id=i.category_id left join flash_sale_campaign fc on fc.id=i.flash_sale_campaign_id where i.order_id=? order by i.sold_on,i.id",(r,n)->new OrderItem(r.getString("id"),r.getString("source_type"),r.getString("book_copy_id"),r.getString("listing_id"),r.getString("book_code_snapshot"),r.getString("title_snapshot"),r.getLong("unit_price_vnd"),r.getLong("quantity"),r.getObject("unit_weight_grams",Long.class),r.getTimestamp("added_at").toInstant(),r.getBoolean("has_cover")?"/api/v1/admin/books/"+r.getString("book_copy_id")+"/media/FRONT/content":null,r.getObject("sold_on",java.time.LocalDate.class),r.getString("lot_label"),r.getString("category_code"),r.getString("category_name"),r.getString("flash_sale_campaign_id"),r.getString("flash_sale_campaign_name"),r.getTimestamp("checked_at")==null?null:r.getTimestamp("checked_at").toInstant(),r.getBoolean("stock_short")),id);}
 public List<OrderPayment> payments(long id){return jdbc.query("select * from order_payments where order_id=? order by id",(r,n)->new OrderPayment(r.getString("id"),PaymentType.valueOf(r.getString("transaction_type")),r.getLong("amount"),r.getTimestamp("occurred_at").toInstant(),r.getString("note"),r.getString("created_by"),r.getTimestamp("created_at").toInstant(),r.getTimestamp("voided_at")==null?null:r.getTimestamp("voided_at").toInstant(),r.getString("void_reason"),r.getString("proof_key")!=null,r.getString("transfer_order_code")),id);}
 @SuppressWarnings("unchecked") public List<Shipment> shipments(long id){return jdbc.query("select * from order_shipments where order_id=? order by attempt_no",(r,n)->new Shipment(r.getString("id"),r.getInt("attempt_no"),r.getString("state"),json.readValue(r.getString("shipping_snapshot"),Map.class),r.getString("tracking_code"),r.getTimestamp("handed_over_at")==null?null:r.getTimestamp("handed_over_at").toInstant(),r.getTimestamp("failed_at")==null?null:r.getTimestamp("failed_at").toInstant(),r.getString("failure_reason"),r.getTimestamp("created_at").toInstant()),id);}
 public static String str(Map<String,Object> r,String k){return r.get(k)==null?null:r.get(k).toString();}
 public static long lng(Map<String,Object> r,String k){return r.get(k)==null?0:((Number)r.get(k)).longValue();}
 public static Long nullableLong(Map<String,Object> r,String k){return r.get(k)==null?null:((Number)r.get(k)).longValue();}
 public static Instant time(Map<String,Object> r,String k){return r.get(k)==null?null:((Timestamp)r.get(k)).toInstant();}
 public List<ActionNote> notes(long id){return jdbc.query("select * from order_action_notes where order_id=? order by id",(r,n)->new ActionNote(r.getString("id"),r.getString("operation"),r.getString("reason"),r.getLong("order_version"),r.getString("actor_id"),r.getTimestamp("created_at").toInstant(),r.getString("item_id"),r.getString("book_code_snapshot"),r.getString("title_snapshot"),r.getObject("quantity_removed",Long.class)),id);}
 public void note(long id,String operation,String reason,MutationMeta meta,vn.memay.auth.AdminUser actor){jdbc.update("insert into order_action_notes(order_id,operation,reason,order_version,request_id,actor_id,created_at) select id,?,?,version+1,?,?,? from orders where id=?",operation,reason,meta.requestId(),actor.getId(),Timestamp.from(clock.instant()),id);}

 public void noteItem(long id,String operation,String reason,MutationMeta meta,vn.memay.auth.AdminUser actor,OrderItem item,long removed){jdbc.update("insert into order_action_notes(order_id,operation,reason,order_version,request_id,actor_id,created_at,item_id,book_code_snapshot,title_snapshot,quantity_removed) select id,?,?,version+1,?,?,?,?,?,?,? from orders where id=?",operation,reason,meta.requestId(),actor.getId(),Timestamp.from(clock.instant()),Long.parseLong(item.id()),item.bookCodeSnapshot(),item.titleSnapshot(),removed,id);}

 public List<OrderReturn> returns(long id){return jdbc.query("select * from order_returns where order_id=? order by id",(r,n)->new OrderReturn(r.getString("id"),r.getString("item_id"),r.getLong("quantity_received"),r.getLong("quantity_restocked"),r.getString("reason"),r.getString("created_by"),r.getTimestamp("created_at").toInstant()),id);}

}
