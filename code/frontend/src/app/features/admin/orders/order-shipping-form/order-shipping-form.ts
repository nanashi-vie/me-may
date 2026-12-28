import { afterNextRender, Component, ElementRef, inject, Injector, input, OnDestroy, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VndInput } from '../../books/vnd-input';
import { OrderBill } from '../order-bill/order-bill';
import { OrderApi } from '../order-api';
import { Carrier, CARRIER_LABELS, carrierOf, CustomerPaymentMode, JntQuote, OrderDetail, ShippingPaymentType } from '../order-models';
import { Toast } from '../../../../shared/toast/toast';
import { normalizePhone } from '../../customers/customer-validation';
import { integer, vnd } from '../order-values';
export interface ShippingDraft {
  shippingProvider: Carrier;
  customerPaymentMode: CustomerPaymentMode | null;
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  shippingFee: number | null;
  parcelWeightGrams: number | null;
  parcelWeightOverridden: boolean;
  parcelWeightConfirmed: boolean;
  codAmount: number | null;
  codConfirmed: boolean;
  shippingPaymentType: ShippingPaymentType;
  trackingCode: string | null;
  additionalShippingFee: number | null;
  reason: string | null;
  syncCustomerProfile?: boolean;
}
/** Completed or returned: the bill can be read but not changed. */
const finished = (o: OrderDetail) =>
  o.status === 'COMPLETED' || (o.status === 'CANCELLED' && o.returns?.length > 0);
/** Packaging allowance on top of the books; the owner can still type the real weight. */
const PACKAGING_GRAMS = 1000;
export const grams = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' g';
@Component({
  selector: 'app-order-shipping-form',
  imports: [FormsModule, VndInput, OrderBill],
  templateUrl: './order-shipping-form.html',
  styleUrls: ['../orders.scss', './order-shipping-form.scss'],
})
export class OrderShippingForm implements OnDestroy {
  private readonly api = inject(OrderApi);
  private order: OrderDetail | null = null;
  /** Backend J&T fees for what is typed; null when not J&T, no weight yet or the request failed. */
  readonly quote = signal<JntQuote | null>(null);
  /** The fee follows the shop's policy while the owner has not typed one (owner 29/11/2026). */
  feeAuto = false;
  private quoteTimer: ReturnType<typeof setTimeout> | undefined;
  private quoteSeq = 0;
  private quoting = false;
  private afterQuote: (() => void) | null = null;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly toast = inject(Toast);
  private initial = '';
  readonly uncheckedItems = input(0);
  readonly totalItems = input(0);
  readonly checkItemsRequested = output<void>();
  readonly refreshRequested = output<void>();
  readonly conflict = signal(false);
  readonly refreshing = signal(false);
  readonly retry = output<void>();
  readonly draftSaved = output<ShippingDraft>();
  readonly saved = output<ShippingDraft>();
  /** Everything typed so far, saved or not; the page uses it to warn before leaving. */
  readonly changed = output<ShippingDraft>();
  /** The order the bill shows; the bill is the top of this form. */
  readonly current = signal<OrderDetail | null>(null);
  /** A copy of what is typed, so the bill's totals follow each keystroke. */
  readonly draft = signal<ShippingDraft | null>(null);
  /** A completed or returned order: the bill can be read but not changed. */
  readonly readOnly = signal(false);
  /** The form renders only once it holds an order, so its first paint shows real values. */
  readonly loaded = signal(false);
  readonly locked = signal(false);
  readonly error = signal('');
  readonly money = vnd;
  mode: 'finalize' | 'shipping' = 'finalize';
  readonly carriers = Object.entries(CARRIER_LABELS) as [Carrier, string][];
  model: ShippingDraft = {
    shippingProvider: 'JNT',
    customerPaymentMode: 'RECIPIENT',
    recipientName: '',
    recipientPhone: '',
    shippingAddress: '',
    shippingFee: null,
    parcelWeightGrams: null,
    parcelWeightOverridden: false,
    parcelWeightConfirmed: false,
    codAmount: 0,
    codConfirmed: false,
    shippingPaymentType: 'PP_CASH',
    trackingCode: null,
    additionalShippingFee: 0,
    reason: null,
    syncCustomerProfile: false,
  };
  /** Fills the form from the saved order; the mode follows the order's state. */
  load(order: OrderDetail) {
    this.readOnly.set(finished(order));
    const mode = order.status === 'DRAFT' || order.status === 'KEEPING' ? 'finalize' : 'shipping';
    this.order = order;
    this.current.set(order);
    this.mode = mode;
    // The recipient starts as the customer until the shop types someone else.
    const carrier = carrierOf(order.shippingProvider);
    const keepSavedWeight =
      mode === 'shipping' || (!!order.parcelWeightOverridden && order.parcelWeightGrams !== null);
    const keepSavedCod =
      mode === 'shipping' || (order.customerPaymentMode != null && !order.codNeedsReview);
    this.model = {
      shippingProvider: carrier,
      customerPaymentMode:
        carrier === 'PICKUP' ? null : (order.customerPaymentMode ?? (mode === 'finalize' ? 'RECIPIENT' : null)),
      recipientName: order.recipientName ?? order.customerNameSnapshot ?? '',
      recipientPhone: order.recipientPhone ?? order.customerPhoneSnapshot ?? '',
      shippingAddress: order.shippingAddress ?? '',
      shippingFee: order.shippingFee,
      parcelWeightGrams:
        carrier === 'PICKUP' ? null : keepSavedWeight ? order.parcelWeightGrams : this.suggestedWeight(),
      parcelWeightOverridden: true,
      parcelWeightConfirmed: false,
      codAmount: order.codAmount,
      codConfirmed: false,
      shippingPaymentType: order.shippingPaymentType ?? 'PP_CASH',
      trackingCode: order.trackingCode,
      additionalShippingFee: 0,
      reason: null,
      syncCustomerProfile: false,
    };
    this.error.set('');
    this.conflict.set(false);
    this.refreshing.set(false);
    this.reviewRequired = false;
    this.afterQuote = null;
    this.manualWeight = keepSavedWeight;
    this.manualCod = keepSavedCod;
    this.feeAuto = !finished(order) && carrier !== 'PICKUP' && order.shippingFee === null;
    this.quote.set(null);
    this.suggestCod();
    this.initial = JSON.stringify(this.model);
    this.loaded.set(true);
    this.emitChange();
    this.requestQuote(true);
  }
  /** The customer collects at the shop: no shipping fee, parcel, COD or payment mode. */
  pickup() {
    return this.model.shippingProvider === 'PICKUP';
  }
  chooseCarrier(carrier: Carrier) {
    const wasPickup = this.pickup();
    this.model.shippingProvider = carrier;
    if (carrier === 'PICKUP') {
      Object.assign(this.model, { shippingFee: 0, codAmount: 0, customerPaymentMode: null, parcelWeightGrams: null });
    } else if (wasPickup) {
      const saved = this.order?.shippingProvider === 'PICKUP' ? null : (this.order?.shippingFee ?? null);
      Object.assign(this.model, { shippingFee: saved, customerPaymentMode: 'RECIPIENT', parcelWeightGrams: this.suggestedWeight() });
      this.manualWeight = false;
      this.manualCod = false;
      this.feeAuto = this.model.shippingFee === null;
      this.suggestCod();
    }
    this.emitChange();
    this.requestQuote();
  }
  emitChange() {
    this.draft.set({ ...this.model });
    this.changed.emit({ ...this.model });
  }
  /** Back to what is saved on the order, dropping what was typed. */
  undo() {
    if (this.order) this.load(this.order);
  }
  rebase(order: OrderDetail) {
    if (finished(order)) {
      // Finished elsewhere: nothing typed can be saved any more, so show what was saved.
      this.load(order);
      return;
    }
    this.reviewRequired = true;
    this.order = order;
    this.current.set(order);
    this.conflict.set(false);
    this.error.set('');
    this.model.codConfirmed = false;
    this.model.parcelWeightConfirmed = false;
    if (!this.manualWeight) this.model.parcelWeightGrams = this.suggestedWeight();
    this.suggestCod();
    this.requestQuote();
    if (!this.allowed())
      this.error.set(
        'Trạng thái đơn đã đổi. Thông tin đang nhập được giữ để kiểm tra.',
      );
    this.emitChange();
  }
  private allowed() {
    const s = this.order?.status;
    return this.mode === 'shipping' ? s === 'READY_TO_SHIP' : s === 'DRAFT' || s === 'KEEPING';
  }
  declaredValue() {
    return this.order?.totals.goodsTotal ?? 0;
  }
  billTotal() {
    const fee = this.model.shippingFee;
    const n = fee === null ? NaN : this.declaredValue() + fee;
    return Number.isSafeInteger(n) ? n : null;
  }
  balance() {
    const total = this.billTotal();
    return total === null ? null : total - (this.order?.totals.paidAmount ?? 0);
  }
  readonly paymentRequested = output<void>();
  reviewRequired = false;
  manualCod = false;
  manualWeight = false;
  private suggestedWeight() {
    const books = this.order?.totals.totalBookWeightGrams;
    return integer(books, 1) && integer(books + PACKAGING_GRAMS, 1) ? books + PACKAGING_GRAMS : null;
  }
  weightHint() {
    const suggested = this.suggestedWeight();
    if (this.mode === 'shipping' || this.order?.parcelWeightOverridden) return '';
    return suggested === null
      ? 'Chưa đủ trọng lượng sách, nhập số cân thật'
      : `Sách ${grams(suggested - PACKAGING_GRAMS)} + ${grams(PACKAGING_GRAMS)} đóng gói`;
  }
  suggestCod() {
    if (this.model.customerPaymentMode === 'MONTHLY') this.model.codAmount = 0;
    else if (!this.manualCod) this.model.codAmount = this.jntCod() ?? Math.max(0, this.balance() ?? 0);
  }
  /** J&T + receiver pays: COD is what is still owed minus the J&T fee the receiver also pays. */
  private jntCod() {
    const q = this.quote();
    return this.model.shippingProvider === 'JNT' && q?.codSuggestion != null ? q.codSuggestion : null;
  }
  /** Fee typed by hand; clearing it hands it back to the policy. */
  feeTyped() {
    this.feeAuto = this.model.shippingFee === null;
    this.suggestCod();
    this.requestQuote();
  }
  applyPolicyFee() {
    const fee = this.quote()?.customerFeeSuggestion;
    if (fee == null) return;
    this.model.shippingFee = fee;
    this.feeAuto = true;
    this.emitChange();
    this.requestQuote();
  }
  useCodSuggestion() {
    this.manualCod = false;
    this.model.codConfirmed = false;
    this.suggestCod();
    this.emitChange();
  }
  /** Policy fee worth offering: it differs from what was typed by hand. */
  policyFee() {
    const fee = this.quote()?.customerFeeSuggestion;
    return !this.feeAuto && fee != null && fee !== this.model.shippingFee ? fee : null;
  }
  /**
   * Asks the backend for J&T fees after typing settles. `settle` is the first quote after loading:
   * the fee and COD it fills count as part of the loaded bill, like the suggested weight.
   */
  requestQuote(settle = false) {
    clearTimeout(this.quoteTimer);
    const seq = ++this.quoteSeq;
    const order = this.order;
    if (!order || this.readOnly() || this.model.shippingProvider !== 'JNT' || !integer(this.model.parcelWeightGrams, 1)) {
      if (this.quote()) {
        this.quote.set(null);
        this.suggestCod();
        this.emitChange();
      }
      this.quoteDone();
      return;
    }
    this.quoting = true;
    this.quoteTimer = setTimeout(() => {
      const m = this.model;
      this.api
        .shippingQuote(order.id, {
          weightGrams: m.parcelWeightGrams,
          shippingFee: this.feeAuto ? null : m.shippingFee,
          provider: 'JNT',
          mode: m.customerPaymentMode,
        })
        .subscribe({
          next: (q) => {
            if (seq !== this.quoteSeq) return;
            this.applyQuote(q, settle);
            this.quoteDone();
          },
          error: () => {
            if (seq !== this.quoteSeq) return;
            this.quote.set(null);
            this.quoteDone();
          },
        });
    }, settle ? 0 : 250);
  }
  private applyQuote(q: JntQuote, settle: boolean) {
    const clean = settle && !this.dirty();
    this.quote.set(q);
    if (this.feeAuto && q.customerFeeSuggestion !== null) this.model.shippingFee = q.customerFeeSuggestion;
    this.suggestCod();
    if (clean) this.initial = JSON.stringify(this.model);
    this.emitChange();
  }
  ngOnDestroy() {
    clearTimeout(this.quoteTimer);
    this.quoteSeq++;
    this.afterQuote = null;
  }
  /** Flexible validation for saving a draft bill without moving to READY_TO_SHIP. */
  draftValid() {
    if (!this.allowed() || this.reviewRequired || !this.dirty()) return false;
    const m = this.model;
    if (this.pickup()) return true;
    return (
      (m.shippingFee === null || (integer(m.shippingFee) && this.billTotal() !== null)) &&
      (m.parcelWeightGrams === null || integer(m.parcelWeightGrams, 1)) &&
      (m.codAmount === null || integer(m.codAmount))
    );
  }
  valid() {
    if (!this.allowed()) return false;
    const m = this.model;
    if (this.pickup()) return !!m.recipientName.trim() && !!m.recipientPhone.trim();
    return (
      !!m.customerPaymentMode &&
      !this.reviewRequired &&
      !!m.recipientName.trim() &&
      !!m.recipientPhone.trim() &&
      !!m.shippingAddress.trim() &&
      integer(m.shippingFee) &&
      integer(m.parcelWeightGrams, 1) &&
      integer(m.codAmount) &&
      (m.customerPaymentMode !== 'MONTHLY' || (this.balance() ?? 1) <= 0) &&
      this.billTotal() !== null
    );
  }
  /** What still blocks saving, named the way the bill shows it, and where to fix it. */
  private gaps(): { name: string; at: string }[] {
    const m = this.model;
    const gap = (missing: boolean, name: string, at: string) => (missing ? [{ name, at }] : []);
    const contact = [
      ...gap(!m.recipientName.trim(), 'người nhận', '[name=name]'),
      ...gap(!m.recipientPhone.trim(), 'SĐT', '[name=phone]'),
    ];
    if (this.pickup()) return contact;
    return [
      ...contact,
      ...gap(!m.shippingAddress.trim(), 'địa chỉ', '[name=address]'),
      ...gap(!integer(m.shippingFee), 'phí ship', '[name=fee]'),
      ...gap(!m.customerPaymentMode, 'phương thức thanh toán', '[name=mode]'),
      ...gap(!integer(m.parcelWeightGrams, 1), 'cân nặng', '[name=weight]'),
      ...gap(m.customerPaymentMode === 'RECIPIENT' && !integer(m.codAmount), 'tiền thu hộ COD', '[name=cod]'),
      ...gap(m.customerPaymentMode === 'MONTHLY' && (this.balance() ?? 0) > 0, 'thu đủ tiền trước khi thanh toán cuối tháng', '.take-deposit'),
      ...gap(this.reviewRequired, 'kiểm tra lại COD và cân nặng', '.review-done'),
    ];
  }
  missing() {
    return this.gaps().map((g) => g.name);
  }
  /** Packing was asked for while something is missing: name it and go to the first place to fix. */
  showGaps() {
    if (this.gaps().length) this.toast.error('Còn thiếu để đóng gói: ' + this.missing().join(', '));
    const at = this.gaps()[0]?.at;
    afterNextRender(
      () => {
        const field = at ? this.host.nativeElement.querySelector<HTMLElement>(at) : null;
        field?.focus({ preventScroll: true });
        field?.scrollIntoView?.({ block: 'center' });
      },
      { injector: this.injector },
    );
  }
  /** Runs once the fee and COD match what is typed, so nothing is confirmed on numbers about to change. */
  whenQuoted(then: () => void) {
    if (this.quoting) this.afterQuote = then;
    else then();
  }
  private quoteDone() {
    this.quoting = false;
    const then = this.afterQuote;
    this.afterQuote = null;
    then?.();
  }
  autoFillProfileHint(): string {
    const p = this.order?.customerProfile;
    if (!p || this.readOnly()) return '';
    const fillPhone = !(p.phone?.trim()) && !!this.model.recipientPhone.trim();
    const fillAddr = !this.pickup() && !(p.defaultAddress?.trim()) && !!this.model.shippingAddress.trim();
    if (fillPhone && fillAddr) return 'SĐT và địa chỉ sẽ tự lưu vào hồ sơ khách hàng.';
    if (fillPhone) return 'SĐT sẽ tự lưu vào hồ sơ khách hàng.';
    if (fillAddr) return 'Địa chỉ sẽ tự lưu vào hồ sơ khách hàng.';
    return '';
  }
  profileDiffers(): boolean {
    const p = this.order?.customerProfile;
    if (!p || this.readOnly()) return false;
    const name = this.model.recipientName.trim();
    const phone = normalizePhone(this.model.recipientPhone);
    const addr = this.model.shippingAddress.trim();
    const nameDiff = !!name && name !== p.fullName.trim();
    const phoneDiff = !!(p.phone?.trim()) && !!phone && phone !== p.phone.trim();
    const addrDiff = !this.pickup() && !!(p.defaultAddress?.trim()) && !!addr && addr !== p.defaultAddress.trim();
    return nameDiff || phoneDiff || addrDiff;
  }
  saveDraft() {
    if (this.mode !== 'finalize' || !this.draftValid() || this.locked()) return;
    const sync = this.profileDiffers() && !!this.model.syncCustomerProfile;
    this.draftSaved.emit({
      ...this.model,
      codConfirmed: true,
      parcelWeightConfirmed: true,
      parcelWeightOverridden: this.manualWeight && this.model.parcelWeightGrams !== null,
      recipientName: this.model.recipientName.trim(),
      recipientPhone: this.model.recipientPhone.trim(),
      shippingAddress: this.model.shippingAddress.trim(),
      shippingFee: this.model.shippingFee,
      additionalShippingFee: null,
      syncCustomerProfile: sync ? true : undefined,
      ...(this.pickup()
        ? {
            shippingFee: 0,
            codAmount: 0,
            parcelWeightGrams: null,
            customerPaymentMode: null,
            parcelWeightOverridden: false,
          }
        : {}),
    });
  }
  submit() {
    if (!this.valid() || this.locked()) return;
    const sync = this.profileDiffers() && !!this.model.syncCustomerProfile;
    this.saved.emit({
      ...this.model,
      codConfirmed: true,
      parcelWeightConfirmed: true,
      recipientName: this.model.recipientName.trim(),
      recipientPhone: this.model.recipientPhone.trim(),
      shippingAddress: this.model.shippingAddress.trim(),
      shippingFee: this.model.shippingFee,
      additionalShippingFee: null,
      syncCustomerProfile: sync ? true : undefined,
      ...(this.pickup()
        ? { shippingFee: 0, codAmount: 0, parcelWeightGrams: null, customerPaymentMode: null }
        : {}),
    });
  }
  dirty() {
    return !!this.order && !this.readOnly() && this.initial !== JSON.stringify(this.model);
  }
}
