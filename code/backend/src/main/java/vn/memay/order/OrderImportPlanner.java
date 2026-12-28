package vn.memay.order;
import org.springframework.stereotype.Component;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.order.OrderDtos.Status;
import vn.memay.order.OrderImportDtos.*;
import vn.memay.order.OrderLineMatcher.*;
import vn.memay.order.OrderSheetReader.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.*;
/** Compares an order file with the orders as they are on the web now, found by order code. Read-only. */
@Component
public class OrderImportPlanner {
 static final int MAX_ISSUES=1000;
 static final Set<String> COMPLETED_FIELDS=Set.of("soldOn","lot");
 private final OrderRepository db;private final CatalogMatchService match;private final OrderLotService lots;
 public OrderImportPlanner(OrderRepository db,CatalogMatchService match,OrderLotService lots){this.db=db;this.match=match;this.lots=lots;}
 private record Book(long id,String code,Long weight){}
 private record Category(String code,String name){}
 private record Current(long id,String code,long version,String customerCode,String customerName,String channel,Set<String> names,Status status,boolean trashed){}
 private record Line(long id,String sourceType,String bookCopyId,String bookCode,String title,String lot,String categoryCode,String category,LocalDate soldOn,Long weight,long quantity,long unitPrice){
  boolean manual(){return "MANUAL".equals(sourceType);}
 }
 /** Collects what one file says about one order. */
 private final class Draft {
  final String sheet;final LocalDate today;final Current order;final List<ImportIssue> issues;final Map<String,String> lots;
  final List<Change> changes=new ArrayList<>();final Set<String> warnings=new LinkedHashSet<>();int unchanged;
  Draft(String sheet,LocalDate today,Current order,List<ImportIssue> issues,Map<String,String> lots){this.lots=lots;this.sheet=sheet;this.today=today;this.order=order;this.issues=issues;}
  boolean editable(){return OrderExcelFormat.EDITABLE.contains(order.status());}
  boolean completedMeta(){return order.status()==Status.COMPLETED;}
  void issue(FileRow r,String column,String message){issues.add(new ImportIssue(sheet,r.row(),column,"invalid",message));}
  void note(FileRow r,String message){warnings.add("Dòng "+r.row()+": "+message);}
  void readOnly(FileRow r){issue(r,"Mã đơn","Đơn "+order.code()+" đang ở trạng thái "+OrderExcelFormat.STATUS_LABELS.get(order.status())+", chỉ để xem.");}
  void completedOnlyMeta(FileRow r){issue(r,"Mã đơn","Đơn "+order.code()+" đã Hoàn tất, nhập Excel chỉ sửa Lô hàng và Ngày bán.");}
  /** Every line written needs a lot; an old line without one is left alone until the file changes it. */
  boolean lot(FileRow r,String lot){if(!s(lot).isBlank())return true;issue(r,OrderExcelFormat.LOT,"Nhập Lô hàng cho dòng này.");return false;}
  /** The listed name of the lot in the file; an unknown one skips the row. An order that is only shown says so instead. */
  String listed(FileRow r){
   String name=lots.get(OrderLots.key(r.lot()));
   if(name!=null||!editable()&&!completedMeta())return name==null?r.lot():name;
   issue(r,OrderExcelFormat.LOT,"Chưa có lô \""+r.lot()+"\", tạo trong Quản lý lô.");return r.lot();
  }
  /** Blank keeps the given value; null with an issue when the cell is not usable. */
  Long amount(FileRow r,String column,String value,Long blank,long min,long max){
   if(value.isEmpty())return blank;
   Long n=whole(value);if(n!=null&&n>=min&&n<=max)return n;
   issue(r,column,column+" phải là số nguyên từ "+min+".");return null;
  }
  LocalDate day(FileRow r,LocalDate blank){
   if(r.soldOn().isEmpty())return blank;
   var d=date(r.soldOn());if(d==null){issue(r,"Ngày bán","Ngày bán không hợp lệ.");return null;}
   if(d.isAfter(today)&&!d.equals(blank)){issue(r,"Ngày bán","Ngày bán không được sau hôm nay.");return null;}
   return d;
  }
  boolean fits(FileRow r,String column,String value,int max){if(value.length()<=max)return true;issue(r,column,column+" tối đa "+max+" ký tự.");return false;}
  /** The category named in the row; null when blank or unknown. */
  Category category(FileRow r){
   if(r.category().isEmpty())return null;
   return db.jdbc.query("select code,name from category where lower(name)=lower(?) or lower(code)=lower(?) order by id limit 1",(rs,n)->new Category(rs.getString(1),rs.getString(2)),r.category(),r.category()).stream().findFirst().orElse(null);
  }
  /** Every outside line written needs a category, like the lot. */
  boolean categorised(FileRow r,String code){
   if(code!=null)return true;
   issue(r,"Thể loại",r.category().isEmpty()?"Nhập Thể loại cho sách ngoài.":"Không có thể loại \""+r.category()+"\".");return false;
  }
  void existing(FileRow r,Line line,By by){
   int before=issues.size();
   if(!r.bookCode().isEmpty()&&!r.bookCode().equalsIgnoreCase(s(line.bookCode())))issue(r,"Mã sách","Không đổi được Mã sách của dòng có sẵn.");
   Long qty=amount(r,"Số lượng",r.quantity(),line.quantity(),1,999999),price=amount(r,"Giá bán",r.unitPrice(),line.unitPrice(),0,OrderValidation.MAX_PRICE),weight=amount(r,"Trọng lượng",r.weight(),line.weight(),1,OrderValidation.MAX);
   var soldOn=day(r,line.soldOn());
   String title=line.title(),lot=line.lot(),categoryCode=line.categoryCode(),category=line.category();
   if(!r.lot().isEmpty()&&!OrderLots.key(r.lot()).equals(OrderLots.key(line.lot()))&&fits(r,OrderExcelFormat.LOT,r.lot(),60))lot=listed(r);
   if(line.manual()){
    if(by==By.ITEM_ID&&!r.title().isEmpty()&&!r.title().equals(s(line.title()).trim())&&fits(r,"Tên sách",r.title(),300))title=r.title();
   }
   if(issues.size()>before)return;
   if(line.manual()){
    var c=r.category().equalsIgnoreCase(s(line.category()))?null:category(r);if(c!=null){categoryCode=c.code();category=c.name();}
    else if(categoryCode!=null&&!r.category().isEmpty()&&!r.category().equalsIgnoreCase(s(line.category())))note(r,"Không có thể loại \""+r.category()+"\", giữ thể loại trên web.");
   }else if(!r.title().isEmpty()&&!TitleMatch.normalize(r.title()).equals(TitleMatch.normalize(line.title()))||!r.category().isEmpty()&&!r.category().equalsIgnoreCase(s(line.category())))keptByCatalogue(r);
   var diffs=new ArrayList<FieldDiff>();
   diff(diffs,"soldOn",line.soldOn(),soldOn);diff(diffs,"quantity",line.quantity(),qty);diff(diffs,"unitPrice",line.unitPrice(),price);diff(diffs,"weight",line.weight(),weight);
   diff(diffs,"title",line.title(),title);diff(diffs,"lot",line.lot(),lot);diff(diffs,"category",line.category(),category);
   if(diffs.isEmpty()){unchanged++;return;}
   if(completedMeta()){
    if(diffs.stream().allMatch(x->COMPLETED_FIELDS.contains(x.field()))){
     if(!lot(r,lot))return;
     changes.add(new Change(Kind.UPDATE,r.row(),line.id(),line.sourceType(),line.bookCopyId(),line.bookCode(),line.title(),lot,line.categoryCode(),soldOn,line.weight(),line.quantity(),line.unitPrice(),List.copyOf(diffs),false,List.of()));
     return;
    }
    completedOnlyMeta(r);return;
   }
   if(!editable()){readOnly(r);return;}
   if(!lot(r,lot)||line.manual()&&!categorised(r,categoryCode))return;
   changes.add(new Change(Kind.UPDATE,r.row(),line.id(),line.sourceType(),line.bookCopyId(),line.bookCode(),title,lot,categoryCode,soldOn,weight,qty,price,List.copyOf(diffs),false,title.equals(line.title())?List.of():sameTitle(title)));
  }
  void added(FileRow r,Web similar){
   if(completedMeta()){completedOnlyMeta(r);return;}
   if(!editable()){readOnly(r);return;}
   int before=issues.size();var warnings=new ArrayList<String>();
   Long qty=amount(r,"Số lượng",r.quantity(),1L,1,999999),price=amount(r,"Giá bán",r.unitPrice(),null,0,OrderValidation.MAX_PRICE),weight=amount(r,"Trọng lượng",r.weight(),null,1,OrderValidation.MAX);
   if(r.unitPrice().isEmpty())issue(r,"Giá bán","Nhập Giá bán cho dòng thêm mới.");
   var soldOn=day(r,today);String source,bookId=null,bookCode=null,title=null,lot=r.lot(),categoryCode=null;if(lot(r,lot)&&fits(r,OrderExcelFormat.LOT,lot,60))lot=listed(r);
   if(!r.bookCode().isEmpty()){
    source="CATALOG";var book=book(r.bookCode());
    if(book==null)issue(r,"Mã sách","Không tìm thấy sách có mã này.");
    else{
     bookId=Long.toString(book.id());bookCode=book.code();if(r.weight().isEmpty())weight=book.weight();
     if(weight==null&&r.weight().isEmpty()&&order.status()==Status.KEEPING)issue(r,"Trọng lượng","Sách này chưa có trọng lượng; nhập Trọng lượng hoặc bổ sung trên web.");
     var c=match.catalog(book.id());title=c.title();
     if(!r.title().isEmpty()&&!TitleMatch.normalize(r.title()).equals(TitleMatch.normalize(title)))warnings.add("Tên sách trong file là \""+r.title()+"\", khác sách có mã này.");
     if(price!=null&&!price.equals(c.salePriceVnd())&&c.priceMinVnd()!=null&&(price<c.priceMinVnd()||price>(c.priceMaxVnd()==null?c.priceMinVnd():c.priceMaxVnd())))
      warnings.add("Giá khác giá hiện tại trên web ("+vnd(c.priceMinVnd())+(c.priceMaxVnd()!=null&&!c.priceMaxVnd().equals(c.priceMinVnd())?"–"+vnd(c.priceMaxVnd()):"")+").");
    }
   }else{
    source="MANUAL";title=r.title();
    if(title.isEmpty())issue(r,"Tên sách","Nhập Tên sách cho sách ngoài.");
    else if(fits(r,"Tên sách",title,300)&&r.weight().isEmpty())issue(r,"Trọng lượng","Nhập Trọng lượng cho sách ngoài.");
   }
   if(issues.size()>before)return;
   if("CATALOG".equals(source)){if(!r.category().isEmpty())keptByCatalogue(r);}
   else{var c=category(r);if(c!=null)categoryCode=c.code();if(!categorised(r,categoryCode))return;warnings.addAll(sameTitle(title));}
   boolean deleted=!r.itemId().isEmpty();
   if(deleted)warnings.add("Dòng này đã bị xóa trên web. Tích nếu muốn thêm lại.");
   if(similar!=null)warnings.add("Có thể là \""+similar.title()+"\" đã có trong đơn.");
   changes.add(new Change(Kind.ADD,r.row(),null,source,bookId,bookCode,title,lot,categoryCode,soldOn,weight,qty,price,List.of(),deleted||similar!=null,List.copyOf(warnings)));
  }
  private void keptByCatalogue(FileRow r){note(r,"Tên sách và Thể loại của sách MM giữ theo kho sách.");}
 }
 public Preview plan(Parsed p){
  var issues=new ArrayList<ImportIssue>(p.issues());var today=db.clock.instant().atZone(OrderValidation.ZONE).toLocalDate();var listed=lots.byKey();
  var byOrder=new LinkedHashMap<String,List<FileRow>>();var plans=new ArrayList<OrderPlan>();var ids=new HashMap<Long,Integer>();
  for(var r:p.rows()){Long id=whole(r.itemId());if(id!=null)ids.merge(id,1,Integer::sum);}
  for(var r:p.rows())if(!r.orderCode().isEmpty())byOrder.computeIfAbsent(r.orderCode(),k->new ArrayList<>()).add(r);
   else if(!r.broken())issues.add(new ImportIssue(p.sheet(),r.row(),"Mã đơn","invalid","Nhập Mã đơn."));
  byOrder.forEach((code,rows)->{
   var order=order(code);
   if(order==null||order.trashed()||!OrderExcelFormat.EXPORTABLE.contains(order.status())){
    String message="Đơn "+code+(order==null?" không tồn tại.":" đã hủy, đã hoàn hoặc trong Thùng rác.");
    for(var r:rows)issues.add(new ImportIssue(p.sheet(),r.row(),"Mã đơn","invalid",message));
    return;
   }
   var plan=plan(new Draft(p.sheet(),today,order,issues,listed),rows,ids);
   if(plan!=null)plans.add(plan);
  });
  plans.sort(Comparator.comparing((OrderPlan o)->s(o.customerName()).toLowerCase(Locale.ROOT)).thenComparing(o->s(o.customerCode())).thenComparing(OrderPlan::orderCode));
  issues.sort(Comparator.comparing(ImportIssue::row,Comparator.nullsFirst(Comparator.naturalOrder())));
  return new Preview(List.copyOf(plans),List.copyOf(issues.subList(0,Math.min(issues.size(),MAX_ISSUES))),issues.size(),(int)issues.stream().map(ImportIssue::row).filter(Objects::nonNull).distinct().count(),fingerprint(plans,issues));
 }
 /** ids counts every Mã dòng in the whole file. */
 private OrderPlan plan(Draft d,List<FileRow> rows,Map<Long,Integer> ids){
  var o=d.order;var lines=new LinkedHashMap<Long,Line>();for(var l:lines(o.id()))lines.put(l.id(),l);
  // Every row claims its line first, so a row left out for an error never makes its book look missing from the file.
  var found=OrderLineMatcher.match(lines.values().stream().map(l->new Web(l.id(),l.bookCode(),l.title(),l.unitPrice(),l.soldOn(),l.lot())).toList(),
   rows.stream().map(r->new Row(r.row(),whole(r.itemId()),r.bookCode(),r.title(),whole(r.unitPrice()),date(r.soldOn()),r.lot())).toList());
  for(var r:rows){
   if(r.broken())continue;
   var pair=found.pairs().get(r.row());boolean byId=pair!=null&&pair.by()==By.ITEM_ID;
   if(!r.itemId().isEmpty()&&whole(r.itemId())==null)d.issue(r,"Mã dòng","Mã dòng không hợp lệ.");
   else if(!r.itemId().isEmpty()&&ids.get(whole(r.itemId()))>1)d.issue(r,"Mã dòng","Mã dòng bị lặp. Sách thêm mới thì để trống Mã dòng.");
   else if(!r.itemId().isEmpty()&&!byId&&exists(whole(r.itemId())))d.issue(r,"Mã dòng","Mã dòng thuộc đơn khác.");
   else if(!r.customerCode().isEmpty()&&!r.customerCode().equalsIgnoreCase(s(o.customerCode())))d.issue(r,"Mã khách","Mã khách không phải khách của đơn "+o.code()+".");
   else{
    if(r.customerCode().isEmpty()&&!r.customerName().isEmpty()&&!o.names().contains(TitleMatch.normalize(r.customerName())))d.warnings.add("Tên khách trong file là \""+r.customerName()+"\".");
    if(pair!=null)d.existing(r,lines.get(pair.web().itemId()),pair.by());else d.added(r,found.similar().get(r.row()));
   }
  }
  if(d.completedMeta()){
   if(d.changes.isEmpty())return null;
   return new OrderPlan(o.id(),o.code(),o.version(),o.customerCode(),o.customerName(),o.channel(),o.status(),List.copyOf(d.changes),List.of(),d.unchanged,List.copyOf(d.warnings));
  }
  if(!d.editable())return null;
  // A line named by any row of the file is not missing from it, even when that row has a wrong or empty Mã đơn.
  var extras=found.extras().stream().filter(w->!ids.containsKey(w.itemId())).map(w->lines.get(w.itemId())).map(l->new Extra(l.id(),l.bookCode(),l.title(),l.soldOn(),l.quantity(),l.unitPrice())).toList();
  if(d.changes.isEmpty()&&extras.isEmpty()&&d.warnings.isEmpty())return null;
  return new OrderPlan(o.id(),o.code(),o.version(),o.customerCode(),o.customerName(),o.channel(),o.status(),List.copyOf(d.changes),extras,d.unchanged,List.copyOf(d.warnings));
 }
 private boolean exists(long itemId){return Boolean.TRUE.equals(db.jdbc.queryForObject("select exists(select 1 from order_items where id=?)",Boolean.class,itemId));}
 private Current order(String code){
  return db.jdbc.query("select o.id,o.order_code,o.version,o.customer_code_snapshot,o.customer_name_snapshot,o.status,o.deleted_at is not null trashed,c.full_name,c.tiktok_id,c.threads_id,c.zalo_name,c.facebook_name,c.instagram_id,"+OrderRepository.CHANNEL+" from orders o left join customer c on c.id=o.customer_id where o.order_code=?",(rs,n)->{
   String type=rs.getString("channel_type");var names=new HashSet<String>();
   for(String column:List.of("customer_name_snapshot","full_name","tiktok_id","threads_id","zalo_name","facebook_name","instagram_id"))names.add(TitleMatch.normalize(rs.getString(column)));
   return new Current(rs.getLong("id"),rs.getString("order_code"),rs.getLong("version"),rs.getString("customer_code_snapshot"),rs.getString("customer_name_snapshot"),type==null?null:OrderExcelFormat.CHANNEL_LABELS.getOrDefault(type,type)+" · "+rs.getString("channel_value"),names,Status.valueOf(rs.getString("status")),rs.getBoolean("trashed"));
  },code).stream().findFirst().orElse(null);
 }
 private List<Line> lines(long orderId){
  return db.jdbc.query("select oi.id,oi.source_type,oi.book_copy_id,oi.book_code_snapshot,oi.title_snapshot,oi.lot_label,cat.code category_code,cat.name category,oi.sold_on,oi.unit_weight_grams,oi.quantity,oi.unit_price_vnd from order_items oi left join listing l on l.book_copy_id=oi.book_copy_id left join category cat on cat.id=coalesce(oi.category_id,l.category_id) where oi.order_id=? order by oi.sold_on,oi.id",
   (rs,n)->new Line(rs.getLong("id"),rs.getString("source_type"),rs.getString("book_copy_id"),rs.getString("book_code_snapshot"),rs.getString("title_snapshot"),rs.getString("lot_label"),rs.getString("category_code"),rs.getString("category"),rs.getObject("sold_on",LocalDate.class),rs.getObject("unit_weight_grams",Long.class),rs.getLong("quantity"),rs.getLong("unit_price_vnd")),orderId);
 }
 private Book book(String code){return db.jdbc.query("select id,book_code,weight_g from book_copy where upper(book_code)=upper(?) and deleted_at is null",(rs,n)->new Book(rs.getLong(1),rs.getString(2),rs.getObject(3,Long.class)),code).stream().findFirst().orElse(null);}
 private List<String> sameTitle(String title){return match.match(title).items().stream().filter(OrderDtos.CatalogCandidate::exact).findFirst().map(c->List.of("Trùng tên sách trên web ("+c.bookCode()+"); ghi Mã sách nếu là sách này.")).orElse(List.of());}
 private static void diff(List<FieldDiff> out,String field,Object before,Object after){if(!Objects.equals(before,after))out.add(new FieldDiff(field,before==null?null:before.toString(),after==null?null:after.toString()));}
 private static LocalDate date(String v){try{return v.isEmpty()?null:LocalDate.parse(v);}catch(java.time.format.DateTimeParseException e){return null;}}
 private static Long whole(String v){return v.matches("\\d{1,15}")?Long.valueOf(v):null;}
 private static String s(String v){return v==null?"":v;}
 private static String vnd(Long v){return String.format(Locale.ROOT,"%,d",v).replace(',','.')+"đ";}
 /** Covers the order versions and everything the owner was shown, so a confirm only applies what was reviewed. */
 private String fingerprint(List<OrderPlan> orders,List<ImportIssue> issues){
  try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(db.json.writeValueAsString(List.of(orders,issues)).getBytes(StandardCharsets.UTF_8)));}
  catch(java.security.NoSuchAlgorithmException e){throw new IllegalStateException(e);}
 }
}
