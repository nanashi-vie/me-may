package vn.memay.combo;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookDtos.Page;
import vn.memay.catalogue.BookQueryService;
import vn.memay.common.AdminApiException;
import vn.memay.order.OrderValidation;
import vn.memay.promotion.FlashSaleSql;
import java.sql.*;
import java.util.*;
import static vn.memay.combo.ComboDtos.*;
/** Admin reads. Availability and "sold" are derived on every read from stock, the trash and orders. */
@Service
@Transactional(readOnly=true)
public class ComboQueryService {
 static final String ROOT="/api/v1/admin/combos";
 /** Sellable copies of book {@code b}: the stock left after orders took theirs. */
 static final String STOCK="(select coalesce(sum(v.stock),0) from book_variant v where v.book_copy_id=b.id)";
 /** Every book of combo {@code c} has a sellable copy and is out of the trash; an empty combo is never in stock. */
 public static final String IN_STOCK="(exists(select 1 from combo_item ci where ci.combo_id=c.id) and not exists(select 1 from combo_item ci join book_copy b on b.id=ci.book_copy_id where ci.combo_id=c.id and (b.deleted_at is not null or "+STOCK+"<1)))";
 /** Combo {@code c} is on a live order line: neither cancelled nor in the trash (drafts count, they hold stock). */
 public static final String SOLD="exists(select 1 from order_items oi join orders o on o.id=oi.order_id where oi.combo_id=c.id and o.status<>'CANCELLED' and o.deleted_at is null)";
 private static final String NAME="regexp_replace(btrim(regexp_replace(replace(normalize(lower(c.name),NFD),'đ','d'),U&'[\\0300-\\036F]','','g')),'\\s+',' ','g')";
 private static final String SELECT="select c.*,s.code source_code,"+IN_STOCK+" in_stock,"+SOLD+" sold,(select count(*) from combo_item ci where ci.combo_id=c.id) item_count,(select cast(ci.media_id as text) from combo_image ci where ci.combo_id=c.id order by ci.position limit 1) cover from combo c left join combo s on s.id=c.source_combo_id";
 private final JdbcTemplate jdbc;
 public ComboQueryService(JdbcTemplate jdbc){this.jdbc=jdbc;}

 public Page<ComboSummary> list(AdminUser actor,String q,String status,String stock,int page,int size){
  BookQueryService.page(page,size);
  String query=OrderValidation.text(q,"q",200,false);
  var where=new StringBuilder(" where true");var args=new ArrayList<Object>();
  if(query!=null){
   where.append(" and (").append(NAME).append(" like ? escape '!' or lower(c.code) like ? escape '!')");
   args.add("%"+literal(OrderValidation.normalizeTitle(query))+"%");args.add("%"+literal(query.toLowerCase(Locale.ROOT))+"%");
  }
  if(status!=null&&!status.isBlank()){where.append(" and c.status=?");args.add(parse(status).name());}
  if(stock!=null&&!stock.isBlank())switch(stock){
   case "IN"->where.append(" and ").append(IN_STOCK);
   case "OUT"->where.append(" and not ").append(IN_STOCK);
   default->throw AdminApiException.field("stock","Chọn IN hoặc OUT");
  }
  long total=jdbc.queryForObject("select count(*) from combo c"+where,Long.class,args.toArray());
  args.add(size);args.add((long)page*size);
  var rows=jdbc.queryForList(SELECT+where+" order by c.created_at desc,c.id desc limit ? offset ?",args.toArray());
  var blockers=blockers(rows.stream().map(r->((Number)r.get("id")).longValue()).toList());
  var items=rows.stream().map(r->summary(r,blockers.getOrDefault(((Number)r.get("id")).longValue(),List.of()))).toList();
  return new Page<>(items,page,size,total,(int)((total+size-1)/size));
 }

 public ComboDetail detail(long id,AdminUser actor){
  var rows=jdbc.queryForList(SELECT+" where c.id=?",id);
  if(rows.isEmpty())throw new AdminApiException(404,"not_found");
  var r=rows.getFirst();var s=summary(r,blockers(List.of(id)).getOrDefault(id,List.of()));
  var books=books(jdbc.queryForList("select book_copy_id from combo_item where combo_id=? order by position",Long.class,id),id,actor);
  var images=jdbc.queryForList("select media_id from combo_image where combo_id=? order by position",UUID.class,id).stream().map(m->new Image(m.toString(),url(m))).toList();
  var topics=jdbc.queryForList("select cast(topic_id as text) from combo_topic where combo_id=? order by topic_id",String.class,id);
  var ages=jdbc.queryForList("select age_group from combo_age_group where combo_id=?",String.class,id).stream().sorted(Comparator.comparingInt(vn.memay.catalogue.BookValidation.AGES::indexOf)).toList();
  Long reference=ComboPricing.reference(books.stream().map(ComboBook::referenceVnd).toList());
  return new ComboDetail(s.id(),s.code(),s.name(),s.coverUrl(),s.itemCount(),s.priceVnd(),s.status(),s.inStock(),s.blockers(),s.sold(),s.version(),s.createdAt(),
   (String)r.get("description"),topics,ages,books,images,reference,ComboPricing.saving(reference,s.priceVnd()),
   r.get("source_combo_id")==null?null:r.get("source_combo_id").toString(),(String)r.get("source_code"),((Timestamp)r.get("updated_at")).toInstant());
 }

 /** Current facts of the given books, in the given order; unknown ids are left out. excludeComboId is the combo being edited. */
 public List<ComboBook> books(List<Long> ids,Long excludeComboId,AdminUser actor){return books(ids,excludeComboId,true);}
 /** The same facts without sharedWith (always empty), for public reads that never show it. */
 List<ComboBook> publicBooks(List<Long> ids){return books(ids,null,false);}
 private List<ComboBook> books(List<Long> ids,Long excludeComboId,boolean withShared){
  if(ids.isEmpty())return List.of();
  var args=new ArrayList<Object>();if(withShared)args.add(excludeComboId);args.addAll(ids);
  var found=new HashMap<Long,ComboBook>();
  jdbc.query("select b.id,b.book_code,b.title,b.weight_g,b.deleted_at,l.price_min_vnd,l.price_max_vnd,l.publication_status,"+STOCK+" stock,"
   +"exists(select 1 from book_media m where m.book_copy_id=b.id and m.role='FRONT' and m.state='ACTIVE') has_cover,"
   +"case when "+FlashSaleSql.SALE+" then fs.sale_price_vnd end sale_price_vnd,"
   +(withShared?"array(select o.code from combo_item oi join combo o on o.id=oi.combo_id where oi.book_copy_id=b.id and o.status='PUBLISHED' and o.id is distinct from cast(? as bigint) order by o.code) shared ":"cast(array[] as text[]) shared ")
   +"from book_copy b join listing l on l.book_copy_id=b.id"+FlashSaleSql.RUNNING_JOIN+"where b.id in ("+marks(ids.size())+")",rs->{
    long stock=rs.getLong("stock");Long sale=rs.getObject("sale_price_vnd",Long.class),min=rs.getObject("price_min_vnd",Long.class);
    var shared=Arrays.asList((String[])rs.getArray("shared").getArray());
    found.put(rs.getLong("id"),new ComboBook(rs.getString("id"),rs.getString("book_code"),rs.getString("title"),
     rs.getBoolean("has_cover")?"/api/v1/admin/books/"+rs.getString("id")+"/media/FRONT/content":null,
     min,rs.getObject("price_max_vnd",Long.class),sale,sale!=null?sale:min,rs.getObject("weight_g",Long.class),stock,
     rs.getString("publication_status"),rs.getTimestamp("deleted_at")!=null,stock<shared.size()+1?shared:List.of()));
   },args.toArray());
  return ids.stream().map(found::get).filter(Objects::nonNull).toList();
 }

 /** Combos an order can take now (spec COMBO §5.5): hidden or published, priced, every book in stock; newest first, at most 20. */
 public List<ComboPick> picker(String q,AdminUser actor){
  String query=OrderValidation.text(q,"q",200,false);var args=new ArrayList<Object>();
  var sql=new StringBuilder("select c.id,c.code,c.name,c.price_vnd,c.status from combo c where c.status in ('HIDDEN','PUBLISHED') and c.price_vnd is not null and "+IN_STOCK);
  if(query!=null){
   sql.append(" and (").append(NAME).append(" like ? escape '!' or lower(c.code) like ? escape '!')");
   args.add("%"+literal(OrderValidation.normalizeTitle(query))+"%");args.add("%"+literal(query.toLowerCase(Locale.ROOT))+"%");
  }
  var rows=jdbc.queryForList(sql+" order by c.created_at desc,c.id desc limit 20",args.toArray());
  var out=new ArrayList<ComboPick>();
  for(var r:rows){long id=((Number)r.get("id")).longValue(),price=((Number)r.get("price_vnd")).longValue();
   var books=books(jdbc.queryForList("select book_copy_id from combo_item where combo_id=? order by position",Long.class,id),id,actor);
   var shares=ComboPricing.split(price,books.stream().map(ComboBook::referenceVnd).toList());
   var picks=new ArrayList<ComboPickBook>();for(int i=0;i<books.size();i++)picks.add(new ComboPickBook(books.get(i),shares.get(i)));
   out.add(new ComboPick(Long.toString(id),(String)r.get("code"),(String)r.get("name"),price,Status.valueOf((String)r.get("status")),picks));
  }
  return out;
 }
 static String url(UUID media){return ROOT+"/images/"+media+"/content";}
 static String marks(int n){return String.join(",",Collections.nCopies(n,"?"));}
 static Status parse(String status){
  try{return Status.valueOf(status);}catch(IllegalArgumentException e){throw AdminApiException.field("status","Trạng thái không hợp lệ");}
 }
 private static String literal(String s){return s.replace("!","!!").replace("%","!%").replace("_","!_");}
 private Map<Long,List<Blocker>> blockers(List<Long> combos){
  var out=new HashMap<Long,List<Blocker>>();if(combos.isEmpty())return out;
  jdbc.query("select ci.combo_id,b.book_code,b.title,case when b.deleted_at is not null then 'TRASHED' else 'OUT_OF_STOCK' end reason from combo_item ci join book_copy b on b.id=ci.book_copy_id where ci.combo_id in ("+marks(combos.size())+") and (b.deleted_at is not null or "+STOCK+"<1) order by ci.combo_id,ci.position",
   rs->{out.computeIfAbsent(rs.getLong(1),k->new ArrayList<>()).add(new Blocker(rs.getString(2),rs.getString(3),rs.getString(4)));},combos.toArray());
  return out;
 }
 private static ComboSummary summary(Map<String,Object> r,List<Blocker> blockers){
  String cover=(String)r.get("cover");
  return new ComboSummary(r.get("id").toString(),(String)r.get("code"),(String)r.get("name"),cover==null?null:url(UUID.fromString(cover)),
   ((Number)r.get("item_count")).intValue(),r.get("price_vnd")==null?null:((Number)r.get("price_vnd")).longValue(),Status.valueOf((String)r.get("status")),
   Boolean.TRUE.equals(r.get("in_stock")),blockers,Boolean.TRUE.equals(r.get("sold")),((Number)r.get("version")).longValue(),((Timestamp)r.get("created_at")).toInstant());
 }
}
