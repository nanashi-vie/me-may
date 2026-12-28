import { TestBed } from '@angular/core/testing';
import { Toast } from '../../../../shared/toast/toast';
import { OrderShippingForm } from './order-shipping-form';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { OrderApi } from '../order-api';
import { JntQuote } from '../order-models';
const NO_QUOTE: JntQuote = {
  actualFee: null,
  insuranceFee: null,
  jntTotal: null,
  shopExtra: null,
  customerFeeSuggestion: null,
  codSuggestion: null,
  codShortfall: null,
};
describe('OrderShippingForm', () => {
  let quote: JntQuote = NO_QUOTE;
  const shippingQuote = vi.fn(() => of(quote));
  beforeEach(() => {
    quote = NO_QUOTE;
    shippingQuote.mockClear();
    TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: { shippingQuote } }] });
  });
  const settle = () => new Promise((r) => setTimeout(r, 300));
  const order = (patch: object = {}, totals: object = {}) =>
    ({
      status: 'KEEPING',
      items: [],
      totalQuantity: 0,
      customerNameSnapshot: 'Customer',
      serverNow: '2026-11-27T01:00:00Z',
      recipientName: 'Reader',
      recipientPhone: '0901234567',
      shippingAddress: 'Test address',
      shippingFee: 30000,
      parcelWeightGrams: 700,
      codAmount: 0,
      totals: { goodsTotal: 170000, paidAmount: 0, totalBookWeightGrams: 850, ...totals },
      ...patch,
    }) as any;
  async function shown(o: any, _mode?: 'finalize' | 'shipping') {
    const f = TestBed.createComponent(OrderShippingForm);
    f.detectChanges();
    f.componentInstance.load(o);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const input = f.nativeElement.querySelector('input[name=weight]') as HTMLInputElement;
    const hint = () => input.closest('label')!.querySelector('small')?.textContent.trim().replace(/\s+/g, ' ');
    const repaint = async () => {
      f.componentInstance.conflict.set(true);
      f.componentInstance.conflict.set(false);
      f.changeDetectorRef.markForCheck();
      f.detectChanges();
      await f.whenStable();
    };
    return { f, c: f.componentInstance, input, hint, repaint };
  }
  it('suggests the book weight plus packaging for a new parcel', async () => {
    for (const [o, mode] of [
      [order(), 'finalize'],
    ] as const) {
      const t = await shown(o, mode);
      expect(t.input.value, mode).toBe('1850');
      expect(t.hint(), mode).toBe('Sách 850 g + 1.000 g đóng gói');
      expect(t.c.dirty(), mode).toBe(false);
    }
  });
  it('keeps the saved weight when editing a bill', async () => {
    const t = await shown(order({ status: 'READY_TO_SHIP' }), 'shipping');
    expect(t.input.value).toBe('700');
    expect(t.hint()).toBeUndefined();
    t.c.rebase(order({ status: 'READY_TO_SHIP' }, { totalBookWeightGrams: 900 }));
    expect(t.c.model.parcelWeightGrams).toBe(700);
  });
  it('asks for the real weight when the book weight is unknown, empty or too large', async () => {
    for (const totalBookWeightGrams of [null, 0, Number.MAX_SAFE_INTEGER]) {
      const t = await shown(order({}, { totalBookWeightGrams }), 'finalize');
      expect(t.input.value, String(totalBookWeightGrams)).toBe('');
      expect(t.hint(), String(totalBookWeightGrams)).toBe('Chưa đủ trọng lượng sách, nhập số cân thật');
      expect(t.c.valid()).toBe(false);
    }
  });
  it('recalculates an untouched suggestion after a refresh and still asks for review', async () => {
    const t = await shown(order(), 'finalize');
    t.c.rebase(order({}, { totalBookWeightGrams: 900 }));
    await t.repaint();
    expect(t.c.model.parcelWeightGrams).toBe(1900);
    expect(t.hint()).toBe('Sách 900 g + 1.000 g đóng gói');
    expect(t.c.reviewRequired).toBe(true);
    expect(t.c.valid()).toBe(false);
  });
  it('never replaces a weight the owner typed or cleared', async () => {
    for (const [typed, kept] of [['1200', 1200], ['', null]] as const) {
      const t = await shown(order(), 'finalize');
      t.input.value = typed;
      t.input.dispatchEvent(new Event('input'));
      t.c.rebase(order({}, { totalBookWeightGrams: 900 }));
      expect(t.c.model.parcelWeightGrams).toBe(kept);
      t.c.load(order());
      expect(t.c.model.parcelWeightGrams).toBe(1850);
      t.c.rebase(order({}, { totalBookWeightGrams: 900 }));
      expect(t.c.model.parcelWeightGrams).toBe(1900);
    }
  });
  it('sends the suggested weight', async () => {
    const t = await shown(order(), 'finalize');
    const sent = vi.fn();
    t.c.saved.subscribe(sent);
    t.c.submit();
    expect(sent.mock.calls[0][0]).toMatchObject({ parcelWeightGrams: 1850, parcelWeightOverridden: true, parcelWeightConfirmed: true });
  });
  it('takes its mode from the order and saves a bill or edits it', async () => {
    expect((await shown(order())).c.mode).toBe('finalize');
    expect((await shown(order({ status: 'DRAFT' }))).c.mode).toBe('finalize');
    const t = await shown(order({ status: 'READY_TO_SHIP' }));
    expect(t.c.mode).toBe('shipping');
    expect(t.f.nativeElement.querySelector('h2').textContent.trim()).toBe('Nội bộ · không gửi khách');
    expect(t.f.nativeElement.querySelector('dialog')).toBeNull();
  });
  it('only shows a completed or returned bill', async () => {
    for (const o of [order({ status: 'COMPLETED' }), order({ status: 'CANCELLED', returns: [{}] })]) {
      const t = await shown(o);
      expect(t.c.readOnly()).toBe(true);
      expect(t.f.nativeElement.querySelector('fieldset').disabled).toBe(true);
      const labels = Array.from(t.f.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).map((b) => b.textContent!.trim());
      for (const hidden of ['Lưu bill', 'Chuyển sang đóng gói', 'Hoàn tác', 'Nhận cọc']) expect(labels).not.toContain(hidden);
      expect(t.input.value).toBe('700');
    }
    expect((await shown(order())).c.readOnly()).toBe(false);
  });
  it('reports what is typed so the bill can follow it', async () => {
    const t = await shown(order());
    const drafts: any[] = [];
    t.c.changed.subscribe((d) => drafts.push(d));
    const fee = t.f.nativeElement.querySelector('input[name=fee]') as HTMLInputElement;
    fee.value = '45000';
    fee.dispatchEvent(new Event('input', { bubbles: true }));
    expect(drafts.at(-1)).toMatchObject({ shippingFee: 45000 });
    expect(t.c.dirty()).toBe(true);
  });
  it('edits the recipient and fee on the bill and names what is still missing', async () => {
    const t = await shown(order({ recipientName: null, recipientPhone: null, shippingAddress: null, shippingFee: null, customerPhoneSnapshot: '0907777777' }));
    const bill = t.f.nativeElement.querySelector('.bill') as HTMLElement;
    expect((bill.querySelector('input[name=name]') as HTMLInputElement).value).toBe('Customer');
    expect((bill.querySelector('input[name=phone]') as HTMLInputElement).value).toBe('0907777777');
    expect(bill.querySelector('input[name=fee]')).not.toBeNull();
    expect(t.c.dirty()).toBe(false);
    expect(t.f.nativeElement.querySelector('.missing').textContent).toContain('địa chỉ, phí ship');
    const modes = Array.from(t.f.nativeElement.querySelectorAll('.internal input[name=mode]') as NodeListOf<HTMLInputElement>, (r) => r.closest('label')!.textContent!.trim());
    expect(modes).toEqual(['Người nhận thanh toán', 'Thanh toán cuối tháng']);
  });
  it('asks only the recipient for a pickup and charges no shipping', async () => {
    const t = await shown(order({ shippingAddress: null, shippingFee: null, parcelWeightGrams: null }));
    const el = t.f.nativeElement as HTMLElement;
    expect(Array.from(el.querySelectorAll('.internal input[name=carrier]') as NodeListOf<HTMLInputElement>, (r) => r.value)).toEqual(['JNT', 'SPX', 'PICKUP']);
    expect(t.c.model.shippingProvider).toBe('JNT');
    t.c.chooseCarrier('PICKUP');
    t.f.detectChanges();
    expect(el.querySelector('.bill input[name=fee]')).toBeNull();
    expect(el.querySelector('.bill textarea[name=address]')).toBeNull();
    expect(el.querySelector('.bill-fee')!.textContent).toContain('Khách tự lấy');
    for (const gone of ['weight', 'cod', 'mode']) expect(el.querySelector(`.internal [name=${gone}]`), gone).toBeNull();
    expect(t.c.missing()).toEqual([]);
    expect(t.c.valid()).toBe(true);
    const sent: any[] = [];
    t.c.saved.subscribe((b) => sent.push(b));
    t.c.submit();
    expect(sent[0]).toMatchObject({ shippingProvider: 'PICKUP', shippingFee: 0, codAmount: 0, parcelWeightGrams: null, customerPaymentMode: null });
  });
  it('undoes back to the saved values', async () => {
    const t = await shown(order());
    const drafts: any[] = [];
    t.c.changed.subscribe((d) => drafts.push(d));
    t.c.model.recipientName = 'Someone else';
    expect(t.c.dirty()).toBe(true);
    t.c.undo();
    expect(t.c.model.recipientName).toBe('Reader');
    expect(t.c.dirty()).toBe(false);
    expect(drafts.at(-1)).toMatchObject({ recipientName: 'Reader' });
  });
  it('keeps typed text when the order reloads underneath', async () => {
    const t = await shown(order());
    t.c.model.recipientName = 'Typed name';
    t.c.model.shippingFee = 12345;
    t.c.rebase(order({}, { paidAmount: 50000 }));
    expect(t.c.model.recipientName).toBe('Typed name');
    expect(t.c.model.shippingFee).toBe(12345);
    expect(t.c.dirty()).toBe(true);
  });
  it('leaves the money to the bill and offers a deposit only while monthly or pickup still owes', async () => {
    const deposit = (t: any) =>
      Array.from(t.f.nativeElement.querySelectorAll('.internal button') as NodeListOf<HTMLButtonElement>).find((b) => b.textContent!.trim() === 'Nhận cọc');
    let t = await shown(order());
    expect(t.f.nativeElement.querySelector('.internal .notice')).toBeNull();
    expect(t.f.nativeElement.querySelector('.internal').textContent).not.toContain('Đã nhận');
    expect(deposit(t)).toBeUndefined();
    t = await shown(order({ customerPaymentMode: 'MONTHLY' }));
    expect(t.f.nativeElement.querySelector('.internal').textContent).toContain('Còn thiếu 200.000đ');
    const asked = vi.fn();
    t.c.paymentRequested.subscribe(asked);
    deposit(t)!.click();
    expect(asked).toHaveBeenCalledOnce();
    t = await shown(order({ shippingProvider: 'PICKUP', shippingFee: 0 }));
    expect(t.f.nativeElement.querySelector('.internal').textContent).toContain('Còn thiếu 170.000đ');
    expect(deposit(t)).toBeDefined();
    expect(deposit(t)!.classList.contains('dark')).toBe(true);
    t = await shown(order({ shippingProvider: 'PICKUP', shippingFee: 0 }, { paidAmount: 170000 }));
    expect(deposit(t)).toBeUndefined();
  });
  it('separates flexible draft bill saving from moving to packing', async () => {
    const t = await shown(order({ shippingAddress: null, shippingFee: null, parcelWeightGrams: null }));
    const el = t.f.nativeElement as HTMLElement;
    const btn = (label: string) =>
      Array.from(el.querySelectorAll('.form-footer button') as NodeListOf<HTMLButtonElement>).find(
        (b) => b.textContent!.trim() === label,
      )!;
    expect(btn('Lưu bill').disabled).toBe(true);
    expect(btn('Chuyển sang đóng gói')).toBeUndefined();
    expect(el.querySelector('.missing')!.textContent).toContain('Còn thiếu để đóng gói:');
    const drafts: any[] = [];
    const finalized: any[] = [];
    t.c.draftSaved.subscribe((d) => drafts.push(d));
    t.c.saved.subscribe((d) => finalized.push(d));
    const fee = el.querySelector('input[name=fee]') as HTMLInputElement;
    fee.value = '25000';
    fee.dispatchEvent(new Event('input', { bubbles: true }));
    const monthly = el.querySelector('input[name=mode][value=MONTHLY]') as HTMLInputElement;
    monthly.click();
    await t.repaint();
    expect(t.c.draftValid()).toBe(true);
    expect(t.c.valid()).toBe(false);
    expect(btn('Lưu bill').disabled).toBe(false);
    expect(el.querySelector('.missing')!.textContent).toContain('địa chỉ, thu đủ tiền trước khi thanh toán cuối tháng');
    el.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(finalized).toHaveLength(0);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({ shippingFee: 25000, customerPaymentMode: 'MONTHLY', codAmount: 0 });
  });
  it('preserves saved overridden weight and COD when reopening a draft-saved bill', async () => {
    const t = await shown(
      order({
        parcelWeightGrams: 1200,
        parcelWeightOverridden: true,
        customerPaymentMode: 'RECIPIENT',
        codAmount: 150000,
        codNeedsReview: false,
      }),
    );
    expect(t.c.model.parcelWeightGrams).toBe(1200);
    expect(t.c.model.codAmount).toBe(150000);
    expect(t.hint()).toBeUndefined();
  });
  it('turns read-only with the saved values when the order is finished elsewhere', async () => {
    const t = await shown(order({ status: 'READY_TO_SHIP' }));
    t.c.model.recipientName = 'Typed name';
    t.c.rebase(order({ status: 'COMPLETED' }));
    expect(t.c.readOnly()).toBe(true);
    expect(t.c.model.recipientName).toBe('Reader');
    expect(t.c.dirty()).toBe(false);
  });
  describe('J&T fees (owner 29/11/2026)', () => {
    const jnt: JntQuote = {
      actualFee: 38000,
      insuranceFee: 524,
      jntTotal: 38524,
      shopExtra: 4524,
      customerFeeSuggestion: 34000,
      codSuggestion: 380476,
      codShortfall: 0,
    };
    it('fills an empty fee from the policy and uses the J&T COD without marking the bill changed', async () => {
      quote = jnt;
      const t = await shown(order({ id: '7', shippingFee: null, shippingProvider: 'JNT', customerPaymentMode: null, codAmount: 0 }, { goodsTotal: 485000, paidAmount: 100000 }));
      await settle();
      t.f.detectChanges();
      expect(shippingQuote).toHaveBeenCalledWith('7', expect.objectContaining({ shippingFee: null, provider: 'JNT', mode: 'RECIPIENT' }));
      expect(t.c.model.shippingFee).toBe(34000);
      expect(t.c.model.codAmount).toBe(380476);
      expect(t.c.dirty()).toBe(false);
      const rows = [...t.f.nativeElement.querySelectorAll('.jnt-fees > div')].map((d: Element) =>
        [...d.children].map((c) => c.textContent!.trim().replace(/\s+/g, ' ')).join(' | '),
      );
      expect(rows).toContain('Tổng ship J&T | 38.524đ');
      expect(rows).toContain('COD gợi ý | 380.476đ');
      expect(t.f.nativeElement.querySelector('app-order-bill').textContent).not.toContain('J&T');
    });
    it('keeps a typed fee and offers the policy fee', async () => {
      quote = jnt;
      const t = await shown(order({ id: '7', shippingFee: 38000, shippingProvider: 'JNT', customerPaymentMode: 'RECIPIENT' }));
      await settle();
      t.f.detectChanges();
      expect(t.c.model.shippingFee).toBe(38000);
      expect(t.c.policyFee()).toBe(34000);
      expect(shippingQuote).toHaveBeenLastCalledWith('7', expect.objectContaining({ shippingFee: 38000 }));
      (t.f.nativeElement.querySelector('.policy-fee button') as HTMLButtonElement).click();
      expect(t.c.model.shippingFee).toBe(34000);
      expect(t.c.feeAuto).toBe(true);
    });
    it('warns when the receiver would pay the shipper more than is owed', async () => {
      quote = { ...jnt, codSuggestion: 0, codShortfall: 108 };
      const t = await shown(order({ id: '7', shippingFee: 20000, shippingProvider: 'JNT', customerPaymentMode: 'RECIPIENT' }));
      await settle();
      t.f.detectChanges();
      expect(t.f.nativeElement.querySelector('.warning').textContent).toContain('108đ');
    });
    it('asks for no quote for Shopee Express and keeps the old COD', async () => {
      const t = await shown(order({ id: '7', shippingProvider: 'SPX', customerPaymentMode: null }));
      await settle();
      expect(shippingQuote).not.toHaveBeenCalled();
      expect(t.c.model.codAmount).toBe(170000 + 30000);
    });
  });
  it('names what is missing in a red toast and goes to the first place to fix it', async () => {
    const t = await shown(order({ shippingAddress: null, shippingFee: null }));
    const el = t.f.nativeElement as HTMLElement;
    document.body.append(el);
    const toast = TestBed.inject(Toast);
    t.c.showGaps();
    await t.repaint();
    expect(toast.items()).toMatchObject([{ text: 'Còn thiếu để đóng gói: địa chỉ, phí ship', tone: 'error' }]);
    expect(document.activeElement).toBe(el.querySelector('[name=address]'));
    t.c.model.shippingAddress = 'Số 1';
    t.c.model.shippingFee = 0;
    t.c.emitChange();
    await t.repaint();
    t.c.reviewRequired = true;
    t.c.showGaps();
    await t.repaint();
    expect(document.activeElement).toBe(el.querySelector('.review-done'));
    el.remove();
  });
  it('keeps the internal part, its errors and the save button in one card beside the bill', async () => {
    const t = await shown(order({ shippingAddress: null }));
    const el = t.f.nativeElement as HTMLElement;
    const [bill, internal] = [...el.querySelector('.bill-columns')!.children] as HTMLElement[];
    expect(bill.querySelector('app-order-bill')).not.toBeNull();
    expect(internal.matches('.internal')).toBe(true);
    expect(internal.querySelector('.form-footer button[type=button], .form-footer button[type=submit]')).not.toBeNull();
    t.c.error.set('Không lưu được');
    await t.repaint();
    expect(internal.querySelector('.error')!.textContent).toBe('Không lưu được');
    expect(bill.querySelector('.error')).toBeNull();
  });
  it('reminds of unchecked books without blocking packing', async () => {
    const t = await shown(order());
    t.f.componentRef.setInput('uncheckedItems', 2);
    t.f.componentRef.setInput('totalItems', 3);
    t.f.detectChanges();
    const el = t.f.nativeElement as HTMLElement;
    expect(t.c.valid()).toBe(true);
    expect(el.querySelector('.check-missing')?.textContent).toContain('Đã đối chiếu 1/3');

    let requested = 0;
    t.c.checkItemsRequested.subscribe(() => requested++);
    (el.querySelector('.check-missing button') as HTMLButtonElement).click();
    expect(requested).toBe(1);

    t.f.componentRef.setInput('uncheckedItems', 0);
    t.f.detectChanges();
    expect(el.querySelector('.check-missing')).toBeNull();
  });
  describe('bidirectional customer profile sync', () => {
    it('shows an auto-fill hint when customer phone or address is blank', async () => {
      const t = await shown(
        order({
          recipientName: 'Lan',
          recipientPhone: '0912345678',
          shippingAddress: '12 Hàng Bài',
          customerProfile: { fullName: 'Lan', phone: null, defaultAddress: null },
        }),
      );
      expect(t.f.nativeElement.querySelector('.sync-hint')?.textContent?.trim()).toBe(
        'SĐT và địa chỉ sẽ tự lưu vào hồ sơ khách hàng.',
      );
      expect(t.f.nativeElement.querySelector('input[name=syncCustomerProfile]')).toBeNull();
    });
    it('offers opt-in sync checkbox only when differing from existing customer fields and ignores address for pickup', async () => {
      const t = await shown(
        order({
          recipientName: 'Lan',
          recipientPhone: '0901234567',
          shippingAddress: 'Old Address',
          customerProfile: { fullName: 'Lan', phone: '0901234567', defaultAddress: 'Old Address' },
        }),
      );
      expect(t.f.nativeElement.querySelector('input[name=syncCustomerProfile]')).toBeNull();

      // Changing address shows the opt-in checkbox unchecked by default.
      t.c.model.shippingAddress = 'New Address';
      t.c.emitChange();
      t.f.detectChanges();
      const box = t.f.nativeElement.querySelector('input[name=syncCustomerProfile]') as HTMLInputElement;
      expect(box).not.toBeNull();
      expect(box.checked).toBe(false);

      const drafts: any[] = [];
      t.c.draftSaved.subscribe((d) => drafts.push(d));
      t.c.saveDraft();
      expect(drafts.at(-1).syncCustomerProfile).toBeUndefined();

      // Switching to PICKUP ignores address diff when name & phone still match.
      t.c.chooseCarrier('PICKUP');
      t.f.detectChanges();
      expect(t.f.nativeElement.querySelector('input[name=syncCustomerProfile]')).toBeNull();

      // Changing phone on PICKUP shows checkbox and emits syncCustomerProfile: true when checked.
      t.c.model.recipientPhone = '0988777666';
      t.c.emitChange();
      await t.repaint();
      const pickBox = t.f.nativeElement.querySelector('input[name=syncCustomerProfile]') as HTMLInputElement;
      expect(pickBox).not.toBeNull();
      pickBox.click();
      await t.repaint();
      expect(t.c.model.syncCustomerProfile).toBe(true);
      const sent: any[] = [];
      t.c.saved.subscribe((d) => sent.push(d));
      t.c.submit();
      expect(sent.at(-1).syncCustomerProfile).toBe(true);
    });
  });
});
