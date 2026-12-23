package vn.memay.order;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import vn.memay.attendance.OwnerPinService;
import vn.memay.common.AdminActorResolver;
import vn.memay.common.AdminApiException;
import vn.memay.common.RecordTrash;
import vn.memay.common.VersionedItem;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import tools.jackson.databind.JsonNode;
import java.net.URI;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
@RestController
@RequestMapping("/api/v1/admin/orders")
public class OrderController {
 private final OrderQueryService queries;private final OrderDraftService drafts;private final OrderKeepService keep;private final OrderPaymentService payments;private final OrderShippingService shipping;private final AdminActorResolver actors;private final OrderRepository db;private final OrderTrashService trash;private final OrderExcelExport sales;private final OwnerPinService pins;private final OrderCorrectionService corrections;private final OrderSplitService splits;private final OrderComboService combos;
 private final vn.memay.media.UploadLimiter uploads;
 public OrderController(OrderQueryService queries,OrderDraftService drafts,OrderKeepService keep,OrderPaymentService payments,OrderShippingService shipping,AdminActorResolver actors,OrderRepository db,OrderTrashService trash,OrderExcelExport sales,OwnerPinService pins,OrderCorrectionService corrections,OrderSplitService splits,OrderComboService combos,vn.memay.media.UploadLimiter uploads){this.uploads=uploads;this.combos=combos;this.splits=splits;this.corrections=corrections;this.pins=pins;this.sales=sales;this.trash=trash;this.queries=queries;this.drafts=drafts;this.keep=keep;this.payments=payments;this.shipping=shipping;this.actors=actors;this.db=db;}
 @GetMapping public Page<OrderSummary> list(Authentication a,@RequestParam Map<String,String> params){return queries.list(filter(params),actors.current(a));}
 @GetMapping("/sales-summary") public SalesSummary salesSummary(Authentication a,@RequestParam Map<String,String> params,@RequestParam(defaultValue="false") boolean all){return queries.salesSummary(filter(params),all,actors.current(a));}
 @GetMapping("/stats") public OrderStats stats(Authentication a,@RequestParam Map<String,String> params){return queries.stats(filter(params),actors.current(a));}
 @GetMapping("/catalog") public Page<CatalogCandidate> catalog(Authentication a,@RequestParam(defaultValue="")String q,@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="20")int size){return queries.catalog(q,page,size,actors.current(a));}
 /** Order lines as Excel: from/to (yyyy-MM-dd) or all=true, optional customerId, statuses comma list (default all four exportable). */
 @GetMapping("/sales-export") public ResponseEntity<byte[]> salesExport(Authentication a,@RequestParam(required=false) String from,@RequestParam(required=false) String to,@RequestParam(defaultValue="false") boolean all,@RequestParam(required=false) String customerId,@RequestParam(required=false) String statuses){
  var actor=actors.current(a);
  if(all&&(from!=null||to!=null))throw new AdminApiException(400,"invalid_request");
  Long customer;try{customer=customerId==null||customerId.isBlank()?null:Long.parseLong(customerId);}catch(NumberFormatException e){throw new AdminApiException(400,"invalid_request");}
  Set<Status> wanted=EnumSet.noneOf(Status.class);
  if(statuses==null)wanted.addAll(OrderExcelFormat.EXPORTABLE);
  else for(String s:statuses.split(","))if(!s.isBlank())try{wanted.add(Status.valueOf(s.trim()));}catch(IllegalArgumentException e){throw AdminApiException.field("statuses","Trạng thái đơn không hợp lệ");}
  var filter=new OrderExcelExport.ExportFilter(all?null:day(from),all?null:day(to),customer,wanted);
  var body=sales.render(filter,actor);
  return ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore()).contentType(org.springframework.http.MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")).header("Content-Disposition","attachment; filename=\""+sales.fileName(filter)+"\"").body(body);
 }
 private static java.time.LocalDate day(String v){try{return java.time.LocalDate.parse(v);}catch(RuntimeException e){throw AdminApiException.field("range","Chọn đủ ngày bắt đầu và ngày kết thúc hợp lệ");}}
 @GetMapping("/lots") public List<String> lots(Authentication a,@RequestParam(defaultValue="false") boolean all){return queries.lots(all,actors.current(a));}
 @GetMapping("/manual-titles") public List<ManualTitle> manualTitles(Authentication a,@RequestParam(defaultValue="") String q){return queries.manualTitles(q,actors.current(a));}
 @GetMapping("/catalog-match") public MatchResult match(Authentication a,@RequestParam String title){return queries.matches(title,actors.current(a));}
 public record TrashChange(@NotNull @PositiveOrZero Long version,@NotNull Boolean trashed,String ownerPin){}
 public record TrashPurge(@NotEmpty List<VersionedItem> items,String ownerPin){}
 @GetMapping("/trash") public RecordTrash.Listing trash(Authentication a,@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="20")int size){return trash.list(actors.current(a),page,size);}
 @GetMapping("/trash/selection") public List<VersionedItem> trashSelection(Authentication a){return trash.selection(actors.current(a));}
 @PostMapping("/trash/purge") public ResponseEntity<Void> purge(Authentication a,@Valid @RequestBody TrashPurge r){var actor=actors.current(a);pins.checkDelete(actor,r.ownerPin());trash.purge(actor,r.items());return ResponseEntity.noContent().build();}
 @PatchMapping("/{id}/trash") public ResponseEntity<Void> changeTrash(Authentication a,@PathVariable long id,@Valid @RequestBody TrashChange r){var actor=actors.current(a);if(r.trashed())pins.checkDelete(actor,r.ownerPin());trash.change(actor,id,r.version(),r.trashed());return ResponseEntity.noContent().build();}
 @GetMapping("/{id}/shipping-quote") public JntFees.Quote quote(Authentication a,@PathVariable long id,@RequestParam(required=false) Long weightGrams,@RequestParam(required=false) Long shippingFee,@RequestParam(required=false) String provider,@RequestParam(required=false) String mode){return queries.shippingQuote(id,weightGrams,shippingFee,provider,mode,actors.current(a));}
 @GetMapping("/{id}") public OrderDetail detail(Authentication a,@PathVariable long id){return queries.detail(id,actors.current(a));}
 @PostMapping public ResponseEntity<MutationResult> create(Authentication a,@RequestBody JsonNode body){var result=drafts.create(decode(body,CreateRequest.class),actors.current(a));return ResponseEntity.created(URI.create("/api/v1/admin/orders/"+result.id())).body(result);}
 @PutMapping("/{id}") public MutationResult update(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return drafts.update(id,decode(body,UpdateRequest.class),actors.current(a));}
 @PostMapping("/{id}/items") public MutationResult add(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return drafts.addItem(id,decode(body,ItemRequest.class),actors.current(a));}
 @PostMapping("/{id}/items/combo") public MutationResult addCombo(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return combos.add(id,decode(body,ComboItemsRequest.class),actors.current(a));}
 @PatchMapping("/{id}/items/{itemId}") public MutationResult item(Authentication a,@PathVariable long id,@PathVariable long itemId,@RequestBody JsonNode body){return drafts.updateItem(id,itemId,decode(body,ItemRequest.class),actors.current(a));}
 @PutMapping("/{id}/items/{itemId}/check") public ResponseEntity<Void> check(Authentication a,@PathVariable long id,@PathVariable long itemId,@RequestBody JsonNode body){drafts.checkItem(id,itemId,decode(body,CheckRequest.class),actors.current(a));return ResponseEntity.noContent().build();}
 @PostMapping("/{id}/corrections") public MutationResult correct(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return corrections.correct(id,decode(body,CorrectionRequest.class),actors.current(a));}
 @DeleteMapping("/{id}/items/{itemId}") public MutationResult remove(Authentication a,@PathVariable long id,@PathVariable long itemId,@RequestBody JsonNode body){return drafts.removeItem(id,itemId,decode(body,ReasonRequest.class),actors.current(a));}
 @PostMapping("/{id}/split") public MutationResult split(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return splits.split(id,decode(body,SplitRequest.class),actors.current(a));}
 @PostMapping("/{id}/keep") public MutationResult keep(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return keep.keep(id,decode(body,KeepRequest.class),actors.current(a));}
 @PostMapping("/{id}/extend-keep") public MutationResult extend(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return keep.extend(id,decode(body,ExtendRequest.class),actors.current(a));}
 @PostMapping("/{id}/reopen") public MutationResult reopen(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return keep.reopen(id,decode(body,ReasonRequest.class),actors.current(a));}
 @PostMapping("/{id}/cancel") public MutationResult cancel(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return keep.cancel(id,decode(body,ReasonRequest.class),actors.current(a));}
 @PostMapping(value="/{id}/payments",consumes=org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE) public MutationResult pay(Authentication a,@PathVariable long id,@RequestPart("payment") String payment,@RequestParam(value="proof",required=false) List<org.springframework.web.multipart.MultipartFile> proof){
  var actor=actors.current(a);var request=decode(readTree(payment),PaymentRequest.class);
  if(proof!=null&&proof.size()>1)throw AdminApiException.field("proof","Chọn đúng 1 ảnh bill chuyển khoản");
  boolean photo=proof!=null&&!proof.isEmpty();
  try(var slot=photo?uploads.acquire(actor.getId()):null){return payments.record(id,request,photo?proof.getFirst().getBytes():null,actor);}catch(java.io.IOException e){throw new AdminApiException(400,"invalid_request");}
 }
 @GetMapping("/{id}/payments/{paymentId}/proof") public ResponseEntity<byte[]> proof(Authentication a,@PathVariable long id,@PathVariable long paymentId){
  var proof=payments.proof(id,paymentId,actors.current(a));
  return ResponseEntity.ok().header("Content-Type",proof.mime()).header("Cache-Control","private, no-store").header("X-Content-Type-Options","nosniff").header("Content-Disposition","inline").body(payments.proofBytes(proof));
 }
 @PostMapping("/{id}/payments/{paymentId}/void") public MutationResult voidPayment(Authentication a,@PathVariable long id,@PathVariable long paymentId,@RequestBody JsonNode body){return payments.voidPayment(id,paymentId,decode(body,ReasonRequest.class),actors.current(a));}
 @PatchMapping("/{id}/bill") public MutationResult saveBill(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return shipping.saveBill(id,decode(body,ShippingRequest.class),actors.current(a));}
 @PostMapping("/{id}/finalize") public MutationResult finalizeOrder(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return shipping.finalizeOrder(id,decode(body,ShippingRequest.class),actors.current(a));}
 @PatchMapping("/{id}/shipping") public MutationResult shipping(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return shipping.updateShipping(id,decode(body,ShippingRequest.class),actors.current(a));}
 @PostMapping("/{id}/ship") public MutationResult ship(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return shipping.ship(id,decode(body,ShipRequest.class),actors.current(a));}
 @PostMapping("/{id}/return") public MutationResult returnOrder(Authentication a,@PathVariable long id,@RequestBody JsonNode body){return shipping.returnOrder(id,decode(body,ReturnRequest.class),actors.current(a));}
 @ExceptionHandler(CatalogMatchService.ManualMatchException.class) public ResponseEntity<?> matches(CatalogMatchService.ManualMatchException e){return ResponseEntity.status(409).header("Cache-Control","no-store").body(Map.of("error",e.error,"message","Kiểm tra sách tương tự và xác nhận sách ngoài.","matches",e.matches));}
 private static OrderFilter filter(Map<String,String> p){try{return new OrderFilter(p.getOrDefault("q",""),p.getOrDefault("status","ALL"),p.get("customerId"),p.get("createdFrom"),p.get("createdTo"),p.get("completedFrom"),p.get("completedTo"),p.get("soldFrom"),p.get("soldTo"),p.getOrDefault("keepWarning","ALL"),Integer.parseInt(p.getOrDefault("page","0")),Integer.parseInt(p.getOrDefault("size","20")),p.getOrDefault("group","ALL"),p.get("sort"),p.get("packing"),p.get("lot"),"true".equals(p.get("noLot")));}catch(NumberFormatException e){throw new AdminApiException(400,"invalid_request");}}
 private JsonNode readTree(String body){try{return db.json.readTree(body);}catch(tools.jackson.core.JacksonException e){throw new AdminApiException(400,"invalid_request");}}
 private <T>T decode(JsonNode body,Class<T> type){strict(body);try{return db.json.readerFor(type).with(tools.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).readValue(body.toString());}
  catch(tools.jackson.databind.exc.InvalidFormatException e){ // An unknown choice or a malformed id: name the field, as strict() does.
   String field=e.getPath().isEmpty()?null:e.getPath().getLast().getPropertyName();
   throw field==null?new AdminApiException(400,"invalid_request"):AdminApiException.field(field,"Giá trị không hợp lệ");
  }catch(tools.jackson.core.JacksonException e){throw new AdminApiException(400,"invalid_request");}}
 private static final Set<String> INTEGERS=Set.of("version","unitPriceVnd","quantity","unitWeightGrams","shippingFee","parcelWeightGrams","codAmount","amount","additionalShippingFee","quantityReceived","quantityRestocked","addStock","expectedStock","expectedReserved","transferAmount","targetVersion");
 private static final Set<String> FLAGS=Set.of("actualConfirmed","codConfirmed","parcelWeightConfirmed","parcelWeightOverridden","allowInsufficientDeposit","syncCustomerProfile","checked","saveToCatalogue");
 private static final Set<String> TEXTS=Set.of("op","customerId","comboId","bookCopyId","itemId","targetOrderId","requestId","transactionType","fulfillmentType","sourceType","shippingProvider","shippingPaymentType","customerPaymentMode","trackingCode","reason","recipientName","recipientPhone","shippingAddress","title","note","occurredAt","keepUntilDate","normalizedTitle","fingerprint");
 private static void strict(JsonNode n){
  if(n==null||!n.isObject())throw AdminApiException.field("body","Nội dung phải là object");
  for(String field:INTEGERS){var v=n.get(field);if(v!=null&&!v.isNull()&&(!v.isIntegralNumber()||!v.canConvertToLong()))throw AdminApiException.field(field,"Nhập số nguyên hợp lệ");}
  for(String field:FLAGS){var v=n.get(field);if(v!=null&&!v.isNull()&&!v.isBoolean())throw AdminApiException.field(field,"Giá trị xác nhận không hợp lệ");}
  for(String field:TEXTS){var v=n.get(field);if(v!=null&&!v.isNull()&&!v.isString())throw AdminApiException.field(field,"Nhập nội dung dạng chữ");}
  var items=n.get("items");if(items!=null&&!items.isNull()){if(!items.isArray()||items.size()>1000)throw AdminApiException.field("items","Tối đa1000 dòng");for(var item:items)strict(item);}
  var changes=n.get("changes");if(changes!=null&&!changes.isNull()){if(!changes.isArray()||changes.size()>OrderCorrectionService.CHANGES_MAX)throw AdminApiException.field("changes","Tối đa "+OrderCorrectionService.CHANGES_MAX+" thay đổi một lần");for(var c:changes){strict(c);var line=c.get("line");if(line!=null&&!line.isNull())strict(line);}}
  var confirmation=n.get("matchConfirmation");if(confirmation!=null&&!confirmation.isNull())strict(confirmation);
 }
}
