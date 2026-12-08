package vn.memay.order;
import org.springframework.stereotype.Component;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.order.OrderDtos.Status;
import vn.memay.order.OrderExcelFormat.Line;
import vn.memay.order.OrderImportDtos.*;
import vn.memay.order.OrderImportReader.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
/**
 * Compares a re-imported order file with its hidden baseline and with the database. Read-only: only lines listed in the
 * baseline can be updated or removed, so books added on the web after the export are never touched.
 */
@Component
public class OrderImportPlanner {
 static final int MAX_ISSUES=1000;
 private static final String SHEET=OrderExcelFormat.MAIN;
 private static final DateTimeFormatter STAMP=DateTimeFormatter.ofPattern("dd/MM HH:mm");
 private static final String READ_ONLY_COLUMN="Cột này không sửa được ở dòng có sẵn. Sửa trên web, hoặc xóa dòng rồi thêm dòng mới.";
 private final OrderRepository db;private final CatalogMatchService match;
 public OrderImportPlanner(OrderRepository db,CatalogMatchService match){this.db=db;this.match=match;}
 private record Book(long id,String code,Long weight){}
 private record Current(long id,String code,String customerCode,String customerName,String channel,Status status,boolean trashed){}
 public Preview plan(Parsed p){
  var issues=new ArrayList<ImportIssue>(p.issues());var today=db.clock.instant().atZone(OrderValidation.ZONE).toLocalDate();
  var baseline=new LinkedHashMap<Long,Line>();var orderStatus=new HashMap<String,Status>();
  for(var l:p.baseline()){baseline.put(l.itemId(),l);orderStatus.put(l.orderCode(),l.status());}
  var changes=new LinkedHashMap<String,List<Change>>();var unchanged=new HashMap<String,Integer>();var seen=new HashSet<Long>();
  for(var r:p.rows()){
   if(!r.itemId().isEmpty())existing(r,baseline,seen,issues,changes,unchanged);
   else added(r,orderStatus,today,issues,changes);
  }
  for(var l:baseline.values())if(!seen.contains(l.itemId())){
   if(!OrderExcelFormat.EDITABLE.contains(l.status()))issues.add(new ImportIssue(SHEET,null,"Mã dòng","read_only","Đơn "+l.orderCode()+" chỉ để xem."));
   else changes.computeIfAbsent(l.orderCode(),k->new ArrayList<>()).add(new Change(Kind.REMOVE,null,l.itemId(),l.bookCode()==null?"MANUAL":"CATALOG",null,l.bookCode(),l.title(),l.lot(),null,l.soldOn(),l.weight(),l.quantity(),l.unitPrice(),null,null,List.of()));
  }
  var orders=new ArrayList<OrderPlan>();
  if(!changes.isEmpty()){
   var current=orders(changes.keySet());var lines=lines(baseline,changes);
   String conflict=" đã đổi trên web sau lúc xuất ("+p.meta().exportedAt().atZone(OrderValidation.ZONE).format(STAMP)+"). Xuất lại để đối chiếu.";
   for(var e:changes.entrySet()){
    var o=current.get(e.getKey());
    boolean stale=o==null||o.trashed()||!OrderExcelFormat.EDITABLE.contains(o.status())||e.getValue().stream().filter(c->c.kind()!=Kind.ADD).anyMatch(c->{
     var now=lines.get(c.itemId());var then=baseline.get(c.itemId());return now==null||!now.equals(new Line(then.itemId(),then.customerCode(),then.orderCode(),now.status(),then.bookCode(),then.lot(),then.soldOn(),then.category(),then.title(),then.quantity(),then.unitPrice(),then.weight()));});
    if(stale){issues.add(new ImportIssue(SHEET,null,"Mã đơn","conflict","Đơn "+e.getKey()+conflict));continue;}
    var sorted=new ArrayList<>(e.getValue());sorted.sort(Comparator.comparingInt((Change c)->2-c.kind().ordinal()).thenComparingInt(c->c.row()==null?0:c.row()));
    orders.add(new OrderPlan(o.id(),o.code(),o.customerCode(),o.customerName(),o.channel(),o.status(),List.copyOf(sorted),unchanged.getOrDefault(e.getKey(),0)));
   }
   orders.sort(Comparator.comparing((OrderPlan o)->o.customerName()==null?"":o.customerName().toLowerCase(Locale.ROOT)).thenComparing(o->o.customerCode()==null?"":o.customerCode()).thenComparing(OrderPlan::orderCode));
  }
  boolean already=Boolean.TRUE.equals(db.jdbc.queryForObject("select exists(select 1 from order_action_notes where operation='RECONCILE_IMPORT' and request_id=?)",Boolean.class,p.meta().exportId()));
  String fingerprint=issues.isEmpty()&&!already?fingerprint(p.meta().exportId(),orders):null;
  return new Preview(p.meta().exportId(),p.meta().exportedAt(),List.copyOf(orders),List.copyOf(issues.subList(0,Math.min(issues.size(),MAX_ISSUES))),issues.size(),already,fingerprint);
 }
 private void existing(FileRow r,Map<Long,Line> baseline,Set<Long> seen,List<ImportIssue> issues,Map<String,List<Change>> changes,Map<String,Integer> unchanged){
  Long id=whole(r.itemId());Line base=id==null?null:baseline.get(id);
  if(base==null){issues.add(issue(r,"Mã dòng","Mã dòng không có trong file xuất."));return;}
  if(!seen.add(id)){issues.add(issue(r,"Mã dòng","Mã dòng bị lặp."));return;}
  var then=Map.of("Mã đơn",s(base.orderCode()),"Mã sách",s(base.bookCode()),"Lô",s(base.lot()),"Ngày bán",base.soldOn()==null?"":base.soldOn().toString(),"Thể loại",s(base.category()),"Tên sách",s(base.title()),"Trọng lượng",base.weight()==null?"":base.weight().toString());
  boolean ok=true;
  for(String column:OrderExcelFormat.HEADERS)if(then.containsKey(column)&&!then.get(column).trim().equals(r.raw().get(column))){issues.add(issue(r,column,READ_ONLY_COLUMN));ok=false;}
  Long qty=amount(r,"Số lượng",r.quantity(),1,issues),price=amount(r,"Giá bán",r.unitPrice(),0,issues);
  if(!ok||qty==null||price==null)return;
  if(qty==base.quantity()&&price==base.unitPrice()){unchanged.merge(base.orderCode(),1,Integer::sum);return;}
  if(!OrderExcelFormat.EDITABLE.contains(base.status())){issues.add(issue(r,"Số lượng","Đơn "+base.orderCode()+" chỉ để xem."));return;}
  changes.computeIfAbsent(base.orderCode(),k->new ArrayList<>()).add(new Change(Kind.UPDATE,r.row(),id,base.bookCode()==null?"MANUAL":"CATALOG",null,base.bookCode(),base.title(),base.lot(),null,base.soldOn(),base.weight(),qty,price,base.quantity(),base.unitPrice(),List.of()));
 }
 private void added(FileRow r,Map<String,Status> orderStatus,LocalDate today,List<ImportIssue> issues,Map<String,List<Change>> changes){
  int before=issues.size();
  if(r.orderCode().isEmpty()){issues.add(issue(r,"Mã đơn","Nhập Mã đơn cho dòng thêm mới."));return;}
  var status=orderStatus.get(r.orderCode());
  if(status==null){issues.add(issue(r,"Mã đơn","Mã đơn không có trong file xuất; chỉ thêm sách vào đơn đã có trong file."));return;}
  if(!OrderExcelFormat.EDITABLE.contains(status)){issues.add(issue(r,"Mã đơn","Đơn "+r.orderCode()+" chỉ để xem."));return;}
  Long qty=amount(r,"Số lượng",r.quantity(),1,issues),price=amount(r,"Giá bán",r.unitPrice(),0,issues);
  Long weight=null;
  if(!r.weight().isEmpty()){weight=whole(r.weight());if(weight==null||weight<1){issues.add(issue(r,"Trọng lượng","Trọng lượng phải là số nguyên gram từ 1."));weight=null;}}
  LocalDate soldOn=null;
  if(!r.soldOn().isEmpty())try{soldOn=LocalDate.parse(r.soldOn());if(soldOn.isAfter(today))issues.add(issue(r,"Ngày bán","Ngày bán không được sau hôm nay."));}catch(java.time.format.DateTimeParseException e){issues.add(issue(r,"Ngày bán","Ngày bán không hợp lệ."));}
  var warnings=new ArrayList<String>();String source,bookId=null,bookCode=null,title=null,lot=null,category=null;
  if(!r.bookCode().isEmpty()){
   source="CATALOG";var book=book(r.bookCode());
   if(!r.lot().isEmpty()||!r.category().isEmpty())issues.add(issue(r,r.lot().isEmpty()?"Thể loại":"Lô","Lô và Thể loại chỉ dành cho sách ngoài."));
   if(book==null)issues.add(issue(r,"Mã sách","Không tìm thấy sách có mã này."));
   else{
    bookId=Long.toString(book.id());bookCode=book.code();if(weight==null&&r.weight().isEmpty())weight=book.weight();
    if(weight==null&&status==Status.KEEPING)issues.add(issue(r,"Trọng lượng","Sách này chưa có trọng lượng; nhập Trọng lượng hoặc bổ sung trên web."));
    var c=match.catalog(book.id());title=c.title();
    if(price!=null&&!(c.salePriceVnd()!=null&&c.salePriceVnd().equals(price))&&c.priceMinVnd()!=null&&(price<c.priceMinVnd()||price>(c.priceMaxVnd()==null?c.priceMinVnd():c.priceMaxVnd())))
     warnings.add("Giá khác giá hiện tại trên web ("+vnd(c.priceMinVnd())+(c.priceMaxVnd()!=null&&!c.priceMaxVnd().equals(c.priceMinVnd())?"–"+vnd(c.priceMaxVnd()):"")+").");
   }
  }else{
   source="MANUAL";title=r.title();lot=r.lot().isEmpty()?null:r.lot();
   if(title.isEmpty())issues.add(issue(r,"Tên sách","Nhập Tên sách cho sách ngoài."));
   else if(r.weight().isEmpty())issues.add(issue(r,"Trọng lượng","Nhập Trọng lượng cho sách ngoài."));
   if(!r.category().isEmpty()){category=category(r.category());if(category==null)issues.add(issue(r,"Thể loại","Chọn thể loại trong danh sách."));}
   if(!title.isEmpty())match.match(title).items().stream().filter(OrderDtos.CatalogCandidate::exact).findFirst().ifPresent(c->warnings.add("Trùng tên sách trên web ("+c.bookCode()+"); ghi Mã sách nếu là sách này."));
  }
  if(issues.size()>before)return;
  changes.computeIfAbsent(r.orderCode(),k->new ArrayList<>()).add(new Change(Kind.ADD,r.row(),null,source,bookId,bookCode,title,lot,category,soldOn,weight,qty,price,null,null,List.copyOf(warnings)));
 }
 private Map<String,Current> orders(Collection<String> codes){
  var out=new HashMap<String,Current>();
  for(String code:codes)db.jdbc.query("select o.id,o.order_code,o.customer_code_snapshot,o.customer_name_snapshot,o.status,o.deleted_at is not null trashed,"+OrderRepository.CHANNEL+" from orders o left join customer c on c.id=o.customer_id where o.order_code=?",rs->{
   String type=rs.getString("channel_type");
   out.put(code,new Current(rs.getLong("id"),rs.getString("order_code"),rs.getString("customer_code_snapshot"),rs.getString("customer_name_snapshot"),type==null?null:OrderExcelFormat.CHANNEL_LABELS.getOrDefault(type,type)+" · "+rs.getString("channel_value"),Status.valueOf(rs.getString("status")),rs.getBoolean("trashed")));
  },code);
  return out;
 }
 /** Current state of the baseline lines that the file changes, in the same shape as the export. */
 private Map<Long,Line> lines(Map<Long,Line> baseline,Map<String,List<Change>> changes){
  var out=new HashMap<Long,Line>();
  for(var list:changes.values())for(var c:list)if(c.itemId()!=null)
   db.jdbc.query("select oi.id,o.customer_code_snapshot,o.order_code,o.status,oi.book_code_snapshot,oi.lot_label,oi.sold_on,cat.name category,oi.title_snapshot,oi.quantity,oi.unit_price_vnd,oi.unit_weight_grams from order_items oi join orders o on o.id=oi.order_id left join listing l on l.book_copy_id=oi.book_copy_id left join category cat on cat.id=coalesce(oi.category_id,l.category_id) where oi.id=? and o.order_code=?",rs->{
    out.put(rs.getLong("id"),new Line(rs.getLong("id"),rs.getString("customer_code_snapshot"),rs.getString("order_code"),Status.valueOf(rs.getString("status")),rs.getString("book_code_snapshot"),rs.getString("lot_label"),rs.getObject("sold_on",LocalDate.class),rs.getString("category"),rs.getString("title_snapshot"),rs.getLong("quantity"),rs.getLong("unit_price_vnd"),rs.getObject("unit_weight_grams",Long.class)));
   },c.itemId(),baseline.get(c.itemId()).orderCode());
  return out;
 }
 private Book book(String code){return db.jdbc.query("select id,book_code,weight_g from book_copy where upper(book_code)=upper(?) and deleted_at is null",(rs,n)->new Book(rs.getLong(1),rs.getString(2),rs.getObject(3,Long.class)),code).stream().findFirst().orElse(null);}
 private String category(String value){return db.jdbc.query("select code from category where lower(name)=lower(?) or lower(code)=lower(?)",(rs,n)->rs.getString(1),value,value).stream().findFirst().orElse(null);}
 private static Long amount(FileRow r,String column,String value,long min,List<ImportIssue> issues){
  Long n=whole(value);if(n!=null&&n>=min)return n;
  issues.add(issue(r,column,column+" phải là số nguyên từ "+min+"."));return null;
 }
 private static Long whole(String v){if(v==null||!v.matches("\\d{1,15}"))return null;return Long.parseLong(v);}
 private static ImportIssue issue(FileRow r,String column,String message){return new ImportIssue(SHEET,r.row(),column,"invalid",message);}
 private static String s(String v){return v==null?"":v;}
 private static String vnd(Long v){return String.format(Locale.ROOT,"%,d",v).replace(',','.')+"đ";}
 private static String fingerprint(UUID exportId,List<OrderPlan> orders){
  var text=new StringBuilder(exportId.toString());for(var o:orders)text.append('\n').append(o.orderId()).append(o.changes());
  try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.toString().getBytes(StandardCharsets.UTF_8)));}
  catch(java.security.NoSuchAlgorithmException e){throw new IllegalStateException(e);}
 }
}
