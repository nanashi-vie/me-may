import { compressPhoto, withPhotoType } from '../../../../shared/compress-photo/compress-photo';
import { CoverThumb } from '../../../../shared/cover-thumb/cover-thumb';
import { Pagination } from '../../../../shared/pagination/pagination';
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DatePipe, KeyValuePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule, NgModel } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Subject, catchError, combineLatest, concatMap, map, of, switchMap, timer } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { CustomerApi } from '../../customers/customer-api';
import { CustomerForm } from '../../customers/customer-form/customer-form';
import { CustomerDetail, CustomerSummary } from '../../customers/customer-models';
import { VndInput } from '../../books/vnd-input';
import { OrderApi } from '../order-api';
import {
  DuplicateCustomerMatch,
  OrderAction,
  OrderDetail,
  OrderItem,
  OrderPayment,
  OrderSummary,
  PaymentWrite,
  Page,
  statusLabel,
  statusTone,
  CARRIER_LABELS,
  Carrier,
  carrierOf,
  JntQuote,
  ComboItemsWrite,
} from '../order-models';
import { ChannelChip } from '../channel-chip/channel-chip';
import { normalizePhone } from '../../customers/customer-validation';
import { OrderItemForm } from '../order-item-form/order-item-form';
import { grams, OrderShippingForm, ShippingDraft } from '../order-shipping-form/order-shipping-form';
import { integer, keepEnd, orderError, vnd } from '../order-values';
import { BillReading } from './bill-reading';
import {
  ACTION_LABELS,
  HeaderAction,
  billTab,
  currentShipment,
  dueAmount,
  hasSavedBill,
  keepDeposit,
  keepRestarts,
  shortBooks,
  liveHandover,
  menuActions,
  paymentBadge,
  primaryAction,
} from './order-detail-view';
import { OrderTimeline } from './order-timeline';
import { ActionMenu } from '../../../../shared/action-menu/action-menu';
import { matchesItem } from '../order-item-search';
import { orderIdOfCode, splitLines, splitNoteOrder } from '../order-split';
import { OrderSplitDialog, SplitDraft } from './order-split-dialog';
import { OrderCorrectionDialog } from './order-correction-dialog';
import { Confirm, discard } from '../../../../shared/confirm/confirm';
import { ConfirmQuestion } from '../../../../shared/confirm/confirm-dialog';
import {
  CorrectionRow,
  changeKeys,
  changesOf,
  correctionSummary,
  rowState,
  stageAdd,
  stageRemove,
  stageUpdate,
  startRows,
  undoRemove,
} from '../order-correction';
import { shopDay } from '../../../../shared/date-presets/date-presets';
import { FileUpload } from '../../../../shared/file-upload/file-upload';
import { Toast } from '../../../../shared/toast/toast';
type Tab = 'detail' | 'bill';
/** `total` is the old name of the bill tab, kept so saved links still open it. */
const tabOf = (q: string | null | undefined): Tab => (q === 'bill' || q === 'total' ? 'bill' : 'detail');
type Pending = {
  kind: 'command' | 'create' | 'update' | 'itemAdd' | 'comboAdd' | 'itemUpdate' | 'remove' | 'void' | 'payment' | 'correct' | 'split';
  action?: OrderAction;
  itemId?: string;
  orderId?: string;
  /** The open order the books of a split go to. */
  target?: SplitDraft['target'];
  body: any;
};
type Panel =
  | ''
  | 'remove'
  | 'keep'
  | 'extend-keep'
  | 'reopen'
  | 'cancel'
  | 'payment'
  | 'void'
  | 'ship'
  | 'return'
  | 'tracking'
  | 'edit';
@Component({
  selector: 'app-order-detail',
  imports: [CoverThumb,
    Pagination,
    NgTemplateOutlet,
    DatePipe,
    KeyValuePipe,
    FormsModule,
    RouterLink,
    VndInput,
    CustomerForm,
    OrderItemForm,
    OrderShippingForm,
    OrderTimeline,
    ActionMenu,
    OrderCorrectionDialog,
    OrderSplitDialog,
    FileUpload,
    ChannelChip,
  ],
  templateUrl: './order-detail.html',
  styleUrls: [
    '../orders.scss',
    '../order-picker.scss',
    './order-detail.scss',
    './order-delivery.scss',
    './order-payment.scss',
    './order-item-check.scss',
    './order-correction.scss',
    './order-item-tools.scss', './order-packing.scss'],
})
export class OrderDetailPage {
  private readonly api = inject(OrderApi);
  private readonly customers = inject(CustomerApi);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly itemForm = viewChild(OrderItemForm);
  readonly itemScroll = viewChild<ElementRef<HTMLElement>>('itemScroll');
  /** What is typed in the search box of the books card. */
  readonly itemQuery = signal('');
  /** Lines ticked to leave for a new order; a search or a reload keeps them. */
  readonly selected = signal<ReadonlySet<string>>(new Set());
  readonly splitting = signal(false);
  readonly splitDone = signal<{ books: number; id: string; orderCode: string; moved: boolean } | null>(null);
  /** Line just added or edited: scrolled into view and lit for a moment. */
  readonly flashed = signal<string | null>(null);
  /** Set when an item is saved: the edited line, or the lines that existed before an add. */
  private flashFor: { id: string } | { before: Set<string> } | null = null;
  private flashTimer?: ReturnType<typeof setTimeout>;
  readonly shippingForm = viewChild(OrderShippingForm);
  readonly customerForm = viewChild(CustomerForm);
  readonly owner = computed(() => this.auth.user()?.role === 'OWNER');
  readonly order = signal<OrderDetail | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string[]>>({});
  readonly duplicatePhoneWarning = signal<DuplicateCustomerMatch[]>([]);
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  readonly pending = signal<Pending | null>(null);
  readonly paymentConflict = signal(false);
  /** The receipt stays outside `pending` (which is JSON-cloned) so a retry resends the same file. */
  readonly paymentProof = signal<File | null>(null);
  readonly proofFileName = computed(() => this.paymentProof()?.name ?? '');
  readonly proofPreview = signal('');
  readonly proofError = signal('');
  private proofTurn = 0;
  private readonly amountField = viewChild<NgModel>('amountField');
  readonly bill = new BillReading((proof) => this.api.readBillAmount(proof), {
    blank: () => this.payment.amount === null && !this.amountField()?.hasError('vnd'),
    get: () => this.payment.amount,
    set: (amount) => (this.payment.amount = amount),
  });
  readonly viewing = signal<OrderPayment | null>(null);
  readonly checkingBooks = signal(false);
  /** Ticks clicked since this order was loaded; they win over what it says. */
  private readonly ticks = signal<Record<string, boolean>>({});
  /** One request at a time, so quick clicks on a row reach the server in order. */
  private readonly tickQueue = new Subject<{ orderId: string; itemId: string; version: number; checked: boolean }>();
  private unsavedTicks = 0;
  private checkedOrderId: string | null = null;
  readonly checkable = computed(() => {
    const d = this.order();
    return !!d && d.items.length > 0 && ['DRAFT', 'KEEPING', 'READY_TO_SHIP'].includes(d.status);
  });
  readonly checkedItemCount = computed(
    () => this.order()?.items.filter((i) => this.isItemChecked(i)).length ?? 0,
  );
  readonly uncheckedItemCount = computed(() =>
    this.checkable() ? this.order()!.items.length - this.checkedItemCount() : 0,
  );
  readonly allItemsChecked = computed(() => this.checkable() && this.uncheckedItemCount() === 0);
  readonly panel = signal<Panel>('');
  readonly money = vnd;
  readonly keepDeposit = keepDeposit;
  readonly keepRestarts = keepRestarts;
  readonly shortBooks = shortBooks;
  readonly statusLabel = statusLabel;
  readonly orderIdOfCode = orderIdOfCode;
  readonly splitNoteOrder = splitNoteOrder;
  readonly keepEnd = keepEnd;
  readonly backQuery = { ...this.route.snapshot.queryParams };
  readonly tab = signal<Tab>(tabOf(this.backQuery['tab']));
  selectTab(tab: Tab) {
    this.tab.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'bill' ? 'bill' : null },
      queryParamsHandling: 'merge',
    });
  }
  tabKey(event: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const bill = event.key === 'End' || (event.key !== 'Home' && this.tab() === 'detail');
    this.selectTab(bill ? 'bill' : 'detail');
    document.getElementById(bill ? 'order-bill-tab' : 'order-detail-tab')?.focus();
  }
  readonly statusTone = statusTone;
  readonly carrierLabels = CARRIER_LABELS;
  readonly carriers = Object.entries(CARRIER_LABELS) as [Carrier, string][];
  readonly carrierOf = carrierOf;
  /** Carrier chosen in the handover form; J&T and Shopee Express swap there, pickup only on the bill. */
  shipCarrier: Carrier = 'JNT';
  /** The header button names what actually happens to the parcel. */
  /** J&T public lookup with the code and the recipient's last 4 phone digits J&T asks for (owner 15/12/2026); never the full phone. */
  trackingUrl(d: { shippingProvider?: string | null; trackingCode: string | null; recipientPhone: string | null }) {
    if (!d.trackingCode || carrierOf(d.shippingProvider) !== 'JNT') return null;
    const phone = this.shipment()?.shippingSnapshot.recipientPhone ?? d.recipientPhone;
    const last4 = /\d{4}$/.exec((phone ?? '').replace(/\D/g, ''))?.[0];
    return (
      'https://jtexpress.vn/vi/tracking?type=track&billcode=' +
      encodeURIComponent(d.trackingCode) +
      (last4 ? '&cellphone=' + last4 : '')
    );
  }
  /** J&T's shop portal takes no code in its URL: copy the code, then open its order list to paste it there. */
  async openJnt(code: string) {
    let copied = true;
    try {
      // Copy before opening: the browser refuses the clipboard once this tab loses focus.
      await globalThis.navigator.clipboard.writeText(code);
    } catch {
      copied = false;
    }
    const tab = window.open('https://khachhang.jtexpress.vn/orderTable', '_blank');
    if (tab) tab.opener = null;
    this.toast.show(
      (copied ? `Đã chép mã ${code}.` : `Chưa chép được mã ${code}, hãy chép tay.`) +
        (tab ? '' : ' Trình duyệt đã chặn tab J&T, hãy cho phép mở cửa sổ mới.'),
    );
  }
  actionLabel(a: keyof typeof ACTION_LABELS, d: { shippingProvider?: string | null }) {
    return a === 'ship' && carrierOf(d.shippingProvider) === 'PICKUP' ? 'Khách đã lấy hàng' : this.actionLabels[a];
  }
  readonly actionLabels = ACTION_LABELS;
  readonly shipment = computed(() => {
    const d = this.order();
    return d ? currentShipment(d) : null;
  });
  readonly billed = computed(() => !!this.shipment());
  /** Backend J&T quote for a bill saved on a draft or keep (no shipment snapshot yet). */
  private readonly draftQuote = signal<JntQuote | null>(null);
  /**
   * J&T fees for the delivery card (owner 29/11/2026): the shipment snapshot once packed,
   * a backend quote for a saved draft bill; null for other carriers and bills saved earlier.
   */
  readonly jntFees = computed(() => {
    const d = this.order();
    if (!d || carrierOf(this.shipment()?.shippingSnapshot.shippingProvider ?? d.shippingProvider) !== 'JNT') return null;
    const snap = this.shipment()?.shippingSnapshot;
    if (snap) {
      if (snap.jntTotalFee == null) return null;
      return {
        actualFee: snap.jntActualFee ?? null,
        insuranceFee: snap.jntInsuranceFee ?? null,
        jntTotal: snap.jntTotalFee,
        customerFee: snap.shippingFee,
        shopExtra: snap.jntTotalFee - snap.shippingFee,
        declaredValue: snap.declaredValue,
      };
    }
    const q = this.draftQuote();
    if (!this.billDraftSaved() || !q || q.jntTotal === null) return null;
    return {
      actualFee: q.actualFee,
      insuranceFee: q.insuranceFee,
      jntTotal: q.jntTotal,
      customerFee: d.shippingFee,
      shopExtra: d.shippingFee === null ? null : q.shopExtra,
      declaredValue: d.totals.goodsTotal,
    };
  });
  /** Name, phone and address as the delivery card shows them, on one line to paste elsewhere. */
  readonly recipientText = computed(() => {
    const d = this.order(),
      sent = this.shipment()?.shippingSnapshot;
    const from = sent ?? (this.billDraftSaved() ? d : null);
    if (!d || !from) return '';
    const address = !sent && carrierOf(d.shippingProvider) === 'PICKUP' ? '' : from.shippingAddress;
    return [from.recipientName, from.recipientPhone, address]
      .flatMap((value) => (value ?? '').split('\n'))
      .map((line) => line.trim().replace(/[\s,]+$/, ''))
      .filter(Boolean)
      .join(', ');
  });
  /** Numbers go in plain, without thousands dots, to paste into the J&T form. */
  async copy(value: string | number | null | undefined, label: string) {
    if (value == null) return;
    try {
      await globalThis.navigator.clipboard.writeText(String(value));
      this.toast.show(`Đã sao chép ${label}.`);
    } catch {
      this.toast.error(`Chưa sao chép được ${label}, hãy chép tay.`);
    }
  }
  readonly billDraftSaved = computed(() => {
    const d = this.order();
    return !!d && !this.shipment() && hasSavedBill(d);
  });
  readonly priced = computed(() => {
    const d = this.order();
    return !!d && (this.billed() || d.shippingFee !== null);
  });
  /** A saved bill was dropped by reopening; the order needs a new one. */
  readonly needsNewBill = computed(() => {
    const d = this.order();
    return !!d && d.status !== 'CANCELLED' && !this.shipment() && d.shipments.some((s) => s.state === 'ABORTED');
  });
  readonly due = computed(() => {
    const d = this.order();
    return d ? dueAmount(d) : 0;
  });
  readonly paymentBadge = computed(() => {
    const d = this.order();
    return d ? paymentBadge(d) : null;
  });
  readonly primary = computed(() => {
    const d = this.order();
    return d ? primaryAction(d) : null;
  });
  /** Extending is offered only while a later end date is still possible. */
  readonly menu = computed(() => {
    const d = this.order();
    if (!d) return [];
    return menuActions(d)
      .filter((a) => a !== 'extend-keep' || this.minKeepDate() <= this.maxKeepDate())
      .map((key) => ({ key, label: ACTION_LABELS[key], danger: key === 'cancel' }));
  });
  readonly grams = grams;
  /** The bill waiting for a yes before the order is packed. */
  readonly packing = signal<ShippingDraft | null>(null);
  /** The one way to packing, from either tab: what the bill form holds now, saved or not. */
  startPacking() {
    const form = this.shippingForm();
    if (!form || this.busy() || this.pending()) return;
    form.whenQuoted(() => {
      if (!this.editable() || this.busy() || this.pending()) return;
      if (form.conflict() || !form.valid()) {
        this.selectTab('bill');
        form.showGaps();
        return;
      }
      this.packing.set({ ...form.model });
      setTimeout(() => document.querySelector<HTMLDialogElement>('#pack-dialog')?.showModal?.(), 0);
    });
  }
  confirmPacking() {
    this.packing.set(null);
    this.shippingForm()?.submit();
  }
  readonly billState = computed(() => {
    const d = this.order();
    return d ? billTab(d) : 'empty';
  });
  readonly allNotes = signal(false);
  /** Newest first; five unless the owner asks for all. */
  readonly shownNotes = computed(() => {
    const notes = [...(this.order()?.notes ?? [])].reverse();
    return this.allNotes() ? notes : notes.slice(0, 5);
  });
  /** What the bill form holds now, for the bill beside it. */
  /** Set after a saved command: the next order replaces whatever the bill form holds. */
  private reloadBill = true;
  /** Header actions reload the bill form afterwards, so unsaved bill edits are confirmed first. */
  async runHeaderAction(action: HeaderAction) {
    if (action === 'correct') {
      this.startCorrection();
      return;
    }
    if (
      this.shippingForm()?.dirty() &&
      !(await this.confirm.ask(discard('Bill có thay đổi chưa lưu. Tiếp tục sẽ bỏ các thay đổi này.')))
    ) {
      this.selectTab('bill');
      return;
    }
    this.openPanel(action);
  }
  /** First handover ends the keep; later resends do not change it. */
  readonly keepHandedOver = computed(() => {
    const d = this.order();
    if (!d?.keepStartedAt || !d.keepUntil || d.status !== 'COMPLETED') return null;
    return d.shipments.find(liveHandover)?.handedOverAt ?? null;
  });
  readonly keepError = signal('');
  readonly selectedCustomer = signal<CustomerSummary | null>(null);
  readonly customerPage = signal<Page<CustomerSummary> | null>(null);
  readonly existingKeeps = signal<Page<OrderSummary> | null>(null);
  readonly customerError = signal('');
  readonly customerLoading = signal(false);
  private readonly customerQueries = new Subject<{ q: string; page: number }>();
  private selectionGeneration = 0;
  private readGeneration = 0;
  private pageGeneration = 0;
  customerQ = '';
  customerPageNumber = 0;
  newId = true;
  actionReason = '';
  actionTarget: OrderItem | OrderPayment | null = null;
  keepUntilDate = '';
  allowInsufficientDeposit = false;
  trackingCode = '';
  actualConfirmed = false;
  payment = {
    transactionType: 'DEPOSIT' as PaymentWrite['transactionType'],
    amount: null as number | null,
    note: '',
    /** A transfer confirmed without its receipt image; the note must say why. */
    noProof: false,
  };
  returns: {
    itemId: string;
    title: string;
    manual: boolean;
    max: number;
    quantityReceived: number;
    quantityRestocked: number;
    reason: string;
  }[] = [];
  edit = {
    requiredDepositVnd: 100000,
    recipientName: '',
    recipientPhone: '',
    shippingAddress: '',
    shippingFee: null as number | null,
    syncCustomerProfile: false,
  };
  editAutoFillHint(): string {
    const d = this.order(),
      p = d?.customerProfile;
    if (!d || !p || (this.selectedCustomer() && this.selectedCustomer()!.id !== d.customerId)) return '';
    const pickup = carrierOf(d.shippingProvider) === 'PICKUP';
    const fillPhone = !(p.phone?.trim()) && !!this.edit.recipientPhone.trim();
    const fillAddr = !pickup && !(p.defaultAddress?.trim()) && !!this.edit.shippingAddress.trim();
    if (fillPhone && fillAddr) return 'SĐT và địa chỉ sẽ tự lưu vào hồ sơ khách hàng.';
    if (fillPhone) return 'SĐT sẽ tự lưu vào hồ sơ khách hàng.';
    if (fillAddr) return 'Địa chỉ sẽ tự lưu vào hồ sơ khách hàng.';
    return '';
  }
  editProfileDiffers(): boolean {
    const d = this.order(),
      p = d?.customerProfile;
    if (!d || !p || (this.selectedCustomer() && this.selectedCustomer()!.id !== d.customerId)) return false;
    const pickup = carrierOf(d.shippingProvider) === 'PICKUP';
    const name = this.edit.recipientName.trim();
    const phone = normalizePhone(this.edit.recipientPhone);
    const addr = this.edit.shippingAddress.trim();
    const nameDiff = !!name && name !== p.fullName.trim();
    const phoneDiff = !!(p.phone?.trim()) && !!phone && phone !== p.phone.trim();
    const addrDiff = !pickup && !!(p.defaultAddress?.trim()) && !!addr && addr !== p.defaultAddress.trim();
    return nameDiff || phoneDiff || addrDiff;
  }
  constructor() {
    delete this.backQuery['tab'];
    this.route.queryParamMap
      ?.pipe(takeUntilDestroyed(this.destroy))
      .subscribe((q) => this.tab.set(tabOf(q.get('tab'))));
    this.tickQueue
      .pipe(
        concatMap((t) =>
          this.api.checkItem(t.orderId, t.itemId, t.version, t.checked).pipe(
            map(() => true),
            catchError(() => of(false)),
            map((saved) => ({ ...t, saved })),
          ),
        ),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe(({ orderId, itemId, checked, saved }) => {
        this.unsavedTicks--;
        if (this.order()?.id !== orderId) return;
        if (saved) {
          // The order may have been reloaded from before this tick was saved.
          this.ticks.update((all) => (itemId in all ? all : { ...all, [itemId]: checked }));
          if (!this.unsavedTicks && this.allItemsChecked()) {
            const lines = this.order()!.items.length;
            this.toast.show(`Đã đối chiếu đủ ${lines}/${lines} dòng sách.`);
          }
          return;
        }
        this.ticks.update(({ [itemId]: _, ...rest }) => rest);
        this.toast.error('Chưa lưu được đối chiếu. Đơn đã được tải lại, kiểm tra rồi dò lại dòng đó.');
        this.refresh();
      });
    // Each new order reaches the bill form: saved values when nothing is typed or after a
    // save, otherwise a rebase that keeps the typing and asks to recheck COD and weight.
    effect(() => {
      const d = this.order();
      untracked(() => {
        this.ticks.set({});
        if (this.checkedOrderId !== (d?.id ?? null) || !this.checkable()) this.checkingBooks.set(false);
        this.checkedOrderId = d?.id ?? null;
      });
    });
    effect(() => {
      const ids = this.selectable() ? new Set(this.order()!.items.map((i) => i.id)) : new Set<string>();
      untracked(() => this.selected.update((all) => new Set([...all].filter((id) => ids.has(id)))));
    });
    effect(() => {
      const d = this.order(),
        form = this.shippingForm();
      if (!d || !form) return;
      untracked(() => {
        if (this.reloadBill || !form.dirty()) form.load(d);
        else form.rebase(d);
        this.reloadBill = false;
      });
    });
    effect(() => {
      const d = this.order();
      if (!d || !this.flashFor) return;
      const target = this.flashFor;
      const id =
        'id' in target ? target.id : d.items.find((i) => !target.before.has(i.id))?.id;
      const item = d.items.find((i) => i.id === id);
      if (!item) return;
      this.flashFor = null;
      untracked(() => {
        this.showLine(item);
        this.flash(item.id);
      });
    });
    // A closed payment form sends no receipt and takes no number any more.
    effect(() => {
      if (this.panel() !== 'payment') untracked(() => void this.chooseProof(null));
    });
    this.destroy.onDestroy(() => {
      void this.chooseProof(null);
      clearTimeout(this.flashTimer);
    });
    toObservable(this.order)
      .pipe(
        switchMap((d) => {
          this.draftQuote.set(null);
          if (!d || !hasSavedBill(d) || currentShipment(d) || carrierOf(d.shippingProvider) !== 'JNT' || !d.parcelWeightGrams)
            return of(null);
          return this.api
            .shippingQuote(d.id, {
              weightGrams: d.parcelWeightGrams,
              shippingFee: d.shippingFee,
              provider: 'JNT',
              mode: d.customerPaymentMode ?? null,
            })
            .pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((q) => this.draftQuote.set(q));
    combineLatest([this.route.paramMap, toObservable(this.auth.epoch)])
      .pipe(
        switchMap(([params]) => {
          this.clear();
          const id = params.get('id');
          this.newId = !id;
          if (!this.owner()) return of(null);
          if (!id) {
            this.searchCustomers();
            const customerId = this.backQuery['customerId'];
            if (customerId) {
              const epoch = this.auth.epoch();
              this.customers
                .detail(customerId)
                .pipe(takeUntilDestroyed(this.destroy))
                .subscribe({
                  next: (c) => {
                    if (epoch === this.auth.epoch()) this.customerSaved(c, false);
                  },
                  error: () => {
                    if (epoch === this.auth.epoch())
                      this.customerError.set(
                        'Chưa tải được khách được chọn. Tìm và chọn lại khách.',
                      );
                  },
                });
            }
            return of(null);
          }
          this.loading.set(true);
          return this.api.detail(id).pipe(
            catchError((e) => {
              this.error.set(
                e.status === 404 ? 'Không tìm thấy đơn hàng.' : 'Chưa tải được chi tiết đơn.',
              );
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((d) => {
        this.order.set(d);
        this.loading.set(false);
      });
    combineLatest([this.customerQueries, toObservable(this.auth.epoch)])
      .pipe(
        switchMap(([f]) =>
          timer(300).pipe(
            switchMap(() =>
              this.owner()
                ? this.customers.list({ q: f.q, status: 'ACTIVE', page: f.page, size: 20 })
                : of(null),
            ),
            catchError(() => {
              this.customerError.set('Chưa tải được khách hàng. Thử lại tìm kiếm.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((p) => {
        this.customerPage.set(p);
        this.customerLoading.set(false);
      });
  }
  /** The order that gets the money back when the transfer being voided is undone; null for other payments. */
  voidReturnsTo(): string | null {
    const t = this.actionTarget;
    if (!t || !('transactionType' in t) || !t.transferOrderCode) return null;
    return t.transactionType === 'TRANSFER_OUT' ? (this.order()?.orderCode ?? null) : t.transferOrderCode;
  }
  targetTitle() {
    const t = this.actionTarget;
    return t && 'titleSnapshot' in t ? t.titleSnapshot : '';
  }
  private clear() {
    this.readGeneration++;
    this.pageGeneration++;
    this.lockForms(false);
    this.itemForm()?.refreshing.set(false);
    this.shippingForm()?.refreshing.set(false);
    this.selectionGeneration++;
    this.order.set(null);
    this.pending.set(null);
    this.panel.set('');
    this.selectedCustomer.set(null);
    this.customerPage.set(null);
    this.existingKeeps.set(null);
    this.busy.set(false);
    this.error.set('');
    this.fieldErrors.set({});
    this.duplicatePhoneWarning.set([]);
    this.itemForm()?.close();
    this.allNotes.set(false);
    this.itemQuery.set('');
    this.packing.set(null);
    this.selected.set(new Set());
    this.splitting.set(false);
    this.splitDone.set(null);
    this.correctionRows.set(null);
    this.reviewing.set(false);
    this.reloadBill = true;
  }
  searchCustomers(page = 0) {
    this.customerPageNumber = page;
    this.customerError.set('');
    this.customerLoading.set(true);
    this.customerQueries.next({ q: this.customerQ.trim(), page });
  }
  customerSaved(c: CustomerSummary, focus = true) {
    if (c.status !== 'ACTIVE') {
      this.customerError.set('Chỉ chọn khách đang hoạt động.');
      return;
    }
    this.selectedCustomer.set(c);
    this.existingKeeps.set(null);
    this.keepError.set('');
    if (this.customerPage()) this.customerError.set('');
    if (focus) this.focusAfterRender('.picked-customer button');
    const generation = ++this.selectionGeneration,
      epoch = this.auth.epoch();
    this.api
      .list({
        q: '',
        status: 'KEEPING',
        keepWarning: 'ALL',
        createdFrom: '',
        createdTo: '',
        completedFrom: '',
        completedTo: '',
        soldFrom: '',
        soldTo: '',
        page: 0,
        size: 20,
        customerId: c.id,
      })
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (p) => {
          if (generation === this.selectionGeneration && epoch === this.auth.epoch())
            this.existingKeeps.set(p);
        },
        error: () => {
          if (generation === this.selectionGeneration && epoch === this.auth.epoch())
            this.keepError.set('Chưa kiểm tra được đơn đang keep của khách.');
        },
      });
  }
  changeCustomer() {
    this.unselectCustomer();
    this.focusAfterRender('.customer-search');
  }
  keepCustomer() {
    this.resetCustomerPicker();
    this.focusAfterRender('.customer-search');
  }
  private resetCustomerPicker() {
    this.unselectCustomer();
    this.customerQ = '';
    this.customerPageNumber = 0;
    this.customerPage.set(null);
    this.customerError.set('');
  }
  private unselectCustomer() {
    this.selectionGeneration++;
    this.selectedCustomer.set(null);
    this.existingKeeps.set(null);
    this.keepError.set('');
  }
  private focusAfterRender(selector: string) {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
  async create() {
    const c = this.selectedCustomer();
    if (!c || !this.existingKeeps()) return;
    if (
      this.existingKeeps()!.totalElements > 0 &&
      !(await this.confirm.ask({ title: 'Vẫn tạo đơn mới riêng?', text: 'Khách đang có đơn keep.', yes: 'Tạo đơn mới' }))
    )
      return;
    if (this.selectedCustomer() !== c) return;
    this.sendNew({
      kind: 'create',
      body: {
        customerId: c.id,
        requestId: crypto.randomUUID(),
      },
    });
  }
  refresh() {
    const d = this.order();
    if (!d || this.busy() || this.pending()) return;
    const epoch = this.auth.epoch(),
      generation = ++this.readGeneration;
    this.loading.set(true);
    this.itemForm()?.refreshing.set(true);
    this.shippingForm()?.refreshing.set(true);
    this.api
      .detail(d.id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (v) => {
          if (
            epoch === this.auth.epoch() &&
            generation === this.readGeneration &&
            this.order()?.id === d.id
          ) {
            if (v.id === d.id && v.version >= this.order()!.version) {
              this.order.set(v);
              this.paymentConflict.set(false);
              if (this.itemForm()?.visible()) this.itemForm()?.rebase(v);
              this.error.set('');
              // Saved elsewhere meanwhile: staged lines were cut from the old order, so they would undo that save.
              if (this.correctionRows() && v.version !== d.version) {
                this.correctionRows.set(startRows(v));
                this.reviewing.set(false);
                this.error.set('Đơn vừa được sửa ở nơi khác. Các thay đổi chưa lưu đã bỏ; sửa lại trên số mới.');
              }
            }
            this.itemForm()?.refreshing.set(false);
            this.shippingForm()?.refreshing.set(false);
            this.loading.set(false);
          }
        },
        error: () => {
          if (
            epoch === this.auth.epoch() &&
            generation === this.readGeneration &&
            this.order()?.id === d.id
          ) {
            this.itemForm()?.refreshing.set(false);
            this.shippingForm()?.refreshing.set(false);
            this.loading.set(false);
            // The saved values never arrived; what is typed from now on must not be replaced.
            this.reloadBill = false;
            this.error.set('Chưa tải được bản mới của đơn. Các trường đang nhập được giữ lại.');
          }
        },
      });
  }
  mutate(action: OrderAction, body: object) {
    const d = this.order();
    if (!d) return;
    this.sendNew({
      kind: 'command',
      action,
      orderId: d.id,
      body: { ...body, version: d.version, requestId: crypto.randomUUID() },
    });
  }
  private sendNew(p: Pending) {
    if (!this.owner() || this.busy() || this.pending() || this.loading()) return;
    this.pending.set(JSON.parse(JSON.stringify(p)));
    this.retry();
  }
  retry() {
    const p = this.pending();
    if (!p || this.busy() || !this.owner()) return;
    const epoch = this.auth.epoch(),
      pageGeneration = this.pageGeneration;
    this.busy.set(true);
    this.error.set('');
    this.fieldErrors.set({});
    this.duplicatePhoneWarning.set([]);
    this.lockForms(true);
    this.itemForm()?.fieldErrors.set({});
    const id = p.orderId ?? '';
    const request =
      p.kind === 'create'
        ? this.api.create(p.body)
        : p.kind === 'update'
          ? this.api.update(id, p.body)
          : p.kind === 'itemAdd'
            ? this.api.addItem(id, p.body)
            : p.kind === 'comboAdd'
              ? this.api.addCombo(id, p.body)
              : p.kind === 'itemUpdate'
              ? this.api.updateItem(id, p.itemId!, p.body)
              : p.kind === 'remove'
                ? this.api.removeItem(id, p.itemId!, p.body)
                : p.kind === 'void'
                  ? this.api.voidPayment(id, p.itemId!, p.body)
                  : p.kind === 'correct'
                    ? this.api.correct(id, p.body)
                    : p.kind === 'split'
                    ? this.api.split(id, p.body)
                    : p.kind === 'payment'
                    ? this.api.recordPayment(id, p.body, this.payment.noProof ? null : this.paymentProof())
                    : this.api.command(id, p.action!, p.body);
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (r) => {
        if (epoch !== this.auth.epoch() || pageGeneration !== this.pageGeneration) return;
        this.pending.set(null);
        this.busy.set(false);
        this.lockForms(false);
        this.panel.set('');
        this.selectedCustomer.set(null);
        this.itemForm()?.done(null, r.createdBook);
        if (p.kind === 'payment') this.chooseProof(null);
        if (p.kind === 'correct') {
          this.correctionRows.set(null);
          this.reviewing.set(false);
        }
        if (p.kind === 'command' || p.kind === 'update') this.reloadBill = true;
        this.duplicatePhoneWarning.set(r.duplicatePhoneMatches ?? []);
        const taker = p.kind === 'split' && (p.target ?? r.createdOrder);
        if (taker) {
          this.splitting.set(false);
          this.selected.set(new Set());
          this.splitDone.set({ id: taker.id, orderCode: taker.orderCode, moved: !!p.target, books: p.body.items.reduce((n: number, i: { quantity: number }) => n + i.quantity, 0) });
          this.focusAfterRender('.split-done a');
        } else
          this.toast.show('Đã lưu thao tác.' + (r.createdBook ? ` Đã lưu ${r.createdBook.bookCode} (Chưa xuất bản).` : ''));
        if (p.kind === 'create') {
          this.selectedCustomer.set(null);
          void this.router.navigate(['/admin/orders', r.id]);
          return;
        }
        this.refresh();
      },
      error: (e) => {
        if (epoch !== this.auth.epoch() || pageGeneration !== this.pageGeneration) return;
        this.busy.set(false);
        const unknown = e.status === 0 || e.status >= 500;
        if (!unknown) {
          this.pending.set(null);
          this.lockForms(false);
        }
        this.error.set(orderError(e));
        this.fieldErrors.set(e.error?.fieldErrors ?? {});
        if (e.error?.error === 'transfer_locked' && e.error.fieldErrors?.transfer) {
          this.error.set(e.error.fieldErrors.transfer.join(' '));
          this.fieldErrors.set({});
        }
        if (e.error?.matches) this.itemForm()?.setMatches(e.error.matches);
        // The form reads the stock again, so both refusals read as "the stock just changed".
        const stockMoved = p.kind === 'itemAdd' && ['stock_changed', 'stock_conflict'].includes(e.error?.error);
        if (stockMoved) this.itemForm()?.stockChanged();
        const conflict = e.status === 409 && e.error?.error === 'version_conflict';
        if (p.kind === 'correct' && conflict)
          this.error.set('Đơn vừa được sửa ở nơi khác. Tải lại dữ liệu sẽ bỏ các thay đổi chưa lưu.');
        if (p.kind === 'split' && conflict)
          this.error.set('Đơn vừa được sửa ở nơi khác. Đóng hộp này để tải bản mới rồi chọn lại.');
        this.paymentConflict.set(p.kind === 'payment' && conflict);
        this.itemForm()?.conflict.set(conflict);
        this.shippingForm()?.conflict.set(conflict);
        if (p.kind === 'comboAdd') {
          this.itemForm()?.fieldErrors.set(e.error?.fieldErrors ?? {});
          // The combo picked is gone or different now: it has to be picked again, nothing else is lost.
          if (['combo_changed', 'combo_retired'].includes(e.error?.error)) this.itemForm()?.comboRefused();
          // Stock moved meanwhile: the books show their stock again, so the same request is not sent twice.
          if (['stock_changed', 'stock_conflict'].includes(e.error?.error)) this.itemForm()?.comboStockChanged();
        }
        this.itemForm()?.error.set(orderError(stockMoved ? { ...e, error: { ...e.error, error: 'stock_changed' } } : e));
        // Merged or renamed on another page meanwhile: what was typed stays, the list is read again.
        const lotGone = e.error?.fieldErrors?.lotLabel?.[0];
        if (lotGone && this.itemForm()?.visible()) {
          this.itemForm()!.error.set(lotGone);
          this.itemForm()!.reloadLots();
        }
        const bookRefused = e.error?.fieldErrors?.saveToCatalogue?.[0];
        if (bookRefused && this.itemForm()?.visible()) {
          this.itemForm()!.error.set(bookRefused);
          this.itemForm()!.retryMatch();
        }
        this.shippingForm()?.error.set(orderError(e));
        // The bill form shows what went wrong and holds the retry.
        if (p.kind === 'command' && p.action === 'finalize') this.selectTab('bill');
      },
    });
  }
  private lockForms(value: boolean) {
    this.itemForm()?.locked.set(value);
    this.shippingForm()?.locked.set(value);
  }
  itemSaved(body: Omit<import('../order-models').ItemWrite, 'version' | 'requestId'>) {
    const d = this.order();
    if (!d) return;
    const rows = this.correctionRows();
    if (rows) {
      this.stageLine(rows, body);
      return;
    }
    const item = this.itemForm()?.item;
    this.flashFor = item ? { id: item.id } : { before: new Set(d.items.map((i) => i.id)) };
    this.sendNew({
      kind: item ? 'itemUpdate' : 'itemAdd',
      orderId: d.id,
      itemId: item?.id,
      body: { ...body, version: d.version, requestId: crypto.randomUUID() },
    });
  }
  /** A whole combo becomes one line per book; the request is kept as it is, so a retry sends the same one. */
  comboSaved(body: ComboItemsWrite) {
    const d = this.order();
    if (!d) return;
    this.flashFor = { before: new Set(d.items.map((i) => i.id)) };
    this.sendNew({
      kind: 'comboAdd',
      orderId: d.id,
      body: { ...body, version: d.version, requestId: crypto.randomUUID() },
    });
  }
  /** A line just saved is never hidden by the search. */
  private showLine(item: OrderItem) {
    if (!matchesItem(item, this.itemQuery())) this.itemQuery.set('');
  }
  private flash(id: string) {
    this.flashed.set(id);
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => this.flashed.set(null), 1200);
    // After render: bring the row into the card's own scroll area only.
    setTimeout(() => {
      const box = this.itemScroll()?.nativeElement;
      const row = box?.querySelector<HTMLElement>(`tr[data-item="${id}"]`);
      if (!box || !row) return;
      const head = box.querySelector('thead')?.getBoundingClientRect().height ?? 0;
      const view = box.getBoundingClientRect(),
        r = row.getBoundingClientRect();
      if (r.top < view.top + head || r.bottom > view.bottom)
        box.scrollTop += r.top - view.top - head - (view.height - head - r.height) / 2;
    });
  }
  billSaved(body: ShippingDraft) {
    this.mutate('bill', body);
  }
  shippingSaved(body: ShippingDraft) {
    this.mutate(this.shippingForm()?.mode ?? 'finalize', body);
  }
  remove(item: OrderItem) {
    this.openPanel('remove');
    this.actionTarget = item;
  }
  voidPayment(payment: OrderPayment) {
    this.openPanel('void');
    this.actionTarget = payment;
  }
  openPanel(panel: Panel) {
    if (this.pending() || this.busy()) return;
    this.actionReason = '';
    this.actionTarget = null;
    this.actualConfirmed = false;
    this.allowInsufficientDeposit = false;
    this.trackingCode = this.order()?.trackingCode ?? '';
    this.shipCarrier = carrierOf(this.order()?.shippingProvider);
    this.paymentConflict.set(false);
    this.resetCustomerPicker();
    this.panel.set(panel);
    const d = this.order();
    if (d) {
      this.edit = {
        requiredDepositVnd: d.requiredDepositVnd,
        recipientName: d.recipientName ?? '',
        recipientPhone: d.recipientPhone ?? '',
        shippingAddress: d.shippingAddress ?? '',
        shippingFee: d.shippingFee,
        syncCustomerProfile: false,
      };
      this.returns = d.items.map((i) => ({
        itemId: i.id,
        title: i.titleSnapshot,
        manual: i.sourceType === 'MANUAL',
        max: i.quantity,
        quantityReceived: 0,
        quantityRestocked: 0,
        reason: '',
      }));
    }
    setTimeout(() => {
      if (this.panel() === 'payment')
        document.querySelector<HTMLDialogElement>('#payment-dialog')?.showModal?.();
      // The payment popup starts with a checkbox; the amount is what gets typed first.
      const field =
        document.querySelector<HTMLElement>('.inline-form [name="amount"]') ??
        document.querySelector<HTMLElement>('.inline-form input, .inline-form textarea, .inline-form select');
      field?.focus();
    }, 0);
  }
  openPayment(type: PaymentWrite['transactionType']) {
    if (this.pending() || this.busy()) return;
    this.openPanel('payment');
    this.payment = { transactionType: type, amount: null, note: '', noProof: false };
    this.chooseProof(null);
  }
  @HostListener('window:paste', ['$event'])
  pasteProof(event: ClipboardEvent) {
    if (this.panel() !== 'payment' || this.payment.noProof || this.busy() || this.pending()) return;
    const data = event.clipboardData;
    if (!data) return;
    let image: File | null = null;
    for (const item of Array.from(data.items ?? [])) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        image = item.getAsFile();
        if (image) break;
      }
    }
    if (!image) {
      image = Array.from(data.files ?? []).find((f) => f.type.startsWith('image/')) ?? null;
    }
    if (!image) return;
    event.preventDefault();
    const file = image.name
      ? image
      : new File([image], image.type === 'image/jpeg' ? 'anh-bill.jpg' : 'anh-bill.png', {
          type: image.type,
        });
    this.chooseProof(file);
  }
  /** The photo is made lighter first; a newer choice or a cancel drops the answer still on its way. */
  async chooseProof(file: File | null) {
    const turn = ++this.proofTurn;
    this.bill.reset();
    if (this.proofPreview()) URL.revokeObjectURL?.(this.proofPreview());
    this.proofPreview.set('');
    this.paymentProof.set(null);
    this.proofError.set('');
    if (!file) return;
    if (!file.type) {
      file = await withPhotoType(file);
      if (turn !== this.proofTurn) return;
    }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      this.proofError.set('Chỉ nhận ảnh JPG hoặc PNG.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.proofError.set('Ảnh tối đa 10 MB.');
      return;
    }
    if (!this.payment.noProof) this.bill.wait();
    const proof = await compressPhoto(file);
    if (turn !== this.proofTurn) return;
    this.proofError.set('');
    this.paymentProof.set(proof);
    this.proofPreview.set(URL.createObjectURL?.(proof) ?? '');
    if (!this.payment.noProof) this.bill.start(proof);
  }
  /** The amount waits for the receipt and for its reading to end, also when it could not be read: then it is typed by hand. */
  amountLocked() {
    return !this.payment.noProof && (!this.paymentProof() || this.bill.busy());
  }
  /** The button goes away with its offer, so the focus moves on to the number. */
  useBillAmount() {
    this.bill.use();
    this.focusAfterRender('#payment-dialog [name="amount"]');
  }
  /** Without a receipt, a number that came from it goes too; the image itself stays for when the box is unticked. */
  noProofChanged(noProof: boolean) {
    const proof = this.paymentProof();
    if (noProof) this.bill.reset();
    else if (proof) this.bill.start(proof);
  }
  proofUrl(p: OrderPayment) {
    return this.api.proofUrl(this.order()!.id, p.id);
  }
  viewProof(p: OrderPayment | null) {
    this.viewing.set(p);
    setTimeout(() => {
      const viewer = document.querySelector<HTMLDialogElement>('#proof-viewer');
      if (p) viewer?.showModal?.();
      else document.querySelector<HTMLElement>('[data-proof="' + this.lastViewed + '"]')?.focus();
    }, 0);
    if (p) this.lastViewed = p.id;
  }
  private lastViewed = '';
  async closePanel() {
    if (this.pending() || this.busy()) return;
    const text = 'Thông tin chưa lưu sẽ bị bỏ.';
    if (!(await this.confirm.ask({ title: 'Đóng form?', text, yes: 'Đóng form', danger: true }))) return;
    if (this.pending() || this.busy()) return;
    this.resetCustomerPicker();
    this.panel.set('');
  }
  /** Asks before sending; false too when the order or the form went away before the answer. */
  private async sure(question: ConfirmQuestion) {
    const id = this.order()?.id,
      panel = this.panel();
    return (await this.confirm.ask(question)) && this.order()?.id === id && this.panel() === panel;
  }
  async submitAction() {
    const d = this.order(),
      panel = this.panel();
    if (!d || !panel || this.pending() || this.busy()) return;
    this.error.set('');
    const reason = this.actionReason.trim();
    const needsReason =
      [
        'extend-keep',
        'reopen',
        'cancel',
        'void',
        'return',
        'tracking',
      ].includes(panel) ||
      (panel === 'remove' && d.status === 'KEEPING') ||
      (panel === 'keep' && this.allowInsufficientDeposit);
    if (needsReason && !reason) {
      this.error.set('Vui lòng nhập lý do.');
      return;
    }
    if (reason.length > 1000) {
      this.error.set('Lý do tối đa 1.000 ký tự.');
      return;
    }
    const meta = { version: d.version, requestId: crypto.randomUUID() };
    if (panel === 'remove' || panel === 'void') {
      if (!this.actionTarget) return;
      this.sendNew({
        kind: panel === 'remove' ? 'remove' : 'void',
        itemId: this.actionTarget.id,
        orderId: d.id,
        body: { ...meta, reason: reason || null },
      });
      return;
    }
    if (panel === 'payment') {
      const refund = this.payment.transactionType === 'REFUND';
      if (!integer(this.payment.amount, 1) || (refund && !this.actualConfirmed)) {
        this.error.set('Nhập số tiền nguyên dương và xác nhận hoàn thực tế nếu hoàn tiền.');
        return;
      }
      if (this.payment.noProof) {
        if (!this.payment.note.trim()) {
          this.error.set('Ghi lý do không có ảnh bill.');
          return;
        }
      } else if (!this.paymentProof()) {
        if (!this.proofError()) this.proofError.set('Chọn ảnh bill chuyển khoản.');
        return;
      }
      this.bill.stop();
      this.sendNew({
        kind: 'payment',
        orderId: d.id,
        body: {
          transactionType: this.payment.transactionType,
          amount: this.payment.amount,
          note: this.payment.note,
          ...(refund ? { actualConfirmed: true } : {}),
          ...meta,
        },
      });
      return;
    }
    if (panel === 'edit') {
      if (
        this.selectedCustomer() &&
        this.selectedCustomer()!.id !== d.customerId &&
        !(await this.sure({
          title: 'Đổi khách của đơn nháp?',
          text: `Đơn sẽ chuyển sang ${this.selectedCustomer()!.fullName}.`,
          yes: 'Đổi khách',
        }))
      )
        return;
      this.sendNew({
        kind: 'update',
        orderId: d.id,
        body: {
          ...meta,
          customerId: this.selectedCustomer()?.id ?? d.customerId,
          recipientName: this.edit.recipientName,
          recipientPhone: this.edit.recipientPhone,
          shippingAddress: this.edit.shippingAddress,
          shippingFee: this.edit.shippingFee,
          parcelWeightGrams: d.parcelWeightGrams,
          parcelWeightOverridden: d.parcelWeightOverridden,
          ...(this.editProfileDiffers() && this.edit.syncCustomerProfile ? { syncCustomerProfile: true } : {}),
        },
      });
      return;
    }
    if (panel === 'tracking') {
      if (!this.trackingCode.trim()) {
        this.error.set('Nhập mã vận đơn.');
        return;
      }
      this.mutate('shipping', {
        trackingCode: this.trackingCode.trim(),
        reason,
        shippingProvider: this.shipCarrier,
      });
      return;
    }
    if (panel === 'ship') {
      if (carrierOf(d.shippingProvider) === 'PICKUP') {
        if (!(await this.sure({ title: 'Khách đã nhận hàng tại tiệm?', text: 'Đơn sẽ hoàn tất.', yes: 'Khách đã nhận' }))) return;
        this.mutate('ship', {});
        return;
      }
      if (!this.trackingCode.trim()) {
        this.error.set('Nhập mã vận đơn trước khi bàn giao.');
        return;
      }
      if (!(await this.sure({ title: 'Đã bàn giao kiện hàng cho đơn vị vận chuyển?', text: 'Đơn sẽ hoàn tất.', yes: 'Đã bàn giao' })))
        return;
      this.mutate('ship', { trackingCode: this.trackingCode.trim(), shippingProvider: this.shipCarrier });
      return;
    }
    if (panel === 'return') {
      if (
        !this.actualConfirmed ||
        !this.returns.every(
          (i) =>
            integer(i.quantityReceived, 0, i.max) &&
            integer(i.quantityRestocked, 0, i.quantityReceived) &&
            (!i.manual || i.quantityRestocked === 0),
        )
      ) {
        this.error.set('Kiểm tra số lượng nhận/thực nhập và xác nhận hàng thực tế.');
        return;
      }
      if (
        !(await this.sure({
          title: 'Đóng đơn và nhập lại sách?',
          text: 'Nhập lại đúng lượng sách đã xác nhận. Hoàn tiền được ghi riêng sau khi đã thực hiện.',
          yes: 'Đóng đơn',
        }))
      )
        return;
      this.mutate('return', {
        reason,
        actualConfirmed: true,
        items: this.returns.map(({ itemId, quantityReceived, quantityRestocked, reason }) => ({
          itemId,
          quantityReceived,
          quantityRestocked,
          reason: reason || null,
        })),
      });
      return;
    }
    if (panel === 'keep') {
      this.mutate('keep', {
        allowInsufficientDeposit: this.allowInsufficientDeposit,
        reason: reason || null,
      });
      return;
    }
    if (panel === 'extend-keep') {
      if (!this.keepUntilDate) {
        this.error.set('Chọn ngày keep đến.');
        return;
      }
      this.mutate('extend-keep', { reason, keepUntilDate: this.keepUntilDate });
      return;
    }
    this.mutate(panel as OrderAction, { reason });
  }
  readonly editable = computed(() => ['DRAFT', 'KEEPING'].includes(this.order()?.status ?? ''));
  /** Owner 14/12/2026: lines of a completed order being corrected; nothing is saved until the owner confirms. */
  readonly correctionRows = signal<CorrectionRow[] | null>(null);
  readonly correctionChanges = computed(() => {
    const rows = this.correctionRows();
    return rows ? changesOf(rows) : [];
  });
  readonly correctionSummary = computed(() => {
    const d = this.order(),
      rows = this.correctionRows();
    return d && rows ? correctionSummary(d, rows) : null;
  });
  readonly selectable = computed(() => this.editable() && !this.checkingBooks() && !!this.order()?.items.length);
  readonly chosenLines = computed(() => splitLines(this.order()?.items ?? [], this.selected()));
  readonly chosenMoney = computed(() => this.chosenLines().reduce((sum, l) => sum + l.unitPriceVnd * l.quantity, 0));
  /** Null when a chosen line has no weight yet. */
  readonly chosenGrams = computed(() =>
    (this.order()?.items ?? [])
      .filter((i) => this.selected().has(i.id))
      .reduce<number | null>((sum, i) => (sum === null || i.unitWeightGrams === null ? null : sum + i.unitWeightGrams * i.quantity), 0),
  );
  readonly shownChosen = computed(() => this.shownItems().filter((i) => this.selected().has(i.id)).length);
  readonly reviewing = signal(false);
  readonly shownItems = computed(() => (this.order()?.items ?? []).filter((i) => matchesItem(i, this.itemQuery())));
  readonly shownRows = computed(() => this.correctionRows()?.filter((r) => matchesItem(r.view, this.itemQuery())) ?? null);
  /** Outside books never have a photo, so an order of only those has no cover column. Search does not change this. */
  readonly hasCovers = computed(() =>
    (this.correctionRows()?.map((r) => r.view) ?? this.order()?.items ?? []).some((i) => i.sourceType === 'CATALOG' || !!i.coverUrl),
  );
  readonly lineCount = computed(() => this.correctionRows()?.length ?? this.order()?.items.length ?? 0);
  readonly rowState = rowState;
  /** Field errors of a refused correction, by row: the server names a change by its place in the request. */
  readonly correctionErrors = computed(() => {
    const rows = this.correctionRows();
    const result: Record<string, string[]> = {};
    if (!rows) return result;
    const keys = changeKeys(rows);
    for (const [field, messages] of Object.entries(this.fieldErrors())) {
      const key = keys[Number(/^changes\[(\d+)\]/.exec(field)?.[1] ?? -1)];
      if (key) (result[key] ??= []).push(...messages);
    }
    return result;
  });
  /** The same errors for the summary box, named by book title instead of their place in the request. */
  readonly correctionDialogErrors = computed(() => {
    const rows = this.correctionRows() ?? [];
    const named: Record<string, string[]> = {};
    for (const [key, messages] of Object.entries(this.correctionErrors()))
      (named[rows.find((r) => r.key === key)?.view.titleSnapshot ?? key] ??= []).push(...messages);
    for (const [field, messages] of Object.entries(this.fieldErrors()))
      if (!field.startsWith('changes[')) (named[field] ??= []).push(...messages);
    return named;
  });
  rowErrors(key: string): string[] {
    return this.correctionErrors()[key] ?? [];
  }
  readonly pageFieldErrors = computed(() =>
    Object.fromEntries(Object.entries(this.fieldErrors()).filter(([k]) => !this.splitting() && (!this.correctionRows() || (!k.startsWith('changes') && k !== 'reason')))),
  );
  pickItem(id: string, on: boolean) {
    this.selected.update((all) => new Set(on ? [...all, id] : [...all].filter((x) => x !== id)));
  }
  /** The heading box: every line the search shows; hidden ones keep their tick. */
  pickShown(on: boolean) {
    const shown = new Set(this.shownItems().map((i) => i.id));
    this.selected.update((all) => new Set([...[...all].filter((id) => !shown.has(id)), ...(on ? shown : [])]));
  }
  clearPicked() {
    this.selected.set(new Set());
  }
  openSplit() {
    if (this.busy() || this.pending() || !this.selected().size) return;
    if (this.shippingForm()?.dirty()) {
      this.toast.error('Lưu hoặc hoàn tác bill đang sửa trước khi tách đơn.');
      return;
    }
    this.error.set('');
    this.fieldErrors.set({});
    this.splitDone.set(null);
    this.splitting.set(true);
  }
  saveSplit(draft: SplitDraft) {
    const d = this.order();
    if (!d) return;
    // A retry after a lost answer must reuse the request id, or the books could leave twice.
    const p = this.pending();
    if (p?.kind === 'split' && JSON.stringify([p.body.items, p.body.transferAmount, p.target?.id]) === JSON.stringify([draft.items, draft.transferAmount, draft.target?.id])) {
      this.retry();
      return;
    }
    this.pending.set(null);
    const { target, ...books } = draft;
    this.sendNew({
      kind: 'split',
      orderId: d.id,
      target,
      body: { ...books, ...(target && { targetOrderId: target.id, targetVersion: target.version }), version: d.version, requestId: crypto.randomUUID() },
    });
  }
  cancelSplit() {
    if (this.busy()) return;
    const unknown = !!this.pending();
    const refused = !!this.error() || unknown;
    this.splitting.set(false);
    this.pending.set(null);
    this.lockForms(false);
    this.error.set('');
    this.fieldErrors.set({});
    if (unknown) {
      // The books may already have left; ticking them again by habit would make a second order.
      this.selected.set(new Set());
      this.toast.error('Chưa rõ lần tách vừa rồi đã lưu chưa. Xem Ghi chú / lịch sử xử lý trước khi tách lại.');
    }
    this.focusAfterRender('.split-open');
    // After a refusal or a lost answer the order may no longer be what is on screen.
    if (refused) this.refresh();
  }
  startCorrection() {
    const d = this.order();
    if (!d || d.status !== 'COMPLETED' || this.busy() || this.pending()) return;
    this.panel.set('');
    this.checkingBooks.set(false);
    this.error.set('');
    this.fieldErrors.set({});
    this.correctionRows.set(startRows(d));
  }
  async cancelCorrection() {
    if (this.busy()) return;
    if (this.correctionChanges().length && !(await this.confirm.ask(discard('Thay đổi sách trong đơn chưa được lưu.')))) return;
    if (this.busy()) return;
    this.correctionRows.set(null);
    this.reviewing.set(false);
    this.pending.set(null);
    this.error.set('');
    this.fieldErrors.set({});
  }
  openCorrectionItem(row: CorrectionRow | null) {
    const d = this.order(),
      rows = this.correctionRows();
    if (d && rows) this.itemForm()?.open(d, row?.view ?? null, rows);
  }
  removeRow(key: string) {
    this.fieldErrors.set({});
    this.correctionRows.update((rows) => rows && stageRemove(rows, key));
  }
  undoRow(key: string) {
    this.fieldErrors.set({});
    this.correctionRows.update((rows) => rows && undoRemove(rows, key));
  }
  reviewCorrection() {
    if (!this.correctionChanges().length) return;
    this.error.set('');
    this.fieldErrors.set({});
    this.reviewing.set(true);
  }
  saveCorrection(reason: string) {
    const d = this.order();
    if (!d || !this.correctionChanges().length) return;
    // A retry after a lost answer must reuse the request id; a new reason or new lines make a new request.
    const p = this.pending();
    const changes = this.correctionChanges();
    if (p?.kind === 'correct' && p.body.reason === reason && JSON.stringify(p.body.changes) === JSON.stringify(changes)) {
      this.retry();
      return;
    }
    this.pending.set(null);
    this.sendNew({ kind: 'correct', orderId: d.id, body: { version: d.version, requestId: crypto.randomUUID(), reason, changes } });
  }
  private stageLine(rows: CorrectionRow[], body: Omit<import('../order-models').ItemWrite, 'version' | 'requestId'>) {
    this.fieldErrors.set({});
    const form = this.itemForm();
    const editing = form?.item ?? null;
    const { reason: _reason, ...line } = body;
    const samePrice = !!editing && editing.unitPriceVnd === line.unitPriceVnd;
    const view: OrderItem = {
      id: editing?.id ?? '',
      sourceType: line.sourceType,
      bookCopyId: line.bookCopyId,
      listingId: null,
      bookCodeSnapshot: null,
      titleSnapshot: line.title ?? '',
      unitPriceVnd: line.unitPriceVnd,
      quantity: line.quantity,
      unitWeightGrams: line.unitWeightGrams,
      addedAt: editing?.addedAt ?? new Date().toISOString(),
      soldOn: line.soldOn ?? editing?.soldOn ?? shopDay(),
      lotLabel: line.lotLabel ?? null,
      flashSaleCampaignId: samePrice ? editing!.flashSaleCampaignId : null,
      flashSaleCampaignName: samePrice ? editing!.flashSaleCampaignName : null,
      categoryCode: line.categoryCode ?? null,
      categoryName: null,
      checkedAt: null,
      ...form?.preview(),
    };
    this.correctionRows.set(editing ? stageUpdate(rows, editing.id, line, view) : stageAdd(rows, line, view));
    this.showLine(view);
    form?.done(this.correctionRows());
  }
  toggleCheckMode() {
    if (!this.checkable()) return;
    this.checkingBooks.update((v) => !v);
  }
  isItemChecked(item: OrderItem): boolean {
    return this.checkable() && (this.ticks()[item.id] ?? !!item.checkedAt);
  }
  toggleItemCheck(item: OrderItem) {
    const d = this.order();
    if (!d || !this.checkable() || this.busy() || this.pending()) return;
    const checked = !this.isItemChecked(item);
    this.ticks.update((all) => ({ ...all, [item.id]: checked }));
    this.unsavedTicks++;
    this.tickQueue.next({ orderId: d.id, itemId: item.id, version: d.version, checked });
  }
  onItemRowClick(event: MouseEvent, item: OrderItem) {
    if (!this.checkingBooks()) return;
    if ((event.target as Element).closest('a, button')) return;
    this.toggleItemCheck(item);
  }
  onItemRowKey(event: Event, item: OrderItem) {
    if (!this.checkingBooks() || event.target !== event.currentTarget) return;
    event.preventDefault();
    this.toggleItemCheck(item);
  }
  openBookCheck() {
    this.selectTab('detail');
    if (this.checkable()) this.checkingBooks.set(true);
    setTimeout(() => {
      document.getElementById('items-title')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }, 0);
  }
  readonly everShipped = computed(() => !!this.order()?.shipments.some(liveHandover));
  readonly deposit = computed(
    () =>
      this.order()
        ?.payments.filter((p) => p.transactionType === 'DEPOSIT' && !p.voidedAt)
        .reduce((n, p) => n + p.amount, 0) ?? 0,
  );
  keepProgress() {
    const d = this.order();
    if (!d?.keepStartedAt || !d.keepUntil) return 0;
    const from = Date.parse(d.keepStartedAt),
      until = Date.parse(d.keepUntil),
      now = Date.parse(d.serverNow);
    return Math.max(0, Math.min(100, (100 * (now - from)) / (until - from)));
  }
  keepText() {
    const d = this.order();
    if (!d?.keepUntil) return '';
    const now = Date.parse(d.serverNow),
      until = Date.parse(d.keepUntil);
    const day = (n: number) => Date.parse(new Date(n + 7 * 3600000).toISOString().slice(0, 10));
    if (now >= until)
      return 'Quá hạn ' + Math.max(1, (day(now) - day(until)) / 86400000 + 1) + ' ngày';
    const days = (day(until - 1) - day(now)) / 86400000;
    return days === 0 ? 'Đến hạn hôm nay' : 'Còn ' + days + ' ngày';
  }
  maxKeepDate() {
    const started = this.order()?.keepStartedAt;
    if (!started) return '';
    const day = new Date(Date.parse(started) + 7 * 3600000).toISOString().slice(0, 10);
    return new Date(Date.parse(day) + 30 * 86400000).toISOString().slice(0, 10);
  }
  minKeepDate() {
    const end = keepEnd(this.order()?.keepUntil ?? null);
    if (!end) return '';
    return new Date(Date.parse(end) + 7 * 3600000 + 86400000).toISOString().slice(0, 10);
  }
  dirty() {
    return (
      !!this.panel() ||
      !!this.selectedCustomer() ||
      this.splitting() ||
      this.correctionChanges().length > 0 ||
      !!this.itemForm()?.dirty() ||
      !!this.shippingForm()?.dirty()
    );
  }
  async canLeave(): Promise<boolean> {
    const customer = this.customerForm();
    if (customer && !(await customer.canLeave())) return false;
    if (this.busy()) return false;
    if (
      this.pending() &&
      !(await this.confirm.ask({
        title: 'Vẫn rời trang?',
        text: 'Kết quả lưu chưa xác định. Rời trang rồi hãy kiểm tra lại đơn trước khi thao tác tiếp.',
        yes: 'Rời trang',
        no: 'Ở lại',
        danger: true,
      }))
    )
      return false;
    return !this.dirty() || this.confirm.ask(discard('Thông tin đang nhập sẽ mất khi rời trang.'));
  }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(e: BeforeUnloadEvent) {
    if (this.busy() || this.pending() || this.dirty()) e.preventDefault();
  }
}
