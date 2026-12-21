package vn.memay.order;
import org.springframework.stereotype.Service;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookStockService;
import vn.memay.common.AdminApiException;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.order.OrderValidation.*;
/**
 * Spec COMBO §5.5: a combo joins a draft or kept order as one catalogue line of one copy per book, in one save.
 * Every book must be there; otherwise nothing is written. The order keeps its own prices: a later combo edit changes nothing here.
 *
 * Lock order, after the mutation's owner, receipt and order rows: the lot list (shared), the combo (share, so an edit
 * of its books waits and then sees it sold), then every book row of the order and the combo in ascending id.
 */
@Service
public class OrderComboService {
 private final OrderRepository db;private final OrderMutations mutations;private final OrderDraftService drafts;private final OrderInventory inventory;private final BookStockService stock;private final OrderLotService lots;
 public OrderComboService(OrderRepository db,OrderMutations mutations,OrderDraftService drafts,OrderInventory inventory,BookStockService stock,OrderLotService lots){this.db=db;this.mutations=mutations;this.drafts=drafts;this.inventory=inventory;this.stock=stock;this.lots=lots;}

 public MutationResult add(long id,ComboItemsRequest r,AdminUser actor){return mutations.run(actor,"COMBO_ADD",id,r.meta(),r,()->{
  lots.hold(); // Each line takes it again; a lot merge holds it exclusively, so take it before any book row.
  var d=db.require(id,false);transition(d.status()==Status.DRAFT||d.status()==Status.KEEPING);
  long combo=OrderValidation.id(r.comboId(),"comboId");
  var lines=r.items();if(lines==null||lines.isEmpty())throw AdminApiException.field("items","Chọn combo có sách");
  var wanted=new ArrayList<Long>();
  for(int n=0;n<lines.size();n++){if(lines.get(n)==null)throw AdminApiException.field("items["+n+"]","Thiếu sách");wanted.add(OrderValidation.id(lines.get(n).bookCopyId(),"items["+n+"].bookCopyId"));}
  var status=db.jdbc.queryForList("select status from combo where id=? for share",String.class,combo);
  if(status.isEmpty())throw new AdminApiException(404,"not_found");
  if("RETIRED".equals(status.getFirst()))throw new AdminApiException(409,"combo_retired");
  var books=new HashSet<>(db.jdbc.queryForList("select book_copy_id from combo_item where combo_id=?",Long.class,combo));
  if(wanted.size()!=books.size()||!books.equals(new HashSet<>(wanted)))throw new AdminApiException(409,"combo_changed");
  var inOrder=inventory.desired(id);var held=inventory.held(id);
  var locks=new TreeSet<>(inOrder.keySet());locks.addAll(held.keySet());locks.addAll(books);stock.lockAll(new ArrayList<>(locks));
  requireStock(wanted,inOrder,held);
  for(int n=0;n<lines.size();n++){var l=lines.get(n);
   var line=new ItemRequest(r.version(),r.requestId(),"CATALOG",l.bookCopyId(),null,l.unitPriceVnd(),1L,l.unitWeightGrams(),null,null,r.soldOn(),r.lotLabel());
   try{drafts.writeComboLine(id,d,line,combo,actor);}catch(AdminApiException e){throw prefixed(e,n);}
  }
  drafts.refresh(id,true,true); // Every line is new, so weight and COD change as for one added line.
  return id;
 });}

 /** Each book needs one more copy than this order already holds of it; a short or trashed one stops the whole combo. */
 private void requireStock(List<Long> wanted,Map<Long,Long> inOrder,Map<Long,Long> held){
  var errors=new LinkedHashMap<String,List<String>>();
  for(int n=0;n<wanted.size();n++){long book=wanted.get(n);long need=Math.max(1,inOrder.getOrDefault(book,0L)+1-held.getOrDefault(book,0L));
   var row=db.jdbc.queryForMap("select b.book_code,b.deleted_at is not null trashed,(select coalesce(sum(v.stock),0) from book_variant v where v.book_copy_id=b.id) stock from book_copy b where b.id=?",book);
   String code=(String)row.get("book_code");long left=((Number)row.get("stock")).longValue();
   if(Boolean.TRUE.equals(row.get("trashed")))errors.put("items["+n+"].bookCopyId",List.of(code+" đang trong Thùng rác"));
   else if(left<need)errors.put("items["+n+"].bookCopyId",List.of("Không đủ tồn "+code+" (còn "+left+" cuốn)"));
  }
  if(!errors.isEmpty())throw new AdminApiException(409,"stock_conflict",errors,null);
 }
 /** Line errors point at their line; the sale date and lot are one for the whole combo. */
 private static AdminApiException prefixed(AdminApiException e,int n){
  if(e.fieldErrors.isEmpty())return e;var fields=new LinkedHashMap<String,List<String>>();
  e.fieldErrors.forEach((k,v)->fields.put(Set.of("soldOn","lotLabel").contains(k)?k:"items["+n+"]."+k,v));return new AdminApiException(e.status,e.error,fields,e.currentVersion);
 }
}
