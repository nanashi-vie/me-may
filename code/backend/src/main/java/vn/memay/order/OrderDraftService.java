package vn.memay.order;
import org.springframework.stereotype.Service;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookStockService;
import vn.memay.customer.CustomerService;
import vn.memay.customer.CustomerValidation;
import vn.memay.common.AdminApiException;
import java.util.*;
import java.sql.Timestamp;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.order.OrderValidation.*;
@Service
public class OrderDraftService {
 private final OrderRepository db;private final OrderMutations mutations;private final BookStockService stock;private final OrderInventory inventory;private final CatalogMatchService match;private final CustomerService customers;
 public OrderDraftService(OrderRepository db,OrderMutations mutations,BookStockService stock,OrderInventory inventory,CatalogMatchService match,CustomerService customers){this.db=db;this.mutations=mutations;this.stock=stock;this.inventory=inventory;this.match=match;this.customers=customers;}
 public MutationResult create(CreateRequest r,AdminUser actor){return mutations.run(actor,"CREATE",null,r.meta(),r,()->{
  var c=customer(id(r.customerId(),"customerId"));String type=type(r.fulfillmentType());
  return db.jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,customer_phone_snapshot,fulfillment_type,recipient_name,recipient_phone,shipping_address,created_by,created_at,updated_at) values(?,?,?,?,?,?,?,?,?,?,?) returning id",Long.class,c.get("id"),c.get("customer_code"),c.get("full_name"),c.get("phone"),type,c.get("full_name"),c.get("phone"),c.get("default_address"),actor.getId(),Timestamp.from(db.clock.instant()),Timestamp.from(db.clock.instant()));
 });}
 public MutationResult update(long id,UpdateRequest r,AdminUser actor){return mutations.runWithWarnings(actor,"UPDATE",id,r.meta(),r,()->{
  var old=db.require(id,false);editable(old);long customerId=r.customerId()==null?Long.parseLong(old.customerId()):id(r.customerId(),"customerId");
  boolean switched=customerId!=Long.parseLong(old.customerId());
  if(switched){
   transition(old.status()==Status.DRAFT&&old.payments().isEmpty());var c=customer(customerId);
   db.jdbc.update("update orders set customer_id=?,customer_code_snapshot=?,customer_name_snapshot=?,customer_phone_snapshot=? where id=?",customerId,c.get("customer_code"),c.get("full_name"),c.get("phone"),id);
  }
  String type=type(r.fulfillmentType());
  if(r.shippingFee()!=null)number(r.shippingFee(),"shippingFee",0,MAX);
  boolean overridden=r.parcelWeightOverridden()==null&&r.parcelWeightGrams()==null?old.parcelWeightOverridden():Boolean.TRUE.equals(r.parcelWeightOverridden());
  Long weight=r.parcelWeightOverridden()==null&&r.parcelWeightGrams()==null?old.parcelWeightGrams():overridden?number(r.parcelWeightGrams(),"parcelWeightGrams",1,MAX):null;
  String recName=text(r.recipientName(),"recipientName",150,false);
  String recPhone=CustomerValidation.normalizePhone(r.recipientPhone());
  String recAddress=text(r.shippingAddress(),"shippingAddress",500,false);
  db.jdbc.update("update orders set fulfillment_type=?,recipient_name=?,recipient_phone=?,shipping_address=?,shipping_fee=?,parcel_weight_grams=?,parcel_weight_overridden=?,parcel_weight_needs_review=false where id=?",type,recName,recPhone,recAddress,r.shippingFee(),weight,overridden,id);
  refresh(id,false,!Objects.equals(r.shippingFee(),old.shippingFee()));
  List<DuplicateCustomerMatch> matches=List.of();
  if(!switched||Boolean.TRUE.equals(r.syncCustomerProfile())){
   matches=customers.syncFromOrder(customerId,id,recName,recPhone,recAddress,"PICKUP".equals(old.shippingProvider()),Boolean.TRUE.equals(r.syncCustomerProfile()),actor)
    .stream().map(m->new DuplicateCustomerMatch(m.id(),m.customerCode(),m.fullName())).toList();
  }
  return new OrderMutations.WriteResult(id,matches);
 });}
 public MutationResult addItem(long id,ItemRequest r,AdminUser actor){return mutations.run(actor,"ITEM_ADD",id,r.meta(),r,()->{writeItem(id,null,r,actor);return id;});}
 public MutationResult updateItem(long id,long itemId,ItemRequest r,AdminUser actor){return mutations.run(actor,"ITEM_UPDATE",id,r.meta(),Arrays.asList(itemId,r),()->{writeItem(id,itemId,r,actor);return id;});}
 /** Ticks a book as found. Deliberately leaves the order version alone, so ticking never invalidates an open bill form. */
 @org.springframework.transaction.annotation.Transactional
 public void checkItem(long id,long itemId,CheckRequest r,AdminUser actor){
  mutations.requireOwner(actor);if(r.version()==null||r.checked()==null)throw new AdminApiException(400,"invalid_request");
  var d=db.require(id,true);if(d.version()!=r.version())throw AdminApiException.conflict(d.version());
  if(d.items().stream().noneMatch(i->i.id().equals(Long.toString(itemId))))throw new AdminApiException(404,"not_found");
  transition(d.status()==Status.DRAFT||d.status()==Status.KEEPING||d.status()==Status.READY_TO_SHIP);
  if(r.checked())db.jdbc.update("update order_items set checked_at=?,checked_by=? where id=? and checked_at is null",Timestamp.from(db.clock.instant()),actor.getId(),itemId);
  else db.jdbc.update("update order_items set checked_at=null,checked_by=null where id=?",itemId);
 }
 public MutationResult removeItem(long id,long itemId,ReasonRequest r,AdminUser actor){return mutations.run(actor,"ITEM_REMOVE",id,r.meta(),Arrays.asList(itemId,r),()->{
  var d=db.require(id,false);editable(d);var item=d.items().stream().filter(i->i.id().equals(Long.toString(itemId))).findFirst().orElseThrow(()->new AdminApiException(404,"not_found"));
  String reason=text(r.reason(),"reason",1000,d.status()==Status.KEEPING);if(reason!=null)db.noteItem(id,"ITEM_REMOVE",reason,r.meta(),actor,item,item.quantity());
  db.jdbc.update("delete from order_items where id=? and order_id=?",itemId,id);if(d.status()==Status.KEEPING)inventory.sync(id,actor);else inventory.checkDraft(id);refresh(id,true,true);return id;
 });}
 /** Sale date of a book line: missing keeps the current one (today for a new line); never later than today. */
 private static java.time.LocalDate soldOn(String value,java.time.LocalDate current,java.time.LocalDate today){
  if(value==null||value.isBlank())return current;java.time.LocalDate d;
  try{d=java.time.LocalDate.parse(value.trim());}catch(java.time.format.DateTimeParseException e){throw AdminApiException.field("soldOn","Ngày bán không hợp lệ");}
  if(d.isAfter(today))throw AdminApiException.field("soldOn","Ngày bán không được sau hôm nay");return d;
 }
 private void writeItem(long id,Long itemId,ItemRequest r,AdminUser actor){
  var d=db.require(id,false);boolean correcting=itemId!=null&&correctable(d);if(!correcting)editable(d);writeLine(id,d,itemId,r,actor,correcting,false);
 }
 /** A line of a completed-order correction: validated like any line, but stock, checks and notes are the caller's. */
 long writeCompletedLine(long id,Long itemId,ItemRequest r,AdminUser actor){return writeLine(id,db.require(id,false),itemId,r,actor,false,true);}
 private long writeLine(long id,OrderDetail d,Long itemId,ItemRequest r,AdminUser actor,boolean correcting,boolean completed){
  OrderItem old=itemId==null?null:d.items().stream().filter(i->i.id().equals(itemId.toString())).findFirst().orElseThrow(()->new AdminApiException(404,"not_found"));
  String source=text(r.sourceType()==null&&old!=null?old.sourceType():r.sourceType(),"sourceType",16,true);if(!Set.of("CATALOG","MANUAL").contains(source))throw AdminApiException.field("sourceType","Chọn nguồn sách");
  if(old!=null&&!source.equals(old.sourceType()))throw AdminApiException.field("sourceType","Không đổi nguồn của dòng đã thêm");
  long price=number(r.unitPriceVnd(),"unitPriceVnd",0,MAX_PRICE),quantity=number(r.quantity(),"quantity",1,999999);Long weight=r.unitWeightGrams();
  if(correcting&&quantity!=old.quantity())throw AdminApiException.field("quantity","Không đổi số lượng của đơn đã hoàn tất");
  boolean reduced=old!=null&&quantity<old.quantity();String reductionReason=completed?null:text(r.reason(),"reason",correcting?CORRECTION_REASON_MAX:1000,correcting||reduced&&d.status()==Status.KEEPING);
  if(reduced&&reductionReason!=null)db.noteItem(id,"ITEM_QUANTITY_REDUCED",reductionReason,r.meta(),actor,old,old.quantity()-quantity);
  boolean restock=!completed&&(r.addStock()!=null||r.expectedStock()!=null||r.expectedReserved()!=null);
  if(restock&&(old!=null||!source.equals("CATALOG")||r.addStock()==null||r.addStock()<1||r.expectedStock()==null||r.expectedStock()<0||r.expectedReserved()==null||r.expectedReserved()<0))throw AdminApiException.field("addStock","Số cuốn tăng thêm không hợp lệ");
  Long book=null,listing=null,campaign=null;String code=null,title,evidence=null;
  if(source.equals("CATALOG")){
   book=id(r.bookCopyId()==null&&old!=null?old.bookCopyId():r.bookCopyId(),"bookCopyId");
   if(old!=null&&!book.toString().equals(old.bookCopyId()))throw AdminApiException.field("bookCopyId","Không đổi sách của dòng đã thêm");
   if(correcting||completed&&old!=null)title=old.titleSnapshot(); // Stock is settled and the website book may be trashed by now: leave it alone.
   else if(completed){ // A book found missing or extra afterwards: no running sale is checked, the price is what the owner typed.
    var candidate=match.catalog(book);listing=Long.parseLong(candidate.listingId());code=candidate.bookCode();title=candidate.title();if(weight==null)weight=candidate.weightG();
   }
   else{
    var inOrder=inventory.desired(id);var locks=new ArrayList<>(inOrder.keySet());locks.add(book);stock.lockAll(locks);
    var candidate=match.catalog(book);listing=Long.parseLong(candidate.listingId());code=old==null?candidate.bookCode():old.bookCodeSnapshot();title=text(old==null?candidate.title():old.titleSnapshot(),"title",300,true);
    if(old==null&&weight==null)weight=candidate.weightG();
    if(restock)restock(id,r,r.meta(),actor,candidate,quantity+(d.status()==Status.DRAFT?inOrder.getOrDefault(book,0L):0));
    if(candidate.salePriceVnd()!=null&&candidate.salePriceVnd()==price)campaign=Long.parseLong(candidate.flashSaleCampaignId());
   }
   if(old!=null&&price==old.unitPriceVnd())campaign=old.flashSaleCampaignId()==null?null:Long.parseLong(old.flashSaleCampaignId());
  }else{
   if(r.bookCopyId()!=null&&!r.bookCopyId().isBlank())throw AdminApiException.field("bookCopyId","Sách ngoài không tham chiếu catalogue");
   title=text(r.title(),"title",300,true);number(weight,"unitWeightGrams",1,MAX);
   // Only a new line or a new title can duplicate a website book; other edits keep what was confirmed before.
   if(old!=null&&title.equals(old.titleSnapshot()))evidence=db.jdbc.queryForObject("select manual_match_evidence from order_items where id=?",String.class,itemId);
   else evidence=match.confirm(title,r.matchConfirmation());
  }
  if(weight!=null)number(weight,"unitWeightGrams",1,MAX);
  var today=db.clock.instant().atZone(OrderValidation.ZONE).toLocalDate();var soldOn=soldOn(r.soldOn(),old==null?today:old.soldOn(),today);
  String lot=text(r.lotLabel(),"lotLabel",60,false);
  var catCode=r.categoryCode()==null?"":r.categoryCode().trim();Long category=null;
  if(!catCode.isEmpty()){
   if(!source.equals("MANUAL"))throw AdminApiException.field("categoryCode","Thể loại chỉ dành cho sách ngoài");
   category=db.jdbc.query("select id from category where code=?",(rs,n)->rs.getLong(1),catCode).stream().findFirst().orElseThrow(()->AdminApiException.field("categoryCode","Chọn thể loại trong danh sách"));
  }
  if((correcting||completed||d.status()==Status.KEEPING)&&weight==null)throw AdminApiException.field("unitWeightGrams","Bổ sung trọng lượng trước khi giữ");
  long lineId=old==null?0:Long.parseLong(old.id());
  if(old==null)lineId=db.jdbc.queryForObject("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,manual_match_evidence,created_by,added_at,sold_on,lot_label,category_id,flash_sale_campaign_id) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) returning id",Long.class,id,source,book,listing,code,title,price,quantity,weight,evidence,actor.getId(),Timestamp.from(db.clock.instant()),java.sql.Date.valueOf(soldOn),lot,category,campaign);
  else{boolean recheck=!correcting&&!completed&&(quantity>old.quantity()||!title.equals(old.titleSnapshot())); // More copies or another title must be checked again.
   db.jdbc.update("update order_items set title_snapshot=?,unit_price_vnd=?,quantity=?,unit_weight_grams=?,manual_match_evidence=?,sold_on=?,lot_label=?,category_id=?,flash_sale_campaign_id=?,checked_at=case when ? then null else checked_at end,checked_by=case when ? then null else checked_by end where id=? and order_id=?",title,price,quantity,weight,evidence,java.sql.Date.valueOf(soldOn),lot,category,campaign,recheck,recheck,itemId,id);}
  if(correcting){ // Handed over: stock, payments, completion date and the shipment snapshot all stay as they were.
   var fresh=db.require(id,false).items().stream().filter(i->i.id().equals(old.id())).findFirst().orElseThrow();String changes=changes(old,fresh);
   if(changes.isEmpty())throw AdminApiException.field("reason","Chưa có thông tin nào thay đổi");
   db.note(id,"ITEM_CORRECTED",shorten(old.titleSnapshot())+": "+changes+". Lý do: "+reductionReason,r.meta(),actor);return lineId;
  }
  if(completed)return lineId;
  if(d.status()==Status.KEEPING)inventory.sync(id,actor);else inventory.checkDraft(id);
  refresh(id,old==null||old.quantity()!=quantity||!Objects.equals(old.unitWeightGrams(),weight),old==null||old.quantity()!=quantity||old.unitPriceVnd()!=price);
  return lineId;
 }
 /** wanted: copies this order needs from the sellable stock; a kept order already took its other lines out. */
 void restock(long id,ItemRequest r,MutationMeta meta,AdminUser actor,CatalogCandidate book,long wanted){
  // A kept order takes its copy at once, so the sellable stock can read the same after someone else restocked.
  if(book.stock()!=r.expectedStock()||book.reservedQuantity()!=r.expectedReserved())throw new AdminApiException(409,"stock_changed");
  if(r.addStock()!=wanted-book.stock())throw AdminApiException.field("addStock","Số cuốn tăng thêm không khớp số đang thiếu");
  stock.restock(Long.parseLong(book.id()),r.expectedStock(),r.addStock(),actor);
  db.note(id,"ORDER_RESTOCK","Tăng tồn nhanh "+book.bookCode()+": "+book.stock()+" → "+(book.stock()+r.addStock()),meta,actor);
 }
 void refresh(long id,boolean weightChanged,boolean moneyChanged){var d=db.require(id,false);
  if(!d.parcelWeightOverridden())db.jdbc.update("update orders set parcel_weight_grams=?,parcel_weight_needs_review=false where id=?",d.totals().totalBookWeightGrams()==null||d.totals().totalBookWeightGrams()==0?null:d.totals().totalBookWeightGrams(),id);
  else if(weightChanged)db.jdbc.update("update orders set parcel_weight_needs_review=true where id=?",id);
  if(moneyChanged)db.jdbc.update("update orders set cod_needs_review=true where id=?",id);
 }
 private Map<String,Object> customer(long id){var rows=db.jdbc.queryForList("select * from customer where id=? and deleted_at is null for update",id);if(rows.isEmpty())throw new AdminApiException(404,"not_found");var c=rows.getFirst();if(!"ACTIVE".equals(c.get("status")))throw new AdminApiException(409,"customer_archived");return c;}
 /** Every order is a keep order since 10/12/2026; an omitted type means the same. */
 private static String type(String value){if(value!=null&&!value.equals("KEEP"))throw AdminApiException.field("fulfillmentType","Đơn hàng chỉ còn loại Keep sách");return "KEEP";}
 /** Note text is capped at 1000 characters and also carries the old and new values. */
 private static final int CORRECTION_REASON_MAX=300;
 /** Owner 11/12/2026: a pickup order cannot be reopened, so typing mistakes are fixed on the completed order itself. */
 private static boolean correctable(OrderDetail d){return d.status()==Status.COMPLETED&&OrderShippingService.PICKUP.equals(d.shippingProvider());}
 static String changes(OrderItem a,OrderItem b){
  var list=new ArrayList<String>();
  change(list,"Số lượng",Long.toString(a.quantity()),Long.toString(b.quantity()),a.quantity()!=b.quantity());
  change(list,"Tên",shorten(a.titleSnapshot()),shorten(b.titleSnapshot()),!a.titleSnapshot().equals(b.titleSnapshot()));
  change(list,"Đơn giá",vnd(a.unitPriceVnd()),vnd(b.unitPriceVnd()),a.unitPriceVnd()!=b.unitPriceVnd());
  change(list,"Trọng lượng",a.unitWeightGrams()==null?null:a.unitWeightGrams()+" g",b.unitWeightGrams()+" g",!Objects.equals(a.unitWeightGrams(),b.unitWeightGrams()));
  change(list,"Ngày bán",day(a.soldOn()),day(b.soldOn()),!Objects.equals(a.soldOn(),b.soldOn()));
  change(list,"Lô hàng",a.lotLabel(),b.lotLabel(),!Objects.equals(a.lotLabel(),b.lotLabel()));
  change(list,"Thể loại",a.categoryName(),b.categoryName(),!Objects.equals(a.categoryCode(),b.categoryCode()));
  return String.join("; ",list);
 }
 private static void change(List<String> list,String label,String from,String to,boolean changed){if(changed)list.add(label+" "+(from==null?"(trống)":from)+" → "+(to==null?"(trống)":to));}
 static String vnd(long value){return String.format(Locale.ROOT,"%,d",value).replace(',','.')+"đ";}
 private static String day(java.time.LocalDate value){return value==null?null:value.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"));}
 static String shorten(String value){return value.length()<=80?value:value.substring(0,79)+"…";}
 private static void editable(OrderDetail d){transition(d.status()==Status.DRAFT||d.status()==Status.KEEPING);}
}
