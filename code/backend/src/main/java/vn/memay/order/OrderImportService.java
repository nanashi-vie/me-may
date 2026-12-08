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
 private static final Map<String,String> COLUMNS=Map.of("quantity","Số lượng","unitPriceVnd","Giá bán","unitWeightGrams","Trọng lượng","title","Tên sách","soldOn","Ngày bán","categoryCode","Thể loại","lotLabel","Lô","bookCopyId","Mã sách","reason","Mã đơn");
 private final OrderImportReader reader;private final OrderImportPlanner planner;private final OrderDraftService drafts;private final OrderRepository db;
 private final OrderMutations access;private final CatalogMatchService match;private final BookImportGate gate;private final TransactionTemplate tx;
 public OrderImportService(OrderImportReader reader,OrderImportPlanner planner,OrderDraftService drafts,OrderRepository db,OrderMutations access,CatalogMatchService match,BookImportGate gate,PlatformTransactionManager transactions){
  this.reader=reader;this.planner=planner;this.drafts=drafts;this.db=db;this.access=access;this.match=match;this.gate=gate;this.tx=new TransactionTemplate(transactions);
 }
 public Preview preview(AdminUser actor,byte[] file){
  access.requireOwner(actor,false);
  try(var permit=gate.acquire(actor.getId())){gate.charge(actor.getId());return tx.execute(s->planner.plan(reader.read(file)));}
 }
 public Result confirm(AdminUser actor,byte[] file,String fingerprint){
  access.requireOwner(actor,false);
  try(var permit=gate.acquire(actor.getId())){
   gate.charge(actor.getId());var parsed=reader.read(file);
   return tx.execute(s->{
    lock(parsed.baseline().stream().map(OrderExcelFormat.Line::orderCode).distinct().toList());
    var preview=planner.plan(parsed);
    if(preview.alreadyImported())throw BookImportException.file(409,"already_imported","File này đã được nhập. Xuất lại nếu cần sửa tiếp.");
    if(!preview.issues().isEmpty())throw new BookImportException(422,"import_validation_error",preview.issues(),preview.totalIssues());
    if(!Objects.equals(preview.fingerprint(),fingerprint))throw BookImportException.file(409,"fingerprint_mismatch","File đã thay đổi; kiểm tra lại trước khi nhập.");
    return apply(actor,preview);
   });
  }
 }
 private void lock(List<String> codes){
  if(codes.isEmpty())return;
  db.jdbc.queryForList("select id from orders where order_code in ("+String.join(",",Collections.nCopies(codes.size(),"?"))+") order by id for update",Long.class,codes.toArray());
 }
 private Result apply(AdminUser actor,Preview preview){
  String reason="Nhập đối chiếu Excel · file xuất "+preview.exportedAt().atZone(OrderValidation.ZONE).format(DateTimeFormatter.ofPattern("dd/MM HH:mm"));
  int added=0,updated=0,removed=0;var links=new ArrayList<OrderLink>();
  // Release stock across every order before taking any: removals and lowered quantities, then other edits, then additions.
  for(int phase=0;phase<3;phase++)for(var o:preview.orders())for(var c:o.changes())if(phase(c)==phase){
   try{
    switch(c.kind()){
     case REMOVE->{drafts.removeItem(o.orderId(),c.itemId(),new ReasonRequest(version(o.orderId()),request(preview,c),reason),actor);removed++;}
     case UPDATE->{update(actor,o.orderId(),c,request(preview,c),reason);updated++;}
     case ADD->{add(actor,o.orderId(),c,request(preview,c),reason);added++;}
    }
   }catch(AdminApiException e){throw new BookImportException(422,"import_validation_error",List.of(issue(c,o.orderCode(),e)),1);}
  }
  for(var o:preview.orders()){
   db.note(o.orderId(),NOTE,reason,new MutationMeta(null,preview.exportId()),actor);
   links.add(new OrderLink(Long.toString(o.orderId()),o.orderCode()));
  }
  return new Result(preview.orders().size(),added,updated,removed,List.copyOf(links));
 }
 private static int phase(Change c){
  return switch(c.kind()){case REMOVE->0;case UPDATE->c.beforeQuantity()!=null&&c.quantity()<c.beforeQuantity()?0:1;case ADD->2;};
 }
 private void update(AdminUser actor,long orderId,Change c,UUID request,String reason){
  var item=db.require(orderId,false).items().stream().filter(i->i.id().equals(c.itemId().toString())).findFirst().orElseThrow(()->new AdminApiException(404,"not_found"));
  drafts.updateItem(orderId,c.itemId(),new ItemRequest(version(orderId),request,null,null,item.titleSnapshot(),c.unitPrice(),c.quantity(),item.unitWeightGrams(),null,c.quantity()<item.quantity()?reason:null,null,item.lotLabel(),item.categoryCode()),actor);
 }
 private void add(AdminUser actor,long orderId,Change c,UUID request,String reason){
  MatchConfirmation confirmation=null;
  if("MANUAL".equals(c.sourceType())){var m=match.match(c.title());if(m.items().stream().anyMatch(CatalogCandidate::exact))confirmation=new MatchConfirmation(m.normalizedTitle(),m.fingerprint(),reason);}
  drafts.addItem(orderId,new ItemRequest(version(orderId),request,c.sourceType(),c.bookCopyId(),"MANUAL".equals(c.sourceType())?c.title():null,c.unitPrice(),c.quantity(),c.weight(),confirmation,null,c.soldOn()==null?null:c.soldOn().toString(),c.lot(),c.categoryCode()),actor);
 }
 private long version(long orderId){return db.jdbc.queryForObject("select version from orders where id=?",Long.class,orderId);}
 /** Same file, same change, same request id: a retried mutation never applies twice. */
 private static UUID request(Preview p,Change c){return UUID.nameUUIDFromBytes((p.exportId()+":"+c.kind()+":"+(c.itemId()!=null?c.itemId():c.row())).getBytes(StandardCharsets.UTF_8));}
 private static ImportIssue issue(Change c,String orderCode,AdminApiException e){
  String column="Mã đơn",message;
  if(e.fieldErrors!=null&&!e.fieldErrors.isEmpty()){var f=e.fieldErrors.entrySet().iterator().next();column=COLUMNS.getOrDefault(f.getKey(),"Mã đơn");message=f.getValue().isEmpty()?e.error:f.getValue().getFirst();}
  else message=switch(e.error){
   case "stock_conflict"->"Không đủ tồn kho cho sách này.";
   case "book_trashed"->"Sách này đã vào Thùng rác.";
   default->"Không áp dụng được thay đổi cho đơn "+orderCode+" ("+e.error+"). Xuất lại rồi thử lại.";
  };
  if("stock_conflict".equals(e.error))column="Số lượng";
  return new ImportIssue(OrderExcelFormat.MAIN,c.row(),column,"invalid",message);
 }
}
