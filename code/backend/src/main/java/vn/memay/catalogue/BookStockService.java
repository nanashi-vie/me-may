package vn.memay.catalogue;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.auth.AdminUser;
import vn.memay.audit.AuditService;
import vn.memay.common.AdminApiException;
import vn.memay.common.VersionedItem;
import java.time.Clock;
import java.sql.Timestamp;
import java.util.*;
@Service
public class BookStockService {
 private final JdbcTemplate jdbc;private final BookVariantStore variants;private final AuditService audit;private final Clock clock;
 public BookStockService(JdbcTemplate jdbc,BookVariantStore variants,AuditService audit,Clock clock){this.jdbc=jdbc;this.variants=variants;this.audit=audit;this.clock=clock;}
 @Transactional(propagation=org.springframework.transaction.annotation.Propagation.MANDATORY)
 public void lockAll(List<Long> ids){lock(new TreeSet<>(ids));}
 /** Locks the books in ascending id order, as every bulk writer does, and reads them as they are once locked. */
 private List<Map<String,Object>> lock(SortedSet<Long> ids){
  var books=jdbc.queryForList("select id,version,availability,deleted_at,updated_at from book_copy where id=any(?) order by id for update",(Object)ids.toArray(Long[]::new));
  if(books.size()!=ids.size())throw new AdminApiException(404,"not_found");
  return books;
 }
 @Transactional
 public long adjust(long id,long delta,AdminUser actor){
  requireActiveOwner(actor);
  var book=lock(new TreeSet<>(List.of(id))).getFirst();
  if(delta<0&&book.get("deleted_at")!=null)throw new AdminApiException(409,"book_trashed");
  var rows=variants.read(id);long current=rows.stream().mapToLong(BookDtos.VariantView::stock).sum();
  long next;try{next=Math.addExact(current,delta);}catch(ArithmeticException e){throw new AdminApiException(409,"stock_capacity_conflict");}
  if(next<0)throw new AdminApiException(409,"stock_conflict");if(next>BookVariantStore.stockLimit(rows))throw new AdminApiException(409,"stock_capacity_conflict");if(delta==0)return current;
  write(id,rows,current,next,book,actor,"ORDER_STOCK");
  return next;
 }
 /** Adds copies the owner just found, only while the sellable stock is still what the owner saw. */
 @Transactional(propagation=org.springframework.transaction.annotation.Propagation.MANDATORY)
 public void restock(long id,long expected,long add,AdminUser actor){
  requireActiveOwner(actor);
  var book=lock(new TreeSet<>(List.of(id))).getFirst();
  if(book.get("deleted_at")!=null)throw new AdminApiException(409,"book_trashed");
  var rows=variants.read(id);long current=rows.stream().mapToLong(BookDtos.VariantView::stock).sum();
  if(current!=expected)throw new AdminApiException(409,"stock_changed");
  if(add<1)throw new IllegalArgumentException("restock adds at least one copy");
  if(add>BookVariantStore.stockLimit(rows)-current)throw new AdminApiException(409,"stock_capacity_conflict");
  write(id,rows,current,current+add,book,actor,"ORDER_RESTOCK");
 }
 /** Zeroes sellable stock all-or-nothing; copies already kept in orders stay reserved. */
 @Transactional
 public List<SoldOut> soldOut(List<VersionedItem> items,AdminUser actor){
  requireActiveOwner(actor);var ordered=VersionedItem.ordered(items,true);
  var books=lock(ordered.navigableKeySet());
  for(var book:books){
   long version=((Number)book.get("version")).longValue();
   if(version!=ordered.get((Long)book.get("id")))throw AdminApiException.conflict(version);
   if(book.get("deleted_at")!=null)throw new AdminApiException(409,"book_trashed");
  }
  // Rows of one book are read and written together with the others: the books stay locked for one short round.
  var stock=new HashMap<Long,Long>();
  jdbc.query("select book_copy_id,sum(stock)::bigint from book_variant where book_copy_id=any(?) group by book_copy_id having sum(stock)>0",
   (org.springframework.jdbc.core.RowCallbackHandler)r->stock.put(r.getLong(1),r.getLong(2)),(Object)ordered.keySet().toArray(Long[]::new));
  var now=now();var result=new ArrayList<SoldOut>();var changes=new ArrayList<AuditService.Change>();
  for(var book:books){
   long id=(Long)book.get("id"),version=((Number)book.get("version")).longValue();Long current=stock.get(id);
   if(current==null){result.add(new SoldOut(Long.toString(id),version,0,BookDtos.Availability.valueOf(book.get("availability").toString()),((Timestamp)book.get("updated_at")).toInstant()));continue;}
   result.add(new SoldOut(Long.toString(id),version+1,0,BookDtos.Availability.SOLD,now));
   changes.add(new AuditService.Change(id,Map.of("totalStock",current,"availability",book.get("availability")),Map.of("totalStock",0L,"availability","SOLD"),version+1));
  }
  if(changes.isEmpty())return result;
  var changed=(Object)changes.stream().map(AuditService.Change::targetId).toArray(Long[]::new);
  jdbc.update("update book_variant set stock=0 where stock>0 and book_copy_id=any(?)",changed);
  touch("SOLD",now,changed);
  audit.recordAll(actor,"BOOK","SOLD_OUT",changes);
  return result;
 }
 public record SoldOut(String id,long version,long totalStock,BookDtos.Availability availability,java.time.Instant updatedAt){}
 private void requireActiveOwner(AdminUser actor){
  if(actor==null||actor.getId()==null||jdbc.queryForList("select id from admin_user where id=? and active=true and role='OWNER' for share",Long.class,actor.getId()).isEmpty())throw new AdminApiException(403,"forbidden");
 }
 private java.time.Instant now(){return clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);}
 private void touch(String availability,java.time.Instant now,Object ids){
  jdbc.update("update book_copy set availability=?,version=version+1,updated_at=? where id=any(?)",availability,Timestamp.from(now),ids);
  jdbc.update("update listing set updated_at=? where book_copy_id=any(?)",Timestamp.from(now),ids);
 }
 private void write(long id,List<BookDtos.VariantView> rows,long current,long next,Map<String,Object> book,AdminUser actor,String action){
  for(var row:BookVariantStore.pooledRows(rows,next))jdbc.update("update book_variant set stock=? where id=? and book_copy_id=?",row.stock(),UUID.fromString(row.id()),id);
  String availability=next>0?"AVAILABLE":"SOLD";touch(availability,now(),new Long[]{id});
  audit.record(actor,"BOOK",id,action,Map.of("totalStock",current,"availability",book.get("availability")),Map.of("totalStock",next,"availability",availability),((Number)book.get("version")).longValue()+1);
 }
}
