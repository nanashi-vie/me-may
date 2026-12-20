package vn.memay.order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import java.sql.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.order.OrderValidation.*;
@Service
@Transactional(readOnly=true)
public class OrderQueryService {
 private final OrderRepository db;private final OrderMutations access;private final CatalogMatchService catalog;
 public OrderQueryService(OrderRepository db,OrderMutations access,CatalogMatchService catalog){this.db=db;this.access=access;this.catalog=catalog;}
 private record Where(String sql,List<Object> args){}
 private static final String END_DATE="((o.keep_until at time zone 'Asia/Ho_Chi_Minh')::date-1)";
 /** A cancelled order with return rows was closed after delivery, not cancelled before it. */
 private static final String RETURNED="(o.status='CANCELLED' and exists(select 1 from order_returns x where x.order_id=o.id))";
 private static final String AGGREGATES=" from orders o left join lateral (select coalesce(sum(quantity),0) qty,coalesce(sum(unit_price_vnd::numeric*quantity),0) subtotal,case when count(*) filter(where unit_weight_grams is null)>0 then null else coalesce(sum(unit_weight_grams::numeric*quantity),0) end weight,max(sold_on) last_sold,count(*) item_lines,count(checked_at) checked_lines from order_items where order_id=o.id) i on true left join lateral(select coalesce(sum(case when transaction_type in ('REFUND','TRANSFER_OUT') then -amount else amount end),0) paid from order_payments where order_id=o.id and voided_at is null) p on true left join lateral(select max(created_at) packing_since from order_shipments where order_id=o.id and state='PLANNED') pk on true";
 /** Packing order with a book nobody has ticked yet; it cannot be handed over. */
 private static final String UNCHECKED="(o.status='READY_TO_SHIP' and exists(select 1 from order_items x where x.order_id=o.id and x.checked_at is null))";
 private static final String CHANNEL=OrderRepository.CHANNEL;
 private static final String ITEM_TEXT=
  "regexp_replace(replace(normalize(lower(concat_ws(' ',oi.title_snapshot,oi.book_code_snapshot,oi.lot_label,b.title,b.book_code)),NFD),'đ','d'),U&'[\\0300-\\036F]','','g')";
 public Page<OrderSummary> list(OrderFilter f,AdminUser actor){access.requireOwner(actor,false);Instant now=db.clock.instant();var w=where(f,now);var args=new ArrayList<>(w.args());
  long count=db.jdbc.queryForObject("select count(*) from orders o"+w.sql(),Long.class,args.toArray());args.add(f.size());args.add((long)f.page()*f.size());
  var g=group(f);boolean byHandover=(f.completedFrom()!=null&&!f.completedFrom().isBlank())||(f.completedTo()!=null&&!f.completedTo().isBlank());
  boolean bySold=(f.soldFrom()!=null&&!f.soldFrom().isBlank())||(f.soldTo()!=null&&!f.soldTo().isBlank());
  String explicit=sortOrder(f.sort());
  String order=explicit!=null?explicit:g==Group.ALL&&byHandover?Group.COMPLETED.order:g==Group.ALL&&bySold?sortOrder("sold_desc"):g.order;
  var rows=db.jdbc.query("select o.*,i.qty item_qty,i.subtotal item_subtotal,i.weight book_weight,i.last_sold,i.item_lines,i.checked_lines,pk.packing_since,p.paid paid_amount,"+OrderTrashService.trashable("o")+" trashable,"+RETURNED+" returned,"+CHANNEL+AGGREGATES+" left join customer c on c.id=o.customer_id"+w.sql()+" order by "+order+" limit ? offset ?",(r,n)->{
   long subtotal=checked(r.getBigDecimal("item_subtotal").toBigIntegerExact(),"subtotal"),paid=checked(r.getBigDecimal("paid_amount").toBigIntegerExact(),"paidAmount");var weight=r.getBigDecimal("book_weight");
   Long shippingFee=r.getObject("shipping_fee",Long.class);
   var total=aggregate(subtotal,shippingFee,paid,weight==null?null:checked(weight.toBigIntegerExact(),"totalBookWeightGrams"));
   Status status=Status.valueOf(r.getString("status"));Instant until=instant(r,"keep_until");
   return new OrderSummary(r.getString("id"),r.getString("order_code"),r.getString("customer_id"),r.getString("customer_name_snapshot"),r.getString("customer_phone_snapshot"),status,r.getString("fulfillment_type"),r.getTimestamp("created_at").toInstant(),until,r.getLong("item_qty"),total,r.getLong("version"),warning(status,until,now),r.getBoolean("trashable"),r.getBoolean("returned"),instant(r,"completed_at"),instant(r,"cancelled_at"),r.getString("channel_type")==null?null:new CustomerChannel(r.getString("channel_type"),r.getString("channel_value")),shippingFee,r.getString("shipping_provider"),List.of(),r.getObject("last_sold",LocalDate.class),r.getLong("item_lines"),r.getLong("checked_lines"),status==Status.READY_TO_SHIP?instant(r,"packing_since"):null);
  },args.toArray());
  String q=text(f.q(),"q",200,false);
  var tokens=q==null?List.<String>of():itemTokens(q);
  LocalDate soldFrom=date(f.soldFrom(),"soldFrom"),soldTo=date(f.soldTo(),"soldTo");var lot=OrderLots.filter(f.lot(),f.noLot());
  if((!tokens.isEmpty()||soldFrom!=null||soldTo!=null||lot!=null)&&!rows.isEmpty()){
   var matched=matchedItems(rows,tokens,soldFrom,soldTo,lot);
   if(!matched.isEmpty()){
    rows=rows.stream().map(row->{
     var list=matched.get(row.id());
     return list==null?row:new OrderSummary(row.id(),row.orderCode(),row.customerId(),row.customerNameSnapshot(),row.customerPhoneSnapshot(),row.status(),row.fulfillmentType(),row.createdAt(),row.keepUntil(),row.totalQuantity(),row.totals(),row.version(),row.keepWarning(),row.trashable(),row.returned(),row.completedAt(),row.cancelledAt(),row.customerChannel(),row.shippingFee(),row.shippingProvider(),list,row.lastSoldOn(),row.itemLines(),row.checkedLines(),row.packingSince());
    }).toList();
   }
  }
  return new Page<>(rows,f.page(),f.size(),count,(count+f.size()-1)/f.size());
 }
 /** Sales cards: the orders of the list filter (tab, sub-filter, order dates; never the search), and of those only the lines sold in range.
  *  No sale dates means today in Vietnam unless all is set. Cancelled orders count only in their own tab. */
 @org.springframework.transaction.annotation.Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ) // The lots must add up to the totals.
 public SalesSummary salesSummary(OrderFilter f,boolean all,AdminUser actor){access.requireOwner(actor,false);
  LocalDate from=date(f.soldFrom(),"soldFrom"),to=date(f.soldTo(),"soldTo");
  if(all&&(from!=null||to!=null))throw AdminApiException.field("soldFrom","Chọn ngày hoặc tất cả các ngày");
  Instant now=db.clock.instant();
  var w=where(new OrderFilter(null,f.status(),f.customerId(),f.createdFrom(),f.createdTo(),f.completedFrom(),f.completedTo(),f.soldFrom(),f.soldTo(),f.keepWarning(),0,1,f.group(),null,f.packing(),f.lot(),f.noLot()),now);
  if(!all&&from==null&&to==null)from=to=now.atZone(ZONE).toLocalDate();
  var only=OrderLots.filter(f.lot(),f.noLot());
  String figures="coalesce(sum(i.quantity),0) books,count(distinct o.id) orders,coalesce(sum(i.unit_price_vnd::numeric*i.quantity),0) amount,"
   +"coalesce(sum(i.unit_weight_grams::numeric*i.quantity) filter(where i.unit_weight_grams is not null),0) grams,coalesce(sum(i.quantity) filter(where i.unit_weight_grams is null),0) missing";
  var lines=new StringBuilder(" from order_items i join orders o on o.id=i.order_id").append(w.sql());
  if(group(f)!=Group.CLOSED)lines.append(" and o.status<>'CANCELLED'");
  var args=new ArrayList<Object>(w.args());
  if(from!=null){lines.append(" and i.sold_on>=?");args.add(java.sql.Date.valueOf(from));}
  if(to!=null){lines.append(" and i.sold_on<=?");args.add(java.sql.Date.valueOf(to));}
  if(only!=null)only.append(lines,args,"i.lot_label");
  List<LotSales> lots=only!=null?List.of():db.jdbc.query("select (array_agg(i.lot_label order by i.added_at desc,i.id desc))[1] label,"+figures+lines+" group by "+OrderLots.sql("i.lot_label")+" order by ("+OrderLots.sql("i.lot_label")+" is null),books desc,amount desc,"+OrderLots.sql("i.lot_label"),
   (r,n)->new LotSales(r.getString("label"),r.getLong("books"),checked(r.getBigDecimal("amount").toBigIntegerExact(),"bookAmountVnd"),checked(r.getBigDecimal("grams").toBigIntegerExact(),"weightGrams"),r.getLong("missing")),args.toArray());
  LocalDate first=from,last=to;
  return db.jdbc.queryForObject("select "+figures+lines,(r,n)->new SalesSummary(first,last,r.getLong("books"),r.getLong("orders"),
   checked(r.getBigDecimal("amount").toBigIntegerExact(),"bookAmountVnd"),checked(r.getBigDecimal("grams").toBigIntegerExact(),"weightGrams"),r.getLong("missing"),all,lots),args.toArray());
 }
 /** Tab counts: validated like the list, but the open tab, its sub-filter and the page must not change them. */
 public OrderStats stats(OrderFilter f,AdminUser actor){access.requireOwner(actor,false);Instant now=db.clock.instant();where(f,now);sortOrder(f.sort());
  var w=where(new OrderFilter(f.q(),"ALL",f.customerId(),f.createdFrom(),f.createdTo(),f.completedFrom(),f.completedTo(),f.soldFrom(),f.soldTo(),"ALL",0,1,"ALL",null,null,f.lot(),f.noLot()),now);var args=new ArrayList<Object>();args.add(Timestamp.from(now));args.add(java.sql.Date.valueOf(now.atZone(ZONE).toLocalDate()));args.addAll(w.args());
  String sql="with t as(select cast(? as timestamptz) moment,cast(? as date) today) select count(*) filter(where status='KEEPING'),count(*) filter(where status='KEEPING' and keep_until>t.moment and "+END_DATE+" between t.today+1 and t.today+3),count(*) filter(where status='KEEPING' and keep_until>t.moment and "+END_DATE+"=t.today),count(*) filter(where status='KEEPING' and keep_until<=t.moment),count(*) filter(where status='READY_TO_SHIP'),count(*) filter(where status='COMPLETED'),count(*) filter(where status='DRAFT'),count(*) filter(where status='CANCELLED' and not "+RETURNED+"),count(*) filter(where "+RETURNED+"),count(*) filter(where "+UNCHECKED+") from orders o cross join t"+w.sql();
  return db.jdbc.queryForObject(sql,(r,n)->new OrderStats(r.getLong(1),r.getLong(2),r.getLong(3),r.getLong(4),r.getLong(5),r.getLong(6),r.getLong(7),r.getLong(8),r.getLong(9),r.getLong(10)),args.toArray());
 }
 public OrderDetail detail(long id,AdminUser actor){access.requireOwner(actor,false);return db.requireDetail(id);}
 /** J&T fees, suggested customer fee and COD for what the bill form is typing; goods and paid money come from the saved order. */
 public JntFees.Quote shippingQuote(long id,Long weightGrams,Long shippingFee,String provider,String mode,AdminUser actor){access.requireOwner(actor,false);
  var d=db.requireDetail(id);Long weight=weightGrams==null?null:number(weightGrams,"weightGrams",1,MAX);Long fee=shippingFee==null?null:number(shippingFee,"shippingFee",0,MAX);
  return JntFees.quote(provider==null||provider.isBlank()?d.shippingProvider():provider,mode,d.totals().goodsTotal(),d.totals().paidAmount(),weight,fee);}
 public Page<CatalogCandidate> catalog(String q,int page,int size,AdminUser actor){access.requireOwner(actor,false);paging(page,size);return catalog.catalogList(q,page,size);}
 /** Lot names newest first, one spelling per lot: ten to save retyping, or all of them for the filter. */
 public List<String> lots(boolean all,AdminUser actor){access.requireOwner(actor,false);return db.jdbc.queryForList("select (array_agg(lot_label order by added_at desc,id desc))[1] from order_items where lot_label is not null group by "+OrderLots.sql("lot_label")+" order by max(added_at) desc,max(id) desc limit "+(all?500:10),String.class);}
 /** Up to ten outside-book titles entered before, newest first; every typed word must start a word of the title. */
 public List<ManualTitle> manualTitles(String query,AdminUser actor){access.requireOwner(actor,false);
  String q=text(query,"q",300,false),words=TitleMatch.normalize(q);if(q!=null&&words.isEmpty())return List.of();
  var args=new ArrayList<Object>(CatalogMatchService.TITLE_ARGS);var typed=new StringBuilder();
  // Normalized words hold no LIKE wildcards.
  if(q!=null)Arrays.stream(words.split(" ")).distinct().limit(12).forEach(w->{typed.append(" and ' '||n like ?");args.add("% "+w+"%");});
  return db.jdbc.query("with lines as(select oi.*,"+CatalogMatchService.titleSql("oi.title_snapshot")+" n from order_items oi join orders o on o.id=oi.order_id where oi.source_type='MANUAL' and o.deleted_at is null),"
   +"latest as(select distinct on(n) * from lines where n<>''"+typed+" order by n,added_at desc,id desc) "
   +"select t.title_snapshot,t.unit_price_vnd,t.unit_weight_grams,c.code,c.name,t.lot_label from latest t left join category c on c.id=t.category_id order by t.added_at desc,t.id desc limit 10",
   (r,n)->new ManualTitle(r.getString(1),r.getLong(2),r.getObject(3,Long.class),r.getString(4),r.getString(5),r.getString(6)),args.toArray());
 }
 public MatchResult matches(String title,AdminUser actor){access.requireOwner(actor,false);return catalog.match(title);}
 private Where where(OrderFilter f,Instant now){paging(f.page(),f.size());var sql=new StringBuilder(" where o.deleted_at is null");var args=new ArrayList<Object>();String q=text(f.q(),"q",200,false);
  var group=group(f);if(!group.condition.isEmpty())sql.append(" and ").append(group.condition);
  if(f.status()!=null&&!f.status().isBlank()&&!f.status().equals("ALL")){
   if(f.status().equals("RETURNED"))sql.append(" and ").append(RETURNED);
   else{try{Status.valueOf(f.status());}catch(IllegalArgumentException e){throw new AdminApiException(400,"invalid_request");}sql.append(" and o.status=?");args.add(f.status());
    if(f.status().equals("CANCELLED"))sql.append(" and not ").append(RETURNED);}
  }
  String packing=f.packing()==null||f.packing().isBlank()?"ALL":f.packing();if(!Set.of("ALL","UNCHECKED","CHECKED").contains(packing))throw new AdminApiException(400,"invalid_request");
  if(packing.equals("UNCHECKED"))sql.append(" and ").append(UNCHECKED);else if(packing.equals("CHECKED"))sql.append(" and o.status='READY_TO_SHIP' and not ").append(UNCHECKED);
  if(f.customerId()!=null&&!f.customerId().isBlank()){sql.append(" and o.customer_id=?");args.add(id(f.customerId(),"customerId"));}
  if(q!=null){String token="%"+literal(q.toLowerCase(Locale.ROOT))+"%";String phone=q.replaceAll("[\\s.\\-]","");if(phone.startsWith("+84"))phone="0"+phone.substring(3);String pt="%"+literal(phone)+"%";
   sql.append(" and (lower(o.order_code) like ? escape '!' or lower(o.customer_code_snapshot) like ? escape '!' or lower(o.customer_name_snapshot) like ? escape '!' or o.customer_phone_snapshot like ? escape '!' or exists(select 1 from customer c where c.id=o.customer_id and (lower(c.customer_code) like ? escape '!' or lower(c.full_name) like ? escape '!' or c.phone like ? escape '!' or lower(regexp_replace(c.zalo_name,'^@','')) like ? escape '!' or lower(regexp_replace(c.tiktok_id,'^@','')) like ? escape '!' or lower(regexp_replace(c.threads_id,'^@','')) like ? escape '!' or lower(regexp_replace(c.facebook_name,'^@','')) like ? escape '!' or lower(regexp_replace(c.instagram_id,'^@','')) like ? escape '!'))");String handle=q.startsWith("@")?q.substring(1):q;String ht="%"+literal(handle.toLowerCase(Locale.ROOT))+"%";Collections.addAll(args,token,token,token,pt,token,token,pt,ht,ht,ht,ht,ht);
   var tokens=itemTokens(q);
   if(!tokens.isEmpty()){
    sql.append(" or exists(select 1 from order_items oi left join book_copy b on b.id=oi.book_copy_id where oi.order_id=o.id and ");
    appendItemMatch(sql,args,tokens);
    sql.append(')');
   }
   String tracking=q.replaceAll("\\s+","").toUpperCase(Locale.ROOT);
   if(tracking.matches("[A-Z0-9]{8,30}")){
    sql.append(" or o.tracking_code=? or exists(select 1 from order_shipments s where s.order_id=o.id and s.tracking_code=?)");
    Collections.addAll(args,tracking,tracking);
   }
   sql.append(')');
  }
  LocalDate from=date(f.createdFrom(),"createdFrom"),to=date(f.createdTo(),"createdTo");if(from!=null&&to!=null&&from.isAfter(to))throw AdminApiException.field("createdFrom","Ngày bắt đầu phải trước ngày kết thúc");
  LocalDate cFrom=date(f.completedFrom(),"completedFrom"),cTo=date(f.completedTo(),"completedTo");if(cFrom!=null&&cTo!=null&&cFrom.isAfter(cTo))throw AdminApiException.field("completedFrom","Ngày bắt đầu phải trước ngày kết thúc");
  LocalDate sFrom=date(f.soldFrom(),"soldFrom"),sTo=date(f.soldTo(),"soldTo");if(sFrom!=null&&sTo!=null&&sFrom.isAfter(sTo))throw AdminApiException.field("soldFrom","Ngày bắt đầu phải trước ngày kết thúc");
  int kinds=(from!=null||to!=null?1:0)+(cFrom!=null||cTo!=null?1:0)+(sFrom!=null||sTo!=null?1:0);
  if(kinds>1)throw AdminApiException.field(sFrom!=null||sTo!=null?"soldFrom":"completedFrom","Chỉ lọc theo một loại ngày");
  var lot=OrderLots.filter(f.lot(),f.noLot());
  if(sFrom!=null||sTo!=null||lot!=null){ // One line must meet both the dates and the lot.
   sql.append(" and exists(select 1 from order_items si where si.order_id=o.id");
   if(sFrom!=null){sql.append(" and si.sold_on>=?");args.add(java.sql.Date.valueOf(sFrom));}
   if(sTo!=null){sql.append(" and si.sold_on<=?");args.add(java.sql.Date.valueOf(sTo));}
   if(lot!=null)lot.append(sql,args,"si.lot_label");
   sql.append(')');
  }
  if(from!=null){sql.append(" and o.created_at>=?");args.add(Timestamp.from(from.atStartOfDay(ZONE).toInstant()));}if(to!=null){sql.append(" and o.created_at<?");args.add(Timestamp.from(to.plusDays(1).atStartOfDay(ZONE).toInstant()));}
  if(cFrom!=null){sql.append(" and o.completed_at>=?");args.add(Timestamp.from(cFrom.atStartOfDay(ZONE).toInstant()));}if(cTo!=null){sql.append(" and o.completed_at<?");args.add(Timestamp.from(cTo.plusDays(1).atStartOfDay(ZONE).toInstant()));}
  String warning=f.keepWarning()==null||f.keepWarning().isBlank()?"ALL":f.keepWarning();if(!Set.of("ALL","SOON","DUE","OVERDUE").contains(warning))throw new AdminApiException(400,"invalid_request");
  if(!warning.equals("ALL")){sql.append(" and o.status='KEEPING' and o.keep_until").append(warning.equals("OVERDUE")?"<=?":" >?");args.add(Timestamp.from(now));var today=now.atZone(ZONE).toLocalDate();
   if(warning.equals("SOON")){sql.append(" and ").append(END_DATE).append(" between ? and ?");args.add(java.sql.Date.valueOf(today.plusDays(1)));args.add(java.sql.Date.valueOf(today.plusDays(3)));}
   else if(warning.equals("DUE")){sql.append(" and ").append(END_DATE).append("=?");args.add(java.sql.Date.valueOf(today));}
  }return new Where(sql.toString(),args);
 }
 /** Lines shown under the customer: those matching every search word, lying in the sale-date range and of the asked lot. */
 private Map<String,List<MatchedItem>> matchedItems(List<OrderSummary> rows,List<String> tokens,LocalDate soldFrom,LocalDate soldTo,OrderLots.Filter lot){
  if(rows.isEmpty())return Map.of();
  var sql=new StringBuilder("select oi.order_id,oi.title_snapshot,oi.quantity,coalesce(b.book_code,oi.book_code_snapshot) book_code,oi.lot_label from order_items oi left join book_copy b on b.id=oi.book_copy_id where oi.order_id in (");
  var args=new ArrayList<Object>();
  for(int i=0;i<rows.size();i++){if(i>0)sql.append(',');sql.append('?');args.add(Long.parseLong(rows.get(i).id()));}
  sql.append(")");
  if(!tokens.isEmpty()){sql.append(" and ");appendItemMatch(sql,args,tokens);}
  if(soldFrom!=null){sql.append(" and oi.sold_on>=?");args.add(java.sql.Date.valueOf(soldFrom));}
  if(soldTo!=null){sql.append(" and oi.sold_on<=?");args.add(java.sql.Date.valueOf(soldTo));}
  if(lot!=null)lot.append(sql,args,"oi.lot_label");
  sql.append(" order by oi.order_id,oi.sold_on,oi.id");
  var out=new LinkedHashMap<String,List<MatchedItem>>();
  db.jdbc.query(sql.toString(),r->{
   String orderId=String.valueOf(r.getLong("order_id"));
   out.computeIfAbsent(orderId,k->new ArrayList<>()).add(new MatchedItem(r.getString("title_snapshot"),r.getLong("quantity"),r.getString("book_code"),r.getString("lot_label")));
  },args.toArray());
  return out;
 }
 private static List<String> itemTokens(String q){
  String norm=normalizeTitle(q);
  if(norm.isEmpty())return List.of();
  return Arrays.stream(norm.split(" ")).filter(t->!t.isEmpty()).distinct().limit(10).toList();
 }
 private static void appendItemMatch(StringBuilder sql,List<Object> args,List<String> tokens){
  for(int i=0;i<tokens.size();i++){
   if(i>0)sql.append(" and ");
   sql.append(ITEM_TEXT).append(" like ? escape '!'");
   args.add("%"+literal(tokens.get(i))+"%");
  }
 }
 private static String sortOrder(String sort){
  if(sort==null||sort.isBlank())return null;
  return switch(sort){
   case "created_desc"->"o.created_at desc,o.id desc";
   case "created_asc"->"o.created_at asc,o.id asc";
   case "completed_desc"->"o.completed_at desc nulls last,o.id desc";
   case "completed_asc"->"o.completed_at asc nulls last,o.id asc";
   case "sold_desc"->"i.last_sold desc nulls last,o.id desc";
   case "sold_asc"->"i.last_sold asc nulls last,o.id asc";
   default->throw new AdminApiException(400,"invalid_request");
  };
 }
 private static Group group(OrderFilter f){if(f.group()==null||f.group().isBlank())return Group.ALL;try{return Group.valueOf(f.group());}catch(IllegalArgumentException e){throw new AdminApiException(400,"invalid_request");}}
 private static Instant instant(ResultSet r,String column)throws SQLException{var at=r.getTimestamp(column);return at==null?null:at.toInstant();}
 static void paging(int page,int size){if(page<0||size<1||size>100)throw new AdminApiException(400,"invalid_request");}
 private static LocalDate date(String value,String field){if(value==null||value.isBlank())return null;try{if(!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))throw new IllegalArgumentException();return LocalDate.parse(value);}catch(RuntimeException e){throw AdminApiException.field(field,"Ngày không hợp lệ");}}
 private static String literal(String s){return s.replace("!","!!").replace("%","!%").replace("_","!_");}
 static String warning(Status status,Instant until,Instant now){if(status!=Status.KEEPING||until==null)return "";if(!now.isBefore(until))return "OVERDUE";long days=ChronoUnit.DAYS.between(now.atZone(ZONE).toLocalDate(),until.atZone(ZONE).toLocalDate().minusDays(1));return days==0?"DUE":days>=1&&days<=3?"SOON":"";}
}
