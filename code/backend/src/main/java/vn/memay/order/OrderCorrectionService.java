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
 * Owner 14/12/2026: books on a completed order are corrected in one save with one reason, for books found missing,
 * extra or swapped after hand-over. Stock moves by the net change of each website book; completion date, shipment,
 * payments and the parcel stay as they were.
 */
@Service
public class OrderCorrectionService {
 static final int REASON_MAX=300,CHANGES_MAX=200,NOTE_MAX=1000;
 private final OrderRepository db;private final OrderMutations mutations;private final OrderDraftService drafts;private final OrderInventory inventory;private final BookStockService stock;private final CatalogMatchService match;private final OrderLotService lots;
 public OrderCorrectionService(OrderRepository db,OrderMutations mutations,OrderDraftService drafts,OrderInventory inventory,BookStockService stock,CatalogMatchService match,OrderLotService lots){this.db=db;this.mutations=mutations;this.drafts=drafts;this.inventory=inventory;this.stock=stock;this.match=match;this.lots=lots;}

 public MutationResult correct(long id,CorrectionRequest r,AdminUser actor){return mutations.run(actor,"ORDER_CORRECT",id,r.meta(),r,()->{
  lots.hold();
  var d=db.require(id,false);transition(d.status()==Status.COMPLETED);
  String reason=text(r.reason(),"reason",REASON_MAX,true);
  var changes=r.changes()==null?List.<CorrectionChange>of():r.changes();
  if(changes.isEmpty())throw AdminApiException.field("reason","Chưa có thông tin nào thay đổi");
  if(changes.size()>CHANGES_MAX)throw AdminApiException.field("changes","Tối đa "+CHANGES_MAX+" thay đổi một lần");
  var before=new LinkedHashMap<String,OrderItem>();for(var i:d.items())before.put(i.id(),i);
  var touched=new HashSet<String>();
  for(int n=0;n<changes.size();n++){var c=changes.get(n);String op=c==null?null:c.op();
   if(!Set.of("ADD","UPDATE","REMOVE").contains(op))throw AdminApiException.field("changes["+n+"].op","Thao tác không hợp lệ");
   if(op.equals("ADD")!=(c.itemId()==null)||op.equals("REMOVE")!=(c.line()==null))throw AdminApiException.field("changes["+n+"]","Thay đổi thiếu dòng sách");
   if(c.itemId()!=null){if(!before.containsKey(c.itemId()))throw new AdminApiException(404,"not_found");
    if(!touched.add(c.itemId()))throw AdminApiException.field("changes","Mỗi dòng chỉ sửa một lần");}
  }
  var held=inventory.desired(id);
  var lineOf=new HashMap<String,Integer>(); // item id -> index of the change that wrote it
  for(int n=0;n<changes.size();n++){var c=changes.get(n);
   if(c.op().equals("REMOVE")){db.jdbc.update("delete from order_items where id=? and order_id=?",Long.parseLong(c.itemId()),id);continue;}
   try{long line=drafts.writeCompletedLine(id,c.itemId()==null?null:Long.parseLong(c.itemId()),c.line(),actor);lineOf.put(Long.toString(line),n);}
   catch(AdminApiException e){throw prefixed(e,n);}
  }
  var after=db.require(id,false);
  if(after.items().isEmpty())throw AdminApiException.field("changes","Đơn phải còn ít nhất một cuốn. Bỏ hết sách thì dùng Hoàn đơn");
  var summary=summary(before,after.items(),lineOf.keySet());
  if(summary.isEmpty())throw AdminApiException.field("reason","Chưa có thông tin nào thay đổi");
  var wanted=inventory.desired(id);var books=new TreeSet<>(held.keySet());books.addAll(wanted.keySet());stock.lockAll(new ArrayList<>(books));
  // Quick restocks of one book add up: two new lines of a sold-out book may each bring one copy.
  var restocks=new LinkedHashMap<Long,long[]>(); // book -> {add, expected stock, expected reserved, first change}
  for(int n=0;n<changes.size();n++){var c=changes.get(n);var l=c.line();if(l==null||l.addStock()==null&&l.expectedStock()==null&&l.expectedReserved()==null)continue;
   var old=c.itemId()==null?null:before.get(c.itemId());String source=l.sourceType()!=null?l.sourceType():old==null?null:old.sourceType();
   String bookId=l.bookCopyId()!=null&&!l.bookCopyId().isBlank()?l.bookCopyId():old==null?null:old.bookCopyId();
   if(!"CATALOG".equals(source)||bookId==null||l.addStock()==null||l.addStock()<1||l.expectedStock()==null||l.expectedStock()<0||l.expectedReserved()==null||l.expectedReserved()<0)throw AdminApiException.field("changes["+n+"].addStock","Số cuốn tăng thêm không hợp lệ");
   long book=Long.parseLong(bookId);var seen=restocks.get(book);
   if(seen==null)restocks.put(book,new long[]{l.addStock(),l.expectedStock(),l.expectedReserved(),n});
   else if(seen[1]!=l.expectedStock()||seen[2]!=l.expectedReserved())throw new AdminApiException(409,"stock_changed");
   else seen[0]+=l.addStock();
  }
  for(var e:restocks.entrySet()){long book=e.getKey();long[] v=e.getValue();
   var merged=new ItemRequest(null,null,"CATALOG",Long.toString(book),null,null,null,null,null,null,null,null,null,v[0],v[1],v[2]);
   try{drafts.restock(id,merged,r.meta(),actor,match.catalog(book),wanted.getOrDefault(book,0L)-held.getOrDefault(book,0L));}catch(AdminApiException ex){throw prefixed(ex,(int)v[3]);}
  }
  for(long book:books){long delta=held.getOrDefault(book,0L)-wanted.getOrDefault(book,0L);if(delta==0)continue;
   try{stock.adjust(book,delta,actor);}
   catch(AdminApiException e){if(!Set.of("stock_conflict","book_trashed","stock_capacity_conflict").contains(e.error))throw e;
    String code=db.jdbc.queryForObject("select book_code from book_copy where id=?",String.class,book);
    long left=db.jdbc.queryForObject("select coalesce(sum(stock),0) from book_variant where book_copy_id=?",Long.class,book);
    String message=switch(e.error){case "book_trashed"->code+" đang trong Thùng rác";case "stock_capacity_conflict"->"Tồn "+code+" vượt mức tối đa (đang có "+left+" cuốn)";default->"Không đủ tồn "+code+" (còn "+left+" cuốn)";};
    throw new AdminApiException(409,e.error,Map.of("changes["+firstChange(changes,before,lineOf,after.items(),book)+"].quantity",List.of(message)),null);}
  }
  for(var w:wanted.entrySet())db.jdbc.update("insert into order_reservation(order_id,book_copy_id,quantity,state) values(?,?,?,'CONSUMED') on conflict(order_id,book_copy_id) do update set quantity=excluded.quantity,state='CONSUMED',updated_at=current_timestamp",id,w.getKey(),w.getValue());
  for(long book:held.keySet())if(!wanted.containsKey(book))db.jdbc.update("delete from order_reservation where order_id=? and book_copy_id=? and state='CONSUMED'",id,book);
  // The correction records what the customer actually got: new copies count as checked.
  var now=Timestamp.from(db.clock.instant());
  for(var i:after.items()){var old=before.get(i.id());if(old==null||i.quantity()>old.quantity())db.jdbc.update("update order_items set checked_at=?,checked_by=? where id=?",now,actor.getId(),Long.parseLong(i.id()));}
  db.note(id,"ORDER_CORRECTED",note(reason,summary),r.meta(),actor);
  return id;
 });}

 private static AdminApiException prefixed(AdminApiException e,int n){
  if(e.fieldErrors.isEmpty())return e;var fields=new LinkedHashMap<String,List<String>>();
  e.fieldErrors.forEach((k,v)->fields.put("changes["+n+"]."+k,v));return new AdminApiException(e.status,e.error,fields,e.currentVersion);
 }
 /** Index of the first change that touched this book, so the form can point at it. */
 private static int firstChange(List<CorrectionChange> changes,Map<String,OrderItem> before,Map<String,Integer> lineOf,List<OrderItem> after,long book){
  String b=Long.toString(book);int first=Integer.MAX_VALUE;
  for(int n=0;n<changes.size();n++){var c=changes.get(n);var old=c.itemId()==null?null:before.get(c.itemId());if(old!=null&&b.equals(old.bookCopyId())){first=Math.min(first,n);break;}}
  for(var i:after)if(b.equals(i.bookCopyId())&&lineOf.containsKey(i.id()))first=Math.min(first,lineOf.get(i.id()));
  return first==Integer.MAX_VALUE?0:first;
 }
 private static List<String> summary(Map<String,OrderItem> before,List<OrderItem> after,Set<String> written){
  var list=new ArrayList<String>();var now=new HashMap<String,OrderItem>();for(var i:after)now.put(i.id(),i);
  for(var old:before.values()){var i=now.get(old.id());
   if(i==null)list.add("Bỏ "+OrderDraftService.shorten(old.titleSnapshot())+" x"+old.quantity());
   else{String c=OrderDraftService.changes(old,i);if(!c.isEmpty())list.add(OrderDraftService.shorten(old.titleSnapshot())+": "+c);}
  }
  for(var i:after)if(!before.containsKey(i.id())&&written.contains(i.id()))list.add("Thêm "+OrderDraftService.shorten(i.titleSnapshot())+" x"+i.quantity()+" "+OrderDraftService.vnd(i.unitPriceVnd()));
  return list;
 }
 private static String note(String reason,List<String> summary){
  String head="Lý do: "+reason+". ",body=String.join("; ",summary);
  return head.length()+body.length()<=NOTE_MAX?head+body:head+body.substring(0,NOTE_MAX-head.length()-1)+"…";
 }
}
