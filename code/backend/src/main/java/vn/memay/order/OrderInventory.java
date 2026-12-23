package vn.memay.order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.*;
import vn.memay.catalogue.BookStockService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
@Component
@Transactional(propagation=Propagation.MANDATORY)
public class OrderInventory {
 private final OrderRepository db;private final BookStockService stock;
 public OrderInventory(OrderRepository db,BookStockService stock){this.db=db;this.stock=stock;}
 public Map<Long,Long> desired(long id){var result=new TreeMap<Long,Long>();for(var i:db.items(id))if(i.bookCopyId()!=null)result.merge(Long.parseLong(i.bookCopyId()),i.quantity(),Math::addExact);return result;}
 /** Copies this order took out of the sellable stock, per book. */
 public Map<Long,Long> held(long id){var result=new TreeMap<Long,Long>();for(var row:db.jdbc.queryForList("select book_copy_id,quantity from order_reservation where order_id=? and state='ACTIVE'",id))result.put(((Number)row.get("book_copy_id")).longValue(),((Number)row.get("quantity")).longValue());return result;}
 /**
  * A draft takes its website books out of the sellable stock at once (owner 17/12/2026). Only the book just added or
  * raised has to be there; a book that ran out elsewhere stays short on the draft and is tried again at the next edit.
  */
 public void syncDraft(long id,Long required,AdminUser actor){var amounts=desired(id);var held=held(id);var all=new TreeSet<>(amounts.keySet());all.addAll(held.keySet());stock.lockAll(new ArrayList<>(all));
  for(long book:all){long have=held.getOrDefault(book,0L),need=amounts.getOrDefault(book,0L);
   if(need==have||need>have&&(required==null||required!=book)&&(SEVERAL.get()!=null||!available(book,need-have)))continue;
   stock.adjust(book,have-need,actor);hold(id,book,need);
  }
 }
 /** Set while the edits of several orders run as one: see together. */
 private static final ThreadLocal<Boolean> SEVERAL=new ThreadLocal<>();
 /**
  * Edits of several orders in one transaction. Every book they touch is locked first, in id order like any single edit, so
  * the two never wait for each other. A short draft is tried again only after the last edit: a copy one of these orders
  * gives back goes to the order that asks for it.
  */
 public void together(Collection<Long> orders,Collection<Long> books,AdminUser actor,Runnable edits){
  var all=new TreeSet<>(books);for(long id:orders){all.addAll(desired(id).keySet());all.addAll(held(id).keySet());}
  stock.lockAll(new ArrayList<>(all));
  SEVERAL.set(true);try{edits.run();}finally{SEVERAL.remove();}
  for(long id:orders)if("DRAFT".equals(db.jdbc.queryForObject("select status from orders where id=?",String.class,id)))syncDraft(id,null,actor);
 }
 private boolean available(long book,long quantity){return Boolean.TRUE.equals(db.jdbc.queryForObject("select b.deleted_at is null and (select coalesce(sum(v.stock),0) from book_variant v where v.book_copy_id=b.id)>=? from book_copy b where b.id=?",Boolean.class,quantity,book));}
 public void sync(long id,AdminUser actor){
  var amounts=desired(id);var current=db.jdbc.queryForList("select * from order_reservation where order_id=? order by book_copy_id",id);var all=new TreeSet<>(amounts.keySet());
  for(var row:current){if("CONSUMED".equals(row.get("state")))throw new AdminApiException(409,"transition_conflict");all.add(((Number)row.get("book_copy_id")).longValue());}
  stock.lockAll(new ArrayList<>(all));
  for(long book:all){var row=current.stream().filter(r->((Number)r.get("book_copy_id")).longValue()==book).findFirst().orElse(null);
   long held=row!=null&&"ACTIVE".equals(row.get("state"))?((Number)row.get("quantity")).longValue():0,desired=amounts.getOrDefault(book,0L);
   if(desired!=held)stock.adjust(book,held-desired,actor);
   if(row!=null||desired>0)hold(id,book,desired);
  }
 }
 /** After lines moved between two orders: the first keeps what its remaining lines need, the rest joins what the second already holds. The sellable stock is not touched, so a book the first order was short of stays short somewhere. */
 public void moveHeld(long from,long to){var held=held(from);
  if(Boolean.TRUE.equals(db.jdbc.queryForObject("select exists(select 1 from order_reservation where order_id in (?,?) and state='CONSUMED')",Boolean.class,from,to)))throw new AdminApiException(409,"transition_conflict");
  var left=desired(from);var already=held(to);
  for(var h:held.entrySet()){long book=h.getKey(),stays=Math.min(h.getValue(),left.getOrDefault(book,0L)),goes=h.getValue()-stays;
   if(goes>0){hold(from,book,stays);hold(to,book,already.getOrDefault(book,0L)+goes);}
  }
 }
 private void hold(long id,long book,long quantity){db.jdbc.update("insert into order_reservation(order_id,book_copy_id,quantity,state) values(?,?,?,?) on conflict(order_id,book_copy_id) do update set quantity=excluded.quantity,state=excluded.state,updated_at=current_timestamp",id,book,quantity,quantity>0?"ACTIVE":"RELEASED");}
 public void release(long id,AdminUser actor){var rows=db.jdbc.queryForList("select * from order_reservation where order_id=? and state='ACTIVE' order by book_copy_id",id);stock.lockAll(rows.stream().map(r->((Number)r.get("book_copy_id")).longValue()).toList());
  for(var r:rows)stock.adjust(((Number)r.get("book_copy_id")).longValue(),((Number)r.get("quantity")).longValue(),actor);
  db.jdbc.update("update order_reservation set state='RELEASED',updated_at=current_timestamp where order_id=? and state='ACTIVE'",id);
 }
 public void verify(long id,String state){var amounts=desired(id);var rows=db.jdbc.queryForList("select book_copy_id,quantity,state,returned_quantity from order_reservation where order_id=?",id);var actual=new TreeMap<Long,Long>();
  for(var row:rows)if(state.equals(row.get("state"))){if(((Number)row.get("returned_quantity")).longValue()!=0)throw new AdminApiException(409,"reservation_conflict");actual.put(((Number)row.get("book_copy_id")).longValue(),((Number)row.get("quantity")).longValue());}
  if(!actual.equals(amounts))throw new AdminApiException(409,"reservation_conflict");
 }
}
