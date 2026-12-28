import type { ComboBook, ComboStatus } from '../combos/combo-model';
export type OrderStatus =
  'DRAFT' | 'KEEPING' | 'READY_TO_SHIP' | 'COMPLETED' | 'CANCELLED';
/** What staff see: a cancelled order closed after delivery is shown as RETURNED. */
export type OrderDisplayStatus = OrderStatus | 'RETURNED';
/** TRANSFER_* are the two sides of money moved by a split; only DEPOSIT and REFUND are ever sent. */
export type PaymentType = 'DEPOSIT' | 'REFUND' | 'TRANSFER_IN' | 'TRANSFER_OUT';
export type CustomerPaymentMode = 'RECIPIENT' | 'MONTHLY';
export type ShippingPaymentType = 'PP_CASH' | 'CC_CASH' | 'PP_PM';
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
export type OrderGroup = 'ALL' | 'ACTION' | 'KEEPING' | 'PACKING' | 'COMPLETED' | 'CLOSED';
export type OrderDateField = 'CREATED' | 'SOLD' | 'COMPLETED';
export type OrderSort =
  | 'created_desc'
  | 'created_asc'
  | 'sold_desc'
  | 'sold_asc'
  | 'completed_desc'
  | 'completed_asc';
export interface OrderFilter {
  group?: OrderGroup;
  q: string;
  status: OrderDisplayStatus | 'ALL';
  customerId?: string;
  createdFrom: string;
  createdTo: string;
  completedFrom: string;
  completedTo: string;
  soldFrom: string;
  soldTo: string;
  keepWarning: 'ALL' | 'SOON' | 'DUE' | 'OVERDUE';
  /** Packing orders by whether every book was checked. */
  packing?: 'ALL' | 'UNCHECKED' | 'CHECKED';
  /** One lot by name, or lines without a lot; never both. */
  lot?: string;
  noLot?: '' | 'true';
  sort?: OrderSort | '';
  page: number;
  size: number;
}
/** An outside book entered before, with the values of its latest line. */
export interface ManualTitle {
  title: string;
  unitPriceVnd: number;
  unitWeightGrams: number | null;
  categoryCode: string | null;
  categoryName: string | null;
  lotLabel: string | null;
}
export type LotPick = { lot: string } | { noLot: true };
/** Part of a SalesSummary; label is null for books without a lot. */
export interface LotSales {
  label: string | null;
  books: number;
  bookAmountVnd: number;
  weightGrams: number;
  booksMissingWeight: number;
}
/** Books sold on the asked days (by line sale date), from GET /orders/sales-summary. */
export interface SalesSummary {
  soldFrom: string | null;
  soldTo: string | null;
  books: number;
  orders: number;
  bookAmountVnd: number;
  weightGrams: number;
  booksMissingWeight: number;
  /** Missing from an older server. */
  allDates?: boolean;
  lots?: LotSales[];
}
export interface OrderStats {
  keeping: number;
  soon: number;
  due: number;
  overdue: number;
  readyToShip: number;
  completed: number;
  draft: number;
  cancelled: number;
  returned: number;
  /** Part of readyToShip with a book still unchecked. */
  readyUnchecked: number;
}
export interface Totals {
  subtotal: number;
  goodsTotal: number;
  orderTotal: number | null;
  paidAmount: number;
  balance: number | null;
  totalBookWeightGrams: number | null;
  provisional: boolean;
  paymentStatus: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERPAID' | 'PROVISIONAL';
}
export interface MatchedOrderItem {
  title: string;
  quantity: number;
  bookCode: string | null;
  lotLabel: string | null;
}
export interface OrderSummary {
  trashable?: boolean;
  returned?: boolean;
  id: string;
  orderCode: string;
  customerId: string;
  customerNameSnapshot: string;
  customerPhoneSnapshot: string | null;
  status: OrderStatus;
  createdAt: string;
  keepUntil: string | null;
  completedAt?: string | null;
  /** Latest sale day (yyyy-MM-dd, Vietnam) of its book lines; null while it has none. */
  lastSoldOn?: string | null;
  cancelledAt?: string | null;
  totalQuantity: number;
  totals: Totals;
  version: number;
  keepWarning: string;
  /** One contact handle from the live customer profile: TikTok, Threads, Zalo, Facebook, then Instagram. */
  customerChannel?: { type: 'TIKTOK' | 'THREADS' | 'ZALO' | 'FACEBOOK' | 'INSTAGRAM'; value: string } | null;
  shippingFee?: number | null;
  shippingProvider?: string | null;
  matchedItems?: MatchedOrderItem[];
  /** Book lines and how many of them were checked. */
  itemLines?: number;
  checkedLines?: number;
  /** When the order was moved to packing; null for any other status. */
  packingSince?: string | null;
}
export interface OrderItem {
  id: string;
  sourceType: 'CATALOG' | 'MANUAL';
  bookCopyId: string | null;
  listingId: string | null;
  bookCodeSnapshot: string | null;
  titleSnapshot: string;
  unitPriceVnd: number;
  quantity: number;
  unitWeightGrams: number | null;
  addedAt: string;
  /** Sale date (yyyy-MM-dd, shop clock); starts as the day the line was added. */
  soldOn: string;
  /** Stock lot this copy came from, in the owner's own words. */
  lotLabel: string | null;
  /** Running campaign this line's price came from; null otherwise. */
  flashSaleCampaignId: string | null;
  flashSaleCampaignName: string | null;
  /** Category of an outside book; null for website books and old rows. */
  categoryCode: string | null;
  categoryName: string | null;
  /** Admin cover image of a website book; null for outside books or books without a front image. */
  coverUrl?: string | null;
  /** When the owner found this book while checking the order; null until then. */
  checkedAt?: string | null;
  /** Draft line whose website book ran out before this order could take it out of the stock. */
  stockShort?: boolean;
  /** Combo this line was sold with; null for a normal line. */
  comboId?: string | null;
  comboCode?: string | null;
}
export interface OrderPayment {
  id: string;
  transactionType: PaymentType;
  amount: number;
  occurredAt: string;
  note: string | null;
  createdBy: string;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  hasProof: boolean;
  /** The other order of a transfer; null for money received or refunded. */
  transferOrderCode?: string | null;
}
export interface Shipment {
  id: string;
  attemptNo: number;
  state: 'PLANNED' | 'HANDED_OVER' | 'FAILED' | 'ABORTED';
  shippingSnapshot: {
    recipientName: string;
    recipientPhone: string;
    shippingAddress: string;
    shippingProvider: string;
    shippingService: string;
    customerPaymentMode?: CustomerPaymentMode | null;
    shippingPaymentType: ShippingPaymentType;
    shippingFee: number;
    additionalShippingFee: number;
    parcelWeightGrams: number;
    parcelCount: number;
    codAmount: number;
    declaredValue: number;
    /** J&T fees at bill time; absent on bills saved before 29/11/2026 and on other carriers. */
    jntActualFee?: number;
    jntInsuranceFee?: number;
    jntTotalFee?: number;
  };
  trackingCode: string | null;
  handedOverAt: string | null;
  failedAt: string | null;
  failureReason: string | null;
  /** When this bill was saved; missing from older backends. */
  createdAt?: string;
}
export interface ActionNote {
  id: string;
  operation: string;
  reason: string;
  version: number;
  actorId: string;
  createdAt: string;
  itemId: string | null;
  bookCodeSnapshot: string | null;
  titleSnapshot: string | null;
  quantityRemoved: number | null;
}
export interface OrderReturn {
  id: string;
  itemId: string;
  quantityReceived: number;
  quantityRestocked: number;
  reason: string;
  createdBy: string;
  createdAt: string;
}
export interface CustomerProfile {
  fullName: string;
  phone: string | null;
  defaultAddress: string | null;
}
export interface OrderDetail extends Omit<OrderSummary, 'keepWarning'> {
  customerProfile?: CustomerProfile | null;
  updatedAt: string;
  keepStartedAt: string | null;
  keepExtensionCount: number;
  requiredDepositVnd: number;
  recipientName: string | null;
  recipientPhone: string | null;
  shippingAddress: string | null;
  shippingFee: number | null;
  parcelWeightGrams: number | null;
  parcelWeightOverridden: boolean;
  parcelWeightNeedsReview: boolean;
  codAmount: number;
  codNeedsReview: boolean;
  declaredValue: number | null;
  customerPaymentMode?: CustomerPaymentMode | null;
  shippingPaymentType: ShippingPaymentType;
  trackingCode: string | null;
  /** JNT, SPX or PICKUP; orders saved before 27/11/2026 may still say "J&T". */
  shippingProvider?: string | null;
  items: OrderItem[];
  payments: OrderPayment[];
  shipments: Shipment[];
  notes: ActionNote[];
  returns: OrderReturn[];
  serverNow: string;
  customerCodeSnapshot: string;
}
export interface CatalogCandidate {
  id: string;
  listingId: string;
  bookCode: string;
  title: string;
  weightG: number | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  stock: number;
  publication: string;
  version: number;
  coverUrl: string | null;
  salePriceVnd: number | null;
  flashSaleCampaignId: string | null;
  reservedQuantity: number;
  totalStock: number;
  /** Title equals the searched one after normalization; needs confirmation. */
  exact: boolean;
}
export interface MatchResult {
  normalizedTitle: string;
  fingerprint: string;
  items: CatalogCandidate[];
}
export interface MatchConfirmation {
  normalizedTitle: string;
  fingerprint: string;
}
export interface MutationMeta {
  version: number;
  requestId: string;
}
export interface ReasonRequest extends MutationMeta {
  reason: string | null;
}
export interface DuplicateCustomerMatch {
  id: string;
  customerCode: string;
  fullName: string;
}
/** One lot of the official list; books counts its copies in every order, whatever the state. */
export interface LotRow {
  id: string;
  name: string;
  books: number;
  lastUsedAt: string | null;
}
/** A lot renamed or merged; to is null when an empty lot was removed. */
export interface LotChange {
  from: string;
  to: string | null;
  books: number;
}
export interface MutationResult {
  id: string;
  orderCode: string;
  version: number;
  status: OrderStatus;
  duplicatePhoneMatches?: DuplicateCustomerMatch[];
  /** The order a split made. */
  createdOrder?: { id: string; orderCode: string };
  /** The unpublished book an outside line was saved as. */
  createdBook?: { id: string; bookCode: string };
}
export interface ItemWrite extends MutationMeta {
  sourceType: 'CATALOG' | 'MANUAL';
  bookCopyId: string | null;
  title: string | null;
  unitPriceVnd: number;
  quantity: number;
  unitWeightGrams: number | null;
  matchConfirmation: MatchConfirmation | null;
  reason?: string | null;
  /** Missing keeps the line's date (today for a new line). */
  soldOn?: string | null;
  lotLabel?: string | null;
  /** Outside books only; must be sent every save, a missing code clears it. */
  categoryCode?: string | null;
  /** New website-book lines only: copies just found at the shop, and the sellable and held copies the owner saw. */
  addStock?: number | null;
  expectedStock?: number | null;
  expectedReserved?: number | null;
  /** New outside lines only: also keep it as one unpublished book, stock 0. Older servers refuse the field, so it is only sent when true. */
  saveToCatalogue?: boolean;
}
/** A combo for the Add books box: its books in order, each with the price share its order line starts from. */
export interface ComboPick {
  id: string;
  code: string;
  name: string;
  priceVnd: number | null;
  status: ComboStatus;
  books: { book: ComboBook; unitPriceVnd: number }[];
}
/** A whole combo into an order, as the combo form returns it, before version and request id are added. */
export interface ComboItemsWrite {
  comboId: string;
  items: { bookCopyId: string; unitPriceVnd: number; unitWeightGrams: number | null }[];
  soldOn: string;
  lotLabel: string;
}
/** A book line as the item form returns it, before version and request id are added. */
export type ItemDraft = Omit<ItemWrite, 'version' | 'requestId' | 'reason'>;
/** One change of a completed-order correction (owner 14/12/2026). */
export type CorrectionChange =
  | { op: 'ADD'; line: ItemDraft }
  | { op: 'UPDATE'; itemId: string; line: ItemDraft }
  | { op: 'REMOVE'; itemId: string };
export interface CorrectionWrite extends MutationMeta {
  reason: string;
  changes: CorrectionChange[];
}
/** Books leaving an order, and the received money that goes along: for a new order of the same customer, or for the open one named here as it was on screen. */
export interface SplitWrite extends MutationMeta {
  items: { itemId: string; quantity: number }[];
  transferAmount: number;
  targetOrderId?: string;
  targetVersion?: number;
}
export interface PaymentWrite {
  transactionType: 'DEPOSIT' | 'REFUND';
  amount: number;
  note: string;
  actualConfirmed?: boolean;
  version: number;
  requestId: string;
}
export type OrderAction =
  | 'keep'
  | 'extend-keep'
  | 'reopen'
  | 'cancel'
  | 'bill'
  | 'finalize'
  | 'shipping'
  | 'ship'
  | 'return';
export const STATUS_LABELS: Record<OrderDisplayStatus, string> = {
  DRAFT: 'Nháp',
  KEEPING: 'Đang keep',
  READY_TO_SHIP: 'Đang đóng gói',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  RETURNED: 'Đã hoàn đơn',
};
export const statusLabel = (o: { status: OrderStatus; returned?: boolean; returns?: unknown[] }) =>
  STATUS_LABELS[o.status === 'CANCELLED' && (o.returned || o.returns?.length) ? 'RETURNED' : o.status];
/** Badge colour class shared by the list and the detail page. */
export const statusTone = (o: { status: OrderStatus }) =>
  o.status === 'READY_TO_SHIP' ? 'packing' : o.status === 'CANCELLED' ? 'closed' : o.status.toLowerCase();
export type Carrier = 'JNT' | 'SPX' | 'PICKUP';
/** Backend J&T quote (owner 29/11/2026); every field is null when it does not apply (not J&T, no weight). */
export interface JntQuote {
  actualFee: number | null;
  insuranceFee: number | null;
  jntTotal: number | null;
  /** J&T total minus what the customer pays; negative means the shop earns on shipping. */
  shopExtra: number | null;
  customerFeeSuggestion: number | null;
  codSuggestion: number | null;
  /** How much more the receiver pays the shipper than is still owed, when COD had to stop at 0. */
  codShortfall: number | null;
}
export interface JntQuoteQuery {
  weightGrams: number | null;
  /** null: the backend uses the policy suggestion. */
  shippingFee: number | null;
  provider: Carrier;
  mode: CustomerPaymentMode | null;
}
export const CARRIER_LABELS: Record<Carrier, string> = {
  JNT: 'J&T Express',
  SPX: 'Shopee Express',
  PICKUP: 'Khách tự lấy',
};
/** The order's carrier; older orders without one, or saved as "J&T", ship with J&T. */
export const carrierOf = (value: string | null | undefined): Carrier =>
  value === 'SPX' || value === 'PICKUP' ? value : 'JNT';
export const CHANNEL_LABELS = {
  TIKTOK: 'TikTok',
  THREADS: 'Threads',
  ZALO: 'Zalo',
  FACEBOOK: 'Facebook',
  INSTAGRAM: 'Instagram',
} as const;
export const WARNING_LABELS: Record<string, string> = {
  SOON: 'Sắp hết hạn',
  DUE: 'Đến hạn hôm nay',
  OVERDUE: 'Đã quá hạn',
};
export const defaultOrderFilter = (): OrderFilter => ({
  q: '',
  status: 'ALL',
  createdFrom: '',
  createdTo: '',
  completedFrom: '',
  completedTo: '',
  soldFrom: '',
  soldTo: '',
  keepWarning: 'ALL',
  lot: '',
  noLot: '',
  sort: '',
  page: 0,
  size: 20,
});

/** Query of the order Excel export: a sale-date range or all dates, optional customer, statuses to include. */
export type ExcelExportQuery = {
  from?: string;
  to?: string;
  all?: boolean;
  customerId?: string;
  statuses: Extract<OrderStatus, 'DRAFT' | 'KEEPING' | 'READY_TO_SHIP' | 'COMPLETED'>[];
};

/** One row-level problem in an imported file (same shape as the book import). */
export type ReconcileIssue = { sheet: string | null; row: number | null; column: string; code: string; message: string };
export type ReconcileDiff = {
  field: 'soldOn' | 'quantity' | 'unitPrice' | 'weight' | 'title' | 'lot' | 'category';
  before: string | null;
  after: string | null;
};
/** Values are those after the import; optional rows are added only when ticked. */
export type ReconcileChange = {
  kind: 'ADD' | 'UPDATE';
  row: number;
  itemId: number | null;
  sourceType: 'CATALOG' | 'MANUAL';
  bookCopyId: string | null;
  bookCode: string | null;
  title: string | null;
  lot: string | null;
  categoryCode: string | null;
  soldOn: string;
  weight: number | null;
  quantity: number;
  unitPrice: number;
  diffs: ReconcileDiff[];
  optional: boolean;
  warnings: string[];
};
/** A book on the web that the file does not have; removed only when ticked. */
export type ReconcileExtra = { itemId: number; bookCode: string | null; title: string; soldOn: string; quantity: number; unitPrice: number };
export type ReconcileOrderPlan = {
  orderId: number;
  orderCode: string;
  version: number;
  customerCode: string | null;
  customerName: string | null;
  customerChannel: string | null;
  status: OrderStatus;
  changes: ReconcileChange[];
  extras: ReconcileExtra[];
  unchanged: number;
  warnings: string[];
};
/** Check result of an order Excel file; issues are the rows left out, the others can still be imported. */
export type ReconcilePreview = {
  orders: ReconcileOrderPlan[];
  issues: ReconcileIssue[];
  totalIssues: number;
  /** Rows left out; one row may have several issues. */
  skippedRows: number;
  fingerprint: string;
};
export type ReconcileResult = {
  orders: number;
  added: number;
  updated: number;
  removed: number;
  links: { id: string; orderCode: string }[];
};
/** What the backend read on a transfer receipt; the amount is there only for READ. OFF: no key is set. */
export interface BillAmount {
  status: 'READ' | 'UNREADABLE' | 'LIMIT' | 'UNAVAILABLE' | 'OFF';
  amount?: number;
}
