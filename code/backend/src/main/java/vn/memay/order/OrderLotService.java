package vn.memay.order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import java.sql.Timestamp;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.order.OrderValidation.*;
/** The official list of lots (owner 20/12/2026). Order lines store a listed name; only this class adds, renames or removes one. */
@Service
public class OrderLotService {
 private static final String LOCK="hashtext('memay.order-lots')";
 private static final String USED="select l.id,l.name,l.created_at,coalesce(u.books,0) books,u.last_used from order_lot l left join(select "+OrderLots.sql("lot_label")+" k,sum(quantity) books,max(added_at) last_used from order_items where lot_label is not null group by 1) u on u.k=l.key order by coalesce(u.last_used,l.created_at) desc,l.id desc";
 private final OrderRepository db;private final OrderMutations access;private final AuditService audit;
 public OrderLotService(OrderRepository db,OrderMutations access,AuditService audit){this.db=db;this.access=access;this.audit=audit;}
 /** A name that only differs from a listed one in spacing or punctuation; the owner decides whether it is another lot. */
 public static final class SimilarLotException extends AdminApiException {public final String similar;SimilarLotException(String similar){super(409,"lot_similar");this.similar=similar;}}
 /** Taken before a transaction writes any order line: a merge then waits for that line and moves it too. */
 public void hold(){db.jdbc.query("select pg_advisory_xact_lock_shared("+LOCK+")",r->{});}
 public List<String> names(boolean all){return db.jdbc.queryForList("select name from("+USED+(all?"":" limit 10")+") l",String.class);}
 public List<LotRow> list(AdminUser actor){access.requireOwner(actor,false);return db.jdbc.query(USED,(r,n)->row(r));}
 private static LotRow row(java.sql.ResultSet r)throws java.sql.SQLException{var used=r.getTimestamp("last_used");return new LotRow(r.getString("id"),r.getString("name"),r.getLong("books"),used==null?null:used.toInstant());}
 /** The listed name of this lot, however it was typed. */
 public Optional<String> find(String label){return db.jdbc.queryForList("select name from order_lot where key=?",String.class,OrderLots.key(label)).stream().findFirst();}
 /** The listed name to write on an order line. Holds the list first, so the lot cannot be merged away before this commits. */
 String require(String label){
  hold();String wanted=text(label,"lotLabel",60,true);
  return find(wanted).orElseThrow(()->AdminApiException.field("lotLabel","Chưa có lô này. Bấm Tạo lô mới hoặc chọn lô có sẵn."));
 }
 @Transactional public LotRow create(String name,boolean confirmSimilar,AdminUser actor){
  access.requireOwner(actor);String wanted=text(name,"name",60,true);
  if(find(wanted).isEmpty()){
   askSimilar(wanted,null,confirmSimilar);
   for(long id:db.jdbc.queryForList("insert into order_lot(name,key,created_at,created_by) values(?,?,?,?) on conflict(key) do nothing returning id",Long.class,wanted,OrderLots.key(wanted),Timestamp.from(db.clock.instant()),actor.getId()))
    audit.recordLot(actor,id,"LOT_CREATE",Map.of(),Map.of("name",wanted));
  }
  return db.jdbc.query("select * from("+USED+") l where name=(select name from order_lot where key=?)",(r,n)->row(r),OrderLots.key(wanted)).getFirst();
 }
 private void askSimilar(String name,Long except,boolean confirmed){
  if(confirmed)return;String key=OrderLots.similarKey(name);
  for(var r:db.jdbc.queryForList("select id,name from order_lot order by id"))
   if(!r.get("id").equals(except)&&OrderLots.similarKey((String)r.get("name")).equals(key))throw new SimilarLotException((String)r.get("name"));
 }
}
