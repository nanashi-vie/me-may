package vn.memay.order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.catalogue.BookImportException;
import vn.memay.catalogue.BookImportGate;
import vn.memay.common.AdminApiException;
import vn.memay.order.OrderImportDtos.*;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
/** Preview and confirm of the order Excel re-import. Confirm applies every change through OrderDraftService in one transaction. */
@Service
public class OrderImportService {
 static final String NOTE="RECONCILE_IMPORT";
 private static final Map<String,String> COLUMNS=Map.of("quantity","Số lượng","unitPriceVnd","Giá bán","unitWeightGrams","Trọng lượng","title","Tên sách","soldOn","Ngày bán","categoryCode","Thể loại","lotLabel",OrderExcelFormat.LOT,"bookCopyId","Mã sách","reason","Mã đơn");
 private final OrderSheetReader reader;private final OrderImportPlanner planner;private final OrderDraftService drafts;private final OrderRepository db;
 private final OrderMutations access;private final CatalogMatchService match;private final BookImportGate gate;private final OrderLotService lots;private final OrderInventory inventory;private final TransactionTemplate tx;
 public OrderImportService(OrderSheetReader reader,OrderImportPlanner planner,OrderDraftService drafts,OrderRepository db,OrderMutations access,CatalogMatchService match,BookImportGate gate,OrderLotService lots,OrderInventory inventory,PlatformTransactionManager transactions){
  this.inventory=inventory;
  this.reader=reader;this.planner=planner;this.drafts=drafts;this.db=db;this.access=access;this.match=match;this.gate=gate;this.lots=lots;this.tx=new TransactionTemplate(transactions);
 }
 public Preview preview(AdminUser actor,byte[] file){
  access.requireOwner(actor,false);
  try(var permit=gate.acquire(actor.getId())){gate.charge(actor.getId());return tx.execute(s->planner.plan(reader.read(file)));}
 }
 /** removeItemIds and addRows are the boxes the owner ticked in the preview with this fingerprint. */
 public Result confirm(AdminUser actor,byte[] file,String fingerprint,List<Long> removeItemIds,List<Integer> addRows){
  access.requireOwner(actor,false);
  try(var permit=gate.acquire(actor.getId())){
   gate.charge(actor.getId());var parsed=reader.read(file);
   return tx.execute(s->{
    lock(parsed.rows().stream().map(OrderSheetReader.FileRow::orderCode).filter(c->!c.isEmpty()).distinct().toList());lots.hold();
    var preview=planner.plan(parsed);
    if(!preview.fingerprint().equals(fingerprint))throw BookImportException.file(409,"fingerprint_mismatch","Đơn hoặc file vừa thay đổi. Kiểm tra lại trước khi nhập.");
    return apply(actor,preview,chosen(preview,new HashSet<>(removeItemIds),new HashSet<>(addRows)));
   });
  }
 }
 private void lock(List<String> codes){
  if(codes.isEmpty())return;
  db.jdbc.queryForList("select id from orders where order_code in ("+String.join(",",Collections.nCopies(codes.size(),"?"))+") order by id for update",Long.class,codes.toArray());
 }
 /** One step of the import: a change from the file, or a web line to remove when change is null. */
 private record Step(OrderPlan order,Change change,Extra removed){
  /** Release stock across every order before taking any: removals and lowered quantities, then other edits, then additions. */
  int phase(){
   if(change==null)return 0;
   if(change.kind()==Kind.ADD)return 2;
   return change.diffs().stream().anyMatch(d->d.field().equals("quantity")&&change.quantity()<Long.parseLong(d.before()))?0:1;
  }
 }
 private static List<Step> chosen(Preview preview,Set<Long> remove,Set<Integer> add){
  var steps=new ArrayList<Step>();var removable=new HashSet<Long>();var optional=new HashSet<Integer>();
  for(var o:preview.orders()){
   for(var e:o.extras()){removable.add(e.itemId());if(remove.contains(e.itemId()))steps.add(new Step(o,null,e));}
   for(var c:o.changes()){if(c.optional())optional.add(c.row());if(!c.optional()||add.contains(c.row()))steps.add(new Step(o,c,null));}
  }
  if(!removable.containsAll(remove)||!optional.containsAll(add))throw BookImportException.file(400,"invalid_selection","Lựa chọn không có trong bản xem trước. Kiểm tra lại file.");
  if(steps.isEmpty())throw BookImportException.file(400,"nothing_to_import","Không có thay đổi nào để nhập.");
  steps.sort(Comparator.comparingInt(Step::phase));
  return steps;
 }
 private Result apply(AdminUser actor,Preview preview,List<Step> steps){
  String reason="Nhập Excel theo mã đơn · "+db.clock.instant().atZone(OrderValidation.ZONE).format(DateTimeFormatter.ofPattern("dd/MM HH:mm"));
  var touched=new LinkedHashMap<Long,OrderLink>();var open=new LinkedHashSet<Long>();var books=new HashSet<Long>();
  for(var step:steps){
   if(step.order().status()==Status.COMPLETED)continue; // Only lot and sale date change there: no stock.
   open.add(step.order().orderId());if(step.change()!=null&&step.change().bookCopyId()!=null)books.add(Long.parseLong(step.change().bookCopyId()));
  }
  inventory.together(open,books,actor,()->steps.forEach(step->write(actor,preview,step,reason,touched)));
  for(long order:touched.keySet())db.note(order,NOTE,reason,new MutationMeta(null,request(preview,"NOTE")),actor);
  return new Result(touched.size(),count(steps,Kind.ADD),count(steps,Kind.UPDATE),count(steps,null),List.copyOf(touched.values()));
 }
 /** Steps of one kind; null counts the web lines removed. */
 private static int count(List<Step> steps,Kind kind){return (int)steps.stream().filter(s->(s.change()==null?null:s.change().kind())==kind).count();}
 private void write(AdminUser actor,Preview preview,Step step,String reason,Map<Long,OrderLink> touched){
   long order=step.order().orderId();var c=step.change();
   try{
    if(step.order().status()==Status.COMPLETED){
     if(c==null||c.kind()!=Kind.UPDATE||!c.diffs().stream().allMatch(d->OrderImportPlanner.COMPLETED_FIELDS.contains(d.field())))
      throw BookImportException.file(400,"invalid_selection","Đơn Hoàn tất chỉ sửa Lô hàng và Ngày bán.");
     drafts.updateCompletedMeta(order,c.itemId(),c.soldOn(),c.lot(),new MutationMeta(version(order),request(preview,"UPDATE:"+c.itemId())),actor);
    }
    else if(c==null){long item=step.removed().itemId();drafts.removeItem(order,item,new ReasonRequest(version(order),request(preview,"REMOVE:"+item),reason),actor);}
    else if(c.kind()==Kind.UPDATE)update(actor,order,c,request(preview,"UPDATE:"+c.itemId()),reason);
    else add(actor,order,c,request(preview,"ADD:"+c.row()));
   }catch(AdminApiException e){throw new BookImportException(422,"import_validation_error",List.of(issue(c==null?null:c.row(),step.order().orderCode(),e)),1);}
   touched.put(order,new OrderLink(Long.toString(order),step.order().orderCode()));
 }
 private void update(AdminUser actor,long orderId,Change c,UUID request,String reason){
  boolean manual="MANUAL".equals(c.sourceType()),renamed=c.diffs().stream().anyMatch(d->d.field().equals("title")),fewer=c.diffs().stream().anyMatch(d->d.field().equals("quantity")&&c.quantity()<Long.parseLong(d.before()));
  drafts.updateItem(orderId,c.itemId(),new ItemRequest(version(orderId),request,null,null,manual?c.title():null,c.unitPrice(),c.quantity(),c.weight(),renamed?confirmed(c.title()):null,fewer?reason:null,c.soldOn().toString(),c.lot(),manual?c.categoryCode():null),actor);
 }
 private void add(AdminUser actor,long orderId,Change c,UUID request){
  boolean manual="MANUAL".equals(c.sourceType());
  drafts.addItem(orderId,new ItemRequest(version(orderId),request,c.sourceType(),c.bookCopyId(),manual?c.title():null,c.unitPrice(),c.quantity(),c.weight(),manual?confirmed(c.title()):null,null,c.soldOn().toString(),c.lot(),c.categoryCode()),actor);
 }
 /** The preview warned about the website book with this title, so confirming the file confirms the outside book. */
 private MatchConfirmation confirmed(String title){
  var m=match.match(title);return m.items().stream().anyMatch(CatalogCandidate::exact)?new MatchConfirmation(m.normalizedTitle(),m.fingerprint()):null;
 }
 private long version(long orderId){return db.jdbc.queryForObject("select version from orders where id=?",Long.class,orderId);}
 /** The fingerprint covers the order versions, so a request id is only ever reused by a retry of the same confirm. */
 private static UUID request(Preview p,String change){return UUID.nameUUIDFromBytes((p.fingerprint()+":"+change).getBytes(StandardCharsets.UTF_8));}
 private static ImportIssue issue(Integer row,String orderCode,AdminApiException e){
  String column="Mã đơn",message;
  if(e.fieldErrors!=null&&!e.fieldErrors.isEmpty()){var f=e.fieldErrors.entrySet().iterator().next();column=COLUMNS.getOrDefault(f.getKey(),"Mã đơn");message=f.getValue().isEmpty()?e.error:f.getValue().getFirst();}
  else message=switch(e.error){
   case "stock_conflict"->"Không đủ tồn kho cho sách này trong đơn "+orderCode+".";
   case "book_trashed"->"Sách này đã vào Thùng rác.";
   default->"Không áp dụng được thay đổi cho đơn "+orderCode+" ("+e.error+"). Kiểm tra lại file rồi thử lại.";
  };
  if("stock_conflict".equals(e.error))column="Số lượng";
  return new ImportIssue(OrderExcelFormat.MAIN,row,column,"invalid",message);
 }
}
