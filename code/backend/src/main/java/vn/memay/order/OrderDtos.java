package vn.memay.order;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
public final class OrderDtos {
 private OrderDtos(){}
 public enum Status {DRAFT,KEEPING,READY_TO_SHIP,COMPLETED,CANCELLED}
 /** TRANSFER_IN and TRANSFER_OUT are the two sides of money moved when an order is split (V53); never sent by a client. */
 public enum PaymentType {DEPOSIT,REFUND,TRANSFER_IN,TRANSFER_OUT;
  public boolean outgoing(){return this==REFUND||this==TRANSFER_OUT;}
  public boolean transfer(){return this==TRANSFER_IN||this==TRANSFER_OUT;}
 }
 /** Admin list tabs: which orders they hold and what comes first. The id tie-break keeps paging stable. */
 public enum Group {
  ALL("","o.created_at desc,o.id desc"),
  ACTION("o.status='DRAFT'","o.created_at,o.id"),
  /** Books still to check come first, then whichever was moved to packing longest ago. */
  PACKING("o.status='READY_TO_SHIP'","(i.checked_lines<i.item_lines) desc,coalesce(pk.packing_since,o.created_at),o.id"),
  KEEPING("o.status='KEEPING'","o.created_at desc,o.id desc"),
  COMPLETED("o.status='COMPLETED'","o.completed_at desc nulls last,o.id desc"),
  CLOSED("o.status='CANCELLED'","o.cancelled_at desc nulls last,o.id desc");
  final String condition,order;
  Group(String condition,String order){this.condition=condition;this.order=order;}
 }
 public record MutationMeta(Long version,UUID requestId){}
 public record DuplicateCustomerMatch(String id,String customerCode,String fullName){}
 /** The order a split made; null for every other command, and in receipts saved before V53. */
 public record CreatedOrder(String id,String orderCode){}
 /** The unpublished book an outside line was saved as. */
 public record CreatedBook(String id,String bookCode){}
 public record MutationResult(String id,String orderCode,long version,Status status,@JsonInclude(JsonInclude.Include.NON_EMPTY) List<DuplicateCustomerMatch> duplicatePhoneMatches,@JsonInclude(JsonInclude.Include.NON_NULL) CreatedOrder createdOrder,@JsonInclude(JsonInclude.Include.NON_NULL) CreatedBook createdBook){
  public MutationResult{duplicatePhoneMatches=duplicatePhoneMatches==null?List.of():List.copyOf(duplicatePhoneMatches);}
  public MutationResult(String id,String orderCode,long version,Status status){this(id,orderCode,version,status,List.of(),null,null);}
 }
 public record ItemValue(Long unitPriceVnd,long quantity,Long unitWeightGrams){}
 public record PaymentValue(PaymentType type,long amount,boolean voided){}
 public record Totals(long subtotal,long goodsTotal,Long orderTotal,long paidAmount,Long balance,Long totalBookWeightGrams,boolean provisional,String paymentStatus){}
 /** stockShort: a draft line whose website book is not fully taken out of the sellable stock for this order. */
 public record OrderItem(String id,String sourceType,String bookCopyId,String listingId,String bookCodeSnapshot,String titleSnapshot,long unitPriceVnd,long quantity,Long unitWeightGrams,Instant addedAt,String coverUrl,java.time.LocalDate soldOn,String lotLabel,String categoryCode,String categoryName,String flashSaleCampaignId,String flashSaleCampaignName,Instant checkedAt,boolean stockShort,String comboId,String comboCode){
  public OrderItem(String id,String sourceType,String bookCopyId,String listingId,String bookCodeSnapshot,String titleSnapshot,long unitPriceVnd,long quantity,Long unitWeightGrams,Instant addedAt,String coverUrl,java.time.LocalDate soldOn,String lotLabel){this(id,sourceType,bookCopyId,listingId,bookCodeSnapshot,titleSnapshot,unitPriceVnd,quantity,unitWeightGrams,addedAt,coverUrl,soldOn,lotLabel,null,null,null,null,null,false,null,null);}
  public OrderItem(String id,String sourceType,String bookCopyId,String listingId,String bookCodeSnapshot,String titleSnapshot,long unitPriceVnd,long quantity,Long unitWeightGrams,Instant addedAt,String coverUrl){this(id,sourceType,bookCopyId,listingId,bookCodeSnapshot,titleSnapshot,unitPriceVnd,quantity,unitWeightGrams,addedAt,coverUrl,addedAt==null?null:addedAt.atZone(OrderValidation.ZONE).toLocalDate(),null,null,null,null,null,null,false,null,null);}
  public ItemValue value(){return new ItemValue(unitPriceVnd,quantity,unitWeightGrams);}
 }
 public record OrderPayment(String id,PaymentType transactionType,long amount,Instant occurredAt,String note,String createdBy,Instant createdAt,Instant voidedAt,String voidReason,boolean hasProof,String transferOrderCode){
  public PaymentValue value(){return new PaymentValue(transactionType,amount,voidedAt!=null);}
 }
 public record Shipment(String id,int attemptNo,String state,Map<String,Object> shippingSnapshot,String trackingCode,Instant handedOverAt,Instant failedAt,String failureReason,Instant createdAt){}
 public record CustomerProfile(String fullName,String phone,String defaultAddress){}
 public record OrderDetail(String id,String orderCode,String customerId,String customerCodeSnapshot,String customerNameSnapshot,String customerPhoneSnapshot,
  Status status,String fulfillmentType,long version,Instant createdAt,Instant updatedAt,Instant keepStartedAt,Instant keepUntil,int keepExtensionCount,
  long requiredDepositVnd,String recipientName,String recipientPhone,String shippingAddress,Long shippingFee,Long parcelWeightGrams,
  boolean parcelWeightOverridden,boolean parcelWeightNeedsReview,long codAmount,boolean codNeedsReview,Long declaredValue,String shippingPaymentType,String customerPaymentMode,String trackingCode,String shippingProvider,
  List<OrderItem> items,List<OrderPayment> payments,List<Shipment> shipments,List<ActionNote> notes,List<OrderReturn> returns,Totals totals,long totalQuantity,Instant serverNow,Instant completedAt,Instant cancelledAt,CustomerChannel customerChannel,CustomerProfile customerProfile){
  public OrderDetail(String id,String orderCode,String customerId,String customerCodeSnapshot,String customerNameSnapshot,String customerPhoneSnapshot,
   Status status,String fulfillmentType,long version,Instant createdAt,Instant updatedAt,Instant keepStartedAt,Instant keepUntil,int keepExtensionCount,
   long requiredDepositVnd,String recipientName,String recipientPhone,String shippingAddress,Long shippingFee,Long parcelWeightGrams,
   boolean parcelWeightOverridden,boolean parcelWeightNeedsReview,long codAmount,boolean codNeedsReview,Long declaredValue,String shippingPaymentType,String customerPaymentMode,String trackingCode,String shippingProvider,
   List<OrderItem> items,List<OrderPayment> payments,List<Shipment> shipments,List<ActionNote> notes,List<OrderReturn> returns,Totals totals,long totalQuantity,Instant serverNow,Instant completedAt,Instant cancelledAt,CustomerChannel customerChannel){
   this(id,orderCode,customerId,customerCodeSnapshot,customerNameSnapshot,customerPhoneSnapshot,status,fulfillmentType,version,createdAt,updatedAt,keepStartedAt,keepUntil,keepExtensionCount,requiredDepositVnd,recipientName,recipientPhone,shippingAddress,shippingFee,parcelWeightGrams,parcelWeightOverridden,parcelWeightNeedsReview,codAmount,codNeedsReview,declaredValue,shippingPaymentType,customerPaymentMode,trackingCode,shippingProvider,items,payments,shipments,notes,returns,totals,totalQuantity,serverNow,completedAt,cancelledAt,customerChannel,null);
  }
 }
 public record MatchedItem(String title,long quantity,String bookCode,String lotLabel){}
 public record OrderSummary(String id,String orderCode,String customerId,String customerNameSnapshot,String customerPhoneSnapshot,Status status,String fulfillmentType,
  Instant createdAt,Instant keepUntil,long totalQuantity,Totals totals,long version,String keepWarning,boolean trashable,boolean returned,Instant completedAt,Instant cancelledAt,CustomerChannel customerChannel,Long shippingFee,String shippingProvider,List<MatchedItem> matchedItems,LocalDate lastSoldOn,long itemLines,long checkedLines,Instant packingSince){
  public OrderSummary(String id,String orderCode,String customerId,String customerNameSnapshot,String customerPhoneSnapshot,Status status,String fulfillmentType,
   Instant createdAt,Instant keepUntil,long totalQuantity,Totals totals,long version,String keepWarning,boolean trashable,boolean returned,Instant completedAt,Instant cancelledAt,CustomerChannel customerChannel,Long shippingFee,String shippingProvider){
   this(id,orderCode,customerId,customerNameSnapshot,customerPhoneSnapshot,status,fulfillmentType,createdAt,keepUntil,totalQuantity,totals,version,keepWarning,trashable,returned,completedAt,cancelledAt,customerChannel,shippingFee,shippingProvider,List.of(),null,0,0,null);
  }
 }
 /** One contact handle for the list, TikTok, Threads, Zalo, Facebook, then Instagram; read from the live profile. */
 public record CustomerChannel(String type,String value){}
 public record OrderFilter(String q,String status,String customerId,String createdFrom,String createdTo,String completedFrom,String completedTo,String soldFrom,String soldTo,String keepWarning,int page,int size,String group,String sort,String packing,String lot,Boolean noLot){
  public OrderFilter(String q,String status,String customerId,String createdFrom,String createdTo,String completedFrom,String completedTo,String keepWarning,int page,int size,String group){this(q,status,customerId,createdFrom,createdTo,completedFrom,completedTo,null,null,keepWarning,page,size,group,null,null,null,null);}
  public OrderFilter(String q,String status,String customerId,String createdFrom,String createdTo,String keepWarning,int page,int size,String group){this(q,status,customerId,createdFrom,createdTo,null,null,null,null,keepWarning,page,size,group,null,null,null,null);}
 }
 /** Books sold on the given Vietnam days, by line sale date; cancelled, returned and trashed orders excluded. */
 public record SalesSummary(LocalDate soldFrom,LocalDate soldTo,long books,long orders,long bookAmountVnd,long weightGrams,long booksMissingWeight,boolean allDates,List<LotSales> lots){}
 /** Part of a SalesSummary; label is null for books without a lot. */
 public record LotSales(String label,long books,long bookAmountVnd,long weightGrams,long booksMissingWeight){}
 public record OrderStats(long keeping,long soon,long due,long overdue,long readyToShip,long completed,long draft,long cancelled,long returned,long readyUnchecked){}
 public record Page<T>(List<T> items,int page,int size,long totalElements,long totalPages){}
 public record CatalogCandidate(String id,String listingId,String bookCode,String title,Long weightG,Long priceMinVnd,Long priceMaxVnd,long stock,String publication,long version,String coverUrl,Long salePriceVnd,String flashSaleCampaignId,long reservedQuantity,long totalStock,boolean exact){
  public CatalogCandidate asExact(){return new CatalogCandidate(id,listingId,bookCode,title,weightG,priceMinVnd,priceMaxVnd,stock,publication,version,coverUrl,salePriceVnd,flashSaleCampaignId,reservedQuantity,totalStock,true);}
 }
 /** An outside book sold before, with the values of its latest line. */
 public record ManualTitle(String title,long unitPriceVnd,Long unitWeightGrams,String categoryCode,String categoryName,String lotLabel){}
 public record MatchResult(String normalizedTitle,String fingerprint,List<CatalogCandidate> items){}
 /** A browser tab opened before 10/12/2026 still sends a reason; it is ignored. */
 @com.fasterxml.jackson.annotation.JsonIgnoreProperties("reason")
 public record MatchConfirmation(String normalizedTitle,String fingerprint){}
 public record CreateRequest(String customerId,String fulfillmentType,UUID requestId){public MutationMeta meta(){return new MutationMeta(null,requestId);}}
 public record UpdateRequest(Long version,UUID requestId,String customerId,String fulfillmentType,String recipientName,String recipientPhone,String shippingAddress,Long shippingFee,Long parcelWeightGrams,Boolean parcelWeightOverridden,Boolean syncCustomerProfile){
  public UpdateRequest(Long version,UUID requestId,String customerId,String fulfillmentType,String recipientName,String recipientPhone,String shippingAddress,Long shippingFee,Long parcelWeightGrams,Boolean parcelWeightOverridden){this(version,requestId,customerId,fulfillmentType,recipientName,recipientPhone,shippingAddress,shippingFee,parcelWeightGrams,parcelWeightOverridden,null);}
  public MutationMeta meta(){return new MutationMeta(version,requestId);}
 }
 public record ItemRequest(Long version,UUID requestId,String sourceType,String bookCopyId,String title,Long unitPriceVnd,Long quantity,Long unitWeightGrams,MatchConfirmation matchConfirmation,String reason,String soldOn,String lotLabel,String categoryCode,Long addStock,Long expectedStock,Long expectedReserved,
  /** New outside lines only: also keep the title as one unpublished book. Absent from fingerprints when not sent. */
  @JsonInclude(JsonInclude.Include.NON_NULL) Boolean saveToCatalogue){
  public ItemRequest(Long version,UUID requestId,String sourceType,String bookCopyId,String title,Long unitPriceVnd,Long quantity,Long unitWeightGrams,MatchConfirmation matchConfirmation,String reason,String soldOn,String lotLabel,String categoryCode,Long addStock,Long expectedStock,Long expectedReserved){this(version,requestId,sourceType,bookCopyId,title,unitPriceVnd,quantity,unitWeightGrams,matchConfirmation,reason,soldOn,lotLabel,categoryCode,addStock,expectedStock,expectedReserved,null);}
  public ItemRequest(Long version,UUID requestId,String sourceType,String bookCopyId,String title,Long unitPriceVnd,Long quantity,Long unitWeightGrams,MatchConfirmation matchConfirmation,String reason,String soldOn,String lotLabel,String categoryCode){this(version,requestId,sourceType,bookCopyId,title,unitPriceVnd,quantity,unitWeightGrams,matchConfirmation,reason,soldOn,lotLabel,categoryCode,null,null,null);}
  public ItemRequest(Long version,UUID requestId,String sourceType,String bookCopyId,String title,Long unitPriceVnd,Long quantity,Long unitWeightGrams,MatchConfirmation matchConfirmation,String reason,String soldOn,String lotLabel){this(version,requestId,sourceType,bookCopyId,title,unitPriceVnd,quantity,unitWeightGrams,matchConfirmation,reason,soldOn,lotLabel,null);}
  public MutationMeta meta(){return new MutationMeta(version,requestId);}
 }

 public record ActionNote(String id,String operation,String reason,long version,String actorId,Instant createdAt,String itemId,String bookCodeSnapshot,String titleSnapshot,Long quantityRemoved){}
 public record KeepRequest(Long version,UUID requestId,Boolean allowInsufficientDeposit,String reason){public MutationMeta meta(){return new MutationMeta(version,requestId);}}
 /** One lot of the official list; books counts the copies of every order line carrying it, whatever the order's state. */
 public record LotRow(String id,String name,long books,Instant lastUsedAt){}
 /** A lot renamed or merged; to is null when an empty lot was removed. */
 public record LotChange(String from,String to,long books){}
 /** Ticks or unticks one book line; version guards against ticking a line that changed elsewhere. */
 public record CheckRequest(Long version,Boolean checked){}
 public record ExtendRequest(Long version,UUID requestId,String keepUntilDate,String reason){public MutationMeta meta(){return new MutationMeta(version,requestId);}}
 public record ReasonRequest(Long version,UUID requestId,String reason){public MutationMeta meta(){return new MutationMeta(version,requestId);}}
 /** One change of a completed-order correction: ADD has a line, UPDATE an item id and a line, REMOVE an item id. */
 public record CorrectionChange(String op,String itemId,ItemRequest line){}
 /** Owner 14/12/2026: books on a completed order corrected in one save with one reason. */
 public record CorrectionRequest(Long version,UUID requestId,String reason,List<CorrectionChange> changes){public MutationMeta meta(){return new MutationMeta(version,requestId);}}

 public record SplitItem(String itemId,Long quantity){}
 /** Books leaving this order, and how much of the received money goes along: to a new order of the same customer, or to the open one named by targetOrderId as the owner saw it. */
 public record SplitRequest(Long version,UUID requestId,List<SplitItem> items,Long transferAmount,String targetOrderId,Long targetVersion){
  public SplitRequest(Long version,UUID requestId,List<SplitItem> items,Long transferAmount){this(version,requestId,items,transferAmount,null,null);}
  public MutationMeta meta(){return new MutationMeta(version,requestId);}
 }
 /** A whole combo into an order: items must be exactly the combo's books, each becoming one catalogue line of one copy. */
 public record ComboItemsRequest(Long version,UUID requestId,String comboId,List<ComboLine> items,String soldOn,String lotLabel){public MutationMeta meta(){return new MutationMeta(version,requestId);}}
 public record ComboLine(String bookCopyId,Long unitPriceVnd,Long unitWeightGrams){}

 /** Without a receipt image the note must say why (owner 27/11/2026). */
 public record PaymentRequest(Long version,UUID requestId,PaymentType transactionType,Long amount,String note,Boolean actualConfirmed){public MutationMeta meta(){return new MutationMeta(version,requestId);}}

 /** shippingProvider JNT, SPX or PICKUP; null keeps the order's carrier. */
 public record ShippingRequest(Long version,UUID requestId,String recipientName,String recipientPhone,String shippingAddress,Long shippingFee,Long parcelWeightGrams,Boolean parcelWeightOverridden,Boolean parcelWeightConfirmed,Long codAmount,Boolean codConfirmed,String shippingPaymentType,String customerPaymentMode,String trackingCode,Long additionalShippingFee,String reason,String shippingProvider,Boolean syncCustomerProfile){
  public ShippingRequest(Long version,UUID requestId,String recipientName,String recipientPhone,String shippingAddress,Long shippingFee,Long parcelWeightGrams,Boolean parcelWeightOverridden,Boolean parcelWeightConfirmed,Long codAmount,Boolean codConfirmed,String shippingPaymentType,String customerPaymentMode,String trackingCode,Long additionalShippingFee,String reason,String shippingProvider){this(version,requestId,recipientName,recipientPhone,shippingAddress,shippingFee,parcelWeightGrams,parcelWeightOverridden,parcelWeightConfirmed,codAmount,codConfirmed,shippingPaymentType,customerPaymentMode,trackingCode,additionalShippingFee,reason,shippingProvider,null);}
  public ShippingRequest(Long version,UUID requestId,String recipientName,String recipientPhone,String shippingAddress,Long shippingFee,Long parcelWeightGrams,Boolean parcelWeightOverridden,Boolean parcelWeightConfirmed,Long codAmount,Boolean codConfirmed,String shippingPaymentType,String customerPaymentMode,String trackingCode,Long additionalShippingFee,String reason){this(version,requestId,recipientName,recipientPhone,shippingAddress,shippingFee,parcelWeightGrams,parcelWeightOverridden,parcelWeightConfirmed,codAmount,codConfirmed,shippingPaymentType,customerPaymentMode,trackingCode,additionalShippingFee,reason,null,null);}
  public MutationMeta meta(){return new MutationMeta(version,requestId);}
 }
 /** shippingProvider may switch between JNT and SPX at handover; null keeps the order's carrier. */
 public record ShipRequest(Long version,UUID requestId,String trackingCode,String shippingProvider){
  public ShipRequest(Long version,UUID requestId,String trackingCode){this(version,requestId,trackingCode,null);}
  public MutationMeta meta(){return new MutationMeta(version,requestId);}
 }
 public record ReturnItem(String itemId,Long quantityReceived,Long quantityRestocked,String reason){}
 public record ReturnRequest(Long version,UUID requestId,String reason,Boolean actualConfirmed,List<ReturnItem> items){public MutationMeta meta(){return new MutationMeta(version,requestId);}}
 public record OrderReturn(String id,String itemId,long quantityReceived,long quantityRestocked,String reason,String createdBy,Instant createdAt){}

}
