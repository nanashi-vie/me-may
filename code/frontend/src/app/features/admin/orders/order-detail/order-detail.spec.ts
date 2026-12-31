import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { OrderDetailPage } from './order-detail';
import { OrderApi } from '../order-api';
import { BillAmount } from '../order-models';
import { Toast } from '../../../../shared/toast/toast';
import { CustomerApi } from '../../customers/customer-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { Confirm, discard } from '../../../../shared/confirm/confirm';
export const detail: any = {
  id: '1',
  orderCode: 'DH-000001',
  customerId: '7',
  customerNameSnapshot: 'Reader',
  status: 'KEEPING',
  version: 3,
  fulfillmentType: 'KEEP',
  items: [],
  payments: [],
  shipments: [],
  notes: [],
  returns: [],
  totals: {
    subtotal: 0,
    goodsTotal: 0,
    paidAmount: 0,
    orderTotal: null,
    balance: null,
    provisional: true,
    totalBookWeightGrams: null,
    paymentStatus: 'PROVISIONAL',
  },
  serverNow: '2026-11-17T01:00:00Z',
  keepStartedAt: '2026-11-01T01:00:00Z',
  keepUntil: '2026-11-15T17:00:00Z',
  requiredDepositVnd: 100000,
};
const reader: any = { id: '7', customerCode: 'KH-000007', fullName: 'Yến Nhi', phone: '0985642424', status: 'ACTIVE' };
const readers = { items: [reader], page: 0, size: 20, totalElements: 41, totalPages: 3 };
async function setup(id = '1', queryParams: Record<string, string> = {}, page: any = { items: [], totalPages: 0 }) {
  const api = {
    detail: vi.fn(() => of(detail)),
    command: vi.fn((..._args: any[]) => of({ id: '1', version: 4, status: 'KEEPING' })),
    recordPayment: vi.fn((..._args: any[]) => of({ id: '1', version: 4, status: 'KEEPING' })),
    readBillAmount: vi.fn((_proof: File): Observable<BillAmount> => of({ status: 'OFF' })),
    proofUrl: vi.fn((id: string, p: string) => '/proof/' + id + '/' + p),
    removeItem: vi.fn((..._args: any[]) => of({ id: '1', version: 4 })),
    checkItem: vi.fn((..._args: any[]) => of(undefined) as any),
    create: vi.fn(() => of({ id: '2', version: 0 })),
    list: vi.fn(() => of({ items: [], totalPages: 0 })),
    catalog: vi.fn(() => of({ items: [], totalPages: 0 })),
    matches: vi.fn(() => of({ items: [] })),
    addItem: vi.fn((..._args: any[]) => of({ id: '1', version: 4 }) as any),
    addCombo: vi.fn((..._args: any[]) => of({ id: '1', version: 4 }) as any),
    comboPicker: vi.fn((_q: string) => of([])),
    updateItem: vi.fn((..._args: any[]) => of({ id: '1', version: 4 }) as any),
    lots: vi.fn((_all?: boolean) => of(['Lô 1', 'Lô Mỹ 11'])),
    shippingQuote: vi.fn((..._args: any[]) =>
      of({ actualFee: null, insuranceFee: null, jntTotal: null, shopExtra: null, customerFeeSuggestion: null, codSuggestion: null, codShortfall: null } as any),
    ),
  };
  const params = new BehaviorSubject(convertToParamMap({ id }));
  const auth = { user: signal({ id: 1, role: 'OWNER' }), epoch: signal(0) };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: params,
          snapshot: { queryParams },
        },
      },
      { provide: OrderApi, useValue: api },
      { provide: CustomerApi, useValue: { list: vi.fn(() => of(page)), detail: vi.fn(() => of(reader)) } },
      { provide: AuthService, useValue: auth },
    ],
  });
  const f = TestBed.createComponent(OrderDetailPage);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  return { f, c: f.componentInstance, api, auth, params };
}
describe('OrderDetail', () => {
  const png = () => new File([new Uint8Array([137, 80, 78, 71])], 'bill.png', { type: 'image/png' });
  const buttonNamed = (f: any, name: string) =>
    (Array.from(f.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]).find((b) => b.textContent!.trim() === name);
  it.each(['stock_changed', 'stock_conflict'])('asks the form to re-read stock when adding fails on %s', async (error) => {
    const { c, api } = await setup();
    const refusal = () => throwError(() => ({ status: 409, error: { error } }));
    api.addItem.mockImplementation(refusal);
    api.updateItem.mockImplementation(refusal);
    const form = c.itemForm()!;
    const read = vi.spyOn(form, 'stockChanged').mockImplementation(() => {});
    form.open(c.order()!);
    c.itemSaved({} as any);
    expect(read).toHaveBeenCalledOnce();
    expect(form.error()).toBe('Tồn vừa thay đổi. Kiểm tra số mới rồi xác nhận lại.');
    form.open(c.order()!, { id: '9', sourceType: 'CATALOG', bookCopyId: '6' } as any);
    c.itemSaved({} as any);
    expect(api.updateItem).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledOnce();
  });
  it('says the lot is gone and reads the list again when it was merged elsewhere', async () => {
    const { c, api } = await setup();
    const message = 'Chưa có lô này. Bấm Tạo lô mới hoặc chọn lô có sẵn.';
    api.addItem.mockReturnValue(throwError(() => ({ status: 400, error: { error: 'validation_error', message: 'Dữ liệu không hợp lệ', fieldErrors: { lotLabel: [message] } } })));
    const form = c.itemForm()!;
    form.open(c.order()!);
    form.model.title = 'Đang nhập';
    api.lots.mockClear();
    c.itemSaved({} as any);
    expect(form.error()).toBe(message);
    expect(form.visible()).toBe(true);
    expect(form.model.title).toBe('Đang nhập');
    expect(api.lots).toHaveBeenCalledExactlyOnceWith(true);
  });
  describe('an outside book saved to the book list', () => {
    const createdBook = { id: '7', bookCode: 'MM-000123' };
    it.each([
      [{ id: '1', version: 4, createdBook }, 'Đã lưu thao tác. Đã lưu MM-000123 (Chưa xuất bản).'],
      [{ id: '1', version: 4 }, 'Đã lưu thao tác.'],
    ])('says which book was made', async (reply, message) => {
      const { c, api } = await setup();
      const toast = vi.spyOn(TestBed.inject(Toast), 'show');
      const done = vi.spyOn(c.itemForm()!, 'done');
      api.addItem.mockReturnValue(of(reply));
      c.itemForm()!.open(c.order()!);
      c.itemSaved({} as any);
      expect(toast).toHaveBeenLastCalledWith(message);
      expect(done).toHaveBeenLastCalledWith(null, (reply as any).createdBook);
    });
    it('shows why the server did not save the book and keeps what was typed', async () => {
      const { c, api } = await setup();
      api.addItem.mockReturnValue(throwError(() => ({ status: 400, error: { error: 'validation_error', fieldErrors: { saveToCatalogue: ['Đã có sách trùng tên trên website.'] } } })));
      const form = c.itemForm()!;
      form.open(c.order()!);
      form.model.title = 'Totoro';
      const check = vi.spyOn(form, 'retryMatch');
      c.itemSaved({} as any);
      expect(form.error()).toBe('Đã có sách trùng tên trên website.');
      expect(form.model.title).toBe('Totoro');
      expect(check).toHaveBeenCalledOnce();
    });
    it('retries a lost answer with the same request', async () => {
      const { c, api } = await setup();
      api.addItem.mockReturnValueOnce(throwError(() => ({ status: 0 })));
      c.itemForm()!.open(c.order()!);
      c.itemSaved({ title: 'Totoro', saveToCatalogue: true } as any);
      c.retry();
      expect(api.addItem).toHaveBeenCalledTimes(2);
      expect(api.addItem.mock.calls[1]).toEqual(api.addItem.mock.calls[0]);
      expect(api.addItem.mock.calls[1][1]).toMatchObject({ saveToCatalogue: true, requestId: expect.any(String) });
    });
  });
  it('keeps the form open on the reloaded order after "Thêm và nhập tiếp"', async () => {
    const { c, api } = await setup();
    const form = c.itemForm()!;
    form.open(c.order()!);
    form.choose({ id: '6', title: 'Book', weightG: 200, stock: 3, reservedQuantity: 0 } as any);
    Object.assign(form.model, { unitPriceVnd: 1000, lotLabel: 'Lô 1' });
    api.detail.mockReturnValue(of({ ...detail, version: 4 }));
    form.submit(true);
    expect(api.addItem).toHaveBeenCalledOnce();
    expect(form.visible()).toBe(true);
    expect(form.model.bookCopyId).toBeNull();
    form.choose({ id: '7', title: 'Next', weightG: 200, stock: 3, reservedQuantity: 0 } as any);
    form.model.unitPriceVnd = 2000;
    form.submit();
    expect(api.addItem).toHaveBeenLastCalledWith('1', expect.objectContaining({ bookCopyId: '7', version: 4, lotLabel: 'Lô 1' }));
    expect(form.visible()).toBe(false);
  });
  it('offers a deposit while open and a refund only while the shop holds money', async () => {
    const { f, c } = await setup();
    for (const [status, paid, deposit, refund] of [
      ['KEEPING', 0, true, false],
      ['KEEPING', 1000, true, true],
      ['CANCELLED', 1000, false, true],
      ['CANCELLED', 0, false, false],
    ] as const) {
      c.order.set({ ...detail, status, totals: { ...detail.totals, paidAmount: paid } });
      f.detectChanges();
      expect(!!buttonNamed(f, 'Nhận cọc'), status + paid).toBe(deposit);
      expect(!!buttonNamed(f, 'Hoàn tiền'), status + paid).toBe(refund);
      expect(buttonNamed(f, 'Ghi nhận thu tiền')).toBeUndefined();
    }
  });
  it('shows line buttons only on open orders; completed orders use the correction mode', async () => {
    const { f, c } = await setup();
    const line = { id: '9', sourceType: 'MANUAL', titleSnapshot: 'Outside', unitPriceVnd: 1000, quantity: 1, unitWeightGrams: 100, soldOn: '2026-12-01' };
    for (const [status, shippingProvider, edit, remove] of [
      ['KEEPING', 'JNT', true, true],
      ['COMPLETED', 'PICKUP', false, false],
      ['COMPLETED', 'JNT', false, false],
      ['CANCELLED', 'PICKUP', false, false],
    ] as const) {
      c.order.set({ ...detail, status, shippingProvider, items: [line] });
      f.detectChanges();
      expect(!!buttonNamed(f, 'Sửa'), status + shippingProvider).toBe(edit);
      expect(!!buttonNamed(f, 'Xóa'), status + shippingProvider).toBe(remove);
      expect(!!buttonNamed(f, '＋ Thêm sách'), status + shippingProvider).toBe(remove);
    }
  });
  describe('correcting a completed order', () => {
    const lineA = { id: '9', sourceType: 'CATALOG', bookCopyId: '6', bookCodeSnapshot: 'MM-000006', titleSnapshot: 'Book A', unitPriceVnd: 100000, quantity: 1, unitWeightGrams: 250, soldOn: '2026-12-01', lotLabel: null, categoryCode: null, addedAt: '2026-12-01T00:00:00Z' };
    const lineB = { ...lineA, id: '10', bookCopyId: '7', bookCodeSnapshot: 'MM-000007', titleSnapshot: 'Book B', unitPriceVnd: 200000 };
    const completed = {
      ...detail, status: 'COMPLETED', shippingProvider: 'JNT', trackingCode: 'TRACK1', version: 8, items: [lineA, lineB],
      totals: { ...detail.totals, goodsTotal: 300000, orderTotal: 300000, paidAmount: 300000, balance: 0, provisional: false },
    };
    const start = async () => {
      const t = await setup();
      (t.api as any).correct = vi.fn((..._args: any[]) => of({ id: '1', version: 9, status: 'COMPLETED' }));
      t.c.order.set(completed);
      t.f.detectChanges();
      t.c.runHeaderAction('correct');
      t.f.detectChanges();
      const text = () => (t.f.nativeElement.textContent as string).replace(/\s+/g, ' ');
      return { ...t, text };
    };
    it('enters an edit mode that hides the other order actions', async () => {
      const { f, c, text } = await start();
      expect(c.correctionRows()).toHaveLength(2);
      expect(text()).toContain('Đang sửa sách trong đơn — thay đổi chưa được lưu');
      expect(buttonNamed(f, 'Hoàn đơn & nhập lại tồn') ?? buttonNamed(f, 'Hoàn đơn')).toBeUndefined();
      expect(f.nativeElement.querySelector('app-action-menu button')).toBeNull();
      expect(buttonNamed(f, 'Nhận cọc')).toBeUndefined();
      expect(buttonNamed(f, '＋ Thêm sách')).toBeDefined();
      expect(buttonNamed(f, 'Xong, nhập lý do')!.disabled).toBe(true);
      expect(c.dirty()).toBe(false);
    });
    it('strikes a removed line until undone and marks the order dirty', async () => {
      const { f, c, text } = await start();
      c.removeRow('9');
      f.detectChanges();
      expect(f.nativeElement.querySelector('tr.removed')).not.toBeNull();
      expect(buttonNamed(f, 'Hoàn tác')).toBeDefined();
      expect(c.dirty()).toBe(true);
      expect(buttonNamed(f, 'Xong, nhập lý do')!.disabled).toBe(false);
      c.undoRow('9');
      f.detectChanges();
      expect(f.nativeElement.querySelector('tr.removed')).toBeNull();
      expect(text()).not.toContain('Hoàn tác');
    });
    it('stages a line from the item form instead of saving it', async () => {
      const { f, c, api } = await start();
      const form = c.itemForm()!;
      form.open(c.order()!, null, c.correctionRows());
      vi.spyOn(form, 'preview').mockReturnValue({ titleSnapshot: 'Book C', bookCodeSnapshot: 'MM-000008', coverUrl: null, categoryName: null, listingId: '18' });
      c.itemSaved({ sourceType: 'CATALOG', bookCopyId: '8', title: null, unitPriceVnd: 50000, quantity: 1, unitWeightGrams: 200, matchConfirmation: null, reason: null, soldOn: '2026-12-15' } as any);
      f.detectChanges();
      expect(api.addItem).not.toHaveBeenCalled();
      expect(c.correctionRows()).toHaveLength(3);
      expect(f.nativeElement.querySelector('tr.added')?.textContent).toContain('Book C');
      expect(f.nativeElement.querySelector('tr.added')?.textContent).toContain('Mới');
    });
    it('stages one book after another without closing the form', async () => {
      const { c } = await start();
      const form = c.itemForm()!;
      c.openCorrectionItem(null);
      for (const [id, next] of [['8', true], ['9', false]] as const) {
        form.model.sourceType = 'CATALOG';
        form.choose({ id, title: 'Book ' + id, bookCode: 'MM-00000' + id, weightG: 200, stock: 3, reservedQuantity: 0 } as any);
        Object.assign(form.model, { unitPriceVnd: 1000, lotLabel: 'Lô 1' });
        form.submit(next);
        expect(form.visible()).toBe(next);
      }
      expect(c.correctionRows()!.filter((r) => !r.original).map((r) => r.view.titleSnapshot)).toEqual(['Book 8', 'Book 9']);
    });
    it('saves every change with one reason and leaves the mode', async () => {
      const { f, c, api } = await start();
      c.removeRow('9');
      c.reviewCorrection();
      f.detectChanges();
      expect(f.nativeElement.querySelector('app-order-correction-dialog')).not.toBeNull();
      c.saveCorrection('Forgot to pack Book A');
      expect((api as any).correct).toHaveBeenCalledWith('1', expect.objectContaining({ version: 8, reason: 'Forgot to pack Book A', changes: [{ op: 'REMOVE', itemId: '9' }] }));
      expect((api as any).correct.mock.calls[0][1].requestId).toBeTruthy();
      expect(c.correctionRows()).toBeNull();
    });
    it('keeps the staged changes when saving fails', async () => {
      const { f, c, api } = await start();
      (api as any).correct.mockReturnValue(throwError(() => ({ status: 409, error: { error: 'stock_conflict', fieldErrors: { 'changes[0].quantity': ['Không đủ tồn MM-000008 (còn 0 cuốn)'] } } })));
      c.removeRow('9');
      c.reviewCorrection();
      c.saveCorrection('Extra copy');
      f.detectChanges();
      expect(c.correctionRows()).not.toBeNull();
      expect(f.nativeElement.querySelector('app-order-correction-dialog')?.textContent).toContain('Không đủ tồn MM-000008 (còn 0 cuốn)');
    });
    it('starts over from the new order after a reload that found another save', async () => {
      const { c, api } = await start();
      c.removeRow('9');
      const changed = { ...completed, version: 9, items: [{ ...lineA, quantity: 2 }, lineB] };
      api.detail.mockReturnValue(of(changed));
      c.refresh();
      expect(c.correctionRows()!.map((r) => r.original!.quantity)).toEqual([2, 1]);
      expect(c.correctionChanges()).toEqual([]);
      expect(c.error()).toContain('Các thay đổi chưa lưu đã bỏ');
    });
    it('leaves the edit mode when another order opens', async () => {
      const { c, params } = await start();
      c.removeRow('9');
      c.reviewCorrection();
      vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
      params.next(convertToParamMap({ id: '2' }));
      expect(c.correctionRows()).toBeNull();
      expect(c.reviewing()).toBe(false);
      vi.restoreAllMocks();
    });
    it('shows a refused change under its own row, not as a raw key', async () => {
      const { f, c, api } = await start();
      (api as any).correct.mockReturnValue(throwError(() => ({ status: 400, error: { error: 'validation_error', fieldErrors: { 'changes[0].quantity': ['Không đủ tồn MM-000006 (còn 0 cuốn)'] } } })));
      c.removeRow('9');
      c.reviewCorrection();
      c.saveCorrection('Missing book');
      f.detectChanges();
      expect(f.nativeElement.querySelector('tr[data-item="9"] + tr .row-error, tr[data-item="9"] .row-error')?.textContent).toContain('Không đủ tồn MM-000006');
      expect(f.nativeElement.textContent).not.toContain('changes[0]');
      expect(f.nativeElement.querySelector('app-order-correction-dialog')?.textContent).toContain('Book A: Không đủ tồn MM-000006');
    });
    it('drops refused-change messages once the owner changes the rows', async () => {
      const { f, c, api } = await start();
      (api as any).correct.mockReturnValue(throwError(() => ({ status: 400, error: { error: 'validation_error', fieldErrors: { 'changes[0].quantity': ['Không đủ tồn'] } } })));
      c.removeRow('9');
      c.reviewCorrection();
      c.saveCorrection('Missing book');
      c.undoRow('9');
      f.detectChanges();
      expect(f.nativeElement.querySelector('.row-error')).toBeNull();
    });
    it('keeps the request keys off the page banner and every message in the summary', async () => {
      const { f, c } = await start();
      c.fieldErrors.set({ changes: ['Đơn phải còn ít nhất một cuốn.'], reason: ['Chưa có thông tin nào thay đổi'], 'changes[0].quantity': ['A'], 'changes[1].quantity': ['B'] });
      c.correctionRows.set([c.correctionRows()![0], { ...c.correctionRows()![0], key: 'x' }]);
      c.correctionRows.update((rows) => rows!.map((r, i) => (i ? { ...r, original: null } : { ...r, line: null })));
      f.detectChanges();
      expect(f.nativeElement.textContent).not.toMatch(/changes:|reason:/);
      expect(Object.values(c.correctionDialogErrors()).flat()).toEqual(expect.arrayContaining(['A', 'B', 'Đơn phải còn ít nhất một cuốn.']));
    });
    it('asks before throwing staged changes away', async () => {
      const { c } = await start();
      c.removeRow('9');
      const confirm = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
      await c.cancelCorrection();
      expect(confirm).toHaveBeenCalled();
      expect(c.correctionRows()).not.toBeNull();
      confirm.mockResolvedValue(true);
      await c.cancelCorrection();
      expect(c.correctionRows()).toBeNull();
      confirm.mockRestore();
    });
  });
  it.each(['DEPOSIT', 'REFUND'] as const)('puts the cursor in the amount when the %s popup opens', async (type) => {
    const { f, c } = await setup();
    document.body.appendChild(f.nativeElement);
    c.openPayment(type);
    f.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement?.getAttribute('name')).toBe('amount');
    f.nativeElement.remove();
  });
  it('asks only amount, receipt image and note, and needs the image before sending', async () => {
    const { f, c, api } = await setup();
    c.openPayment('DEPOSIT');
    f.detectChanges();
    const dialog = f.nativeElement.querySelector('#payment-dialog') as HTMLElement;
    expect(dialog.querySelector('h2')!.textContent!.trim()).toBe('Nhận cọc');
    expect(dialog.querySelector('select, [name=time], [name=method]')).toBeNull();
    expect(dialog.querySelector('input[type=file]')!.getAttribute('accept')).toBe('image/jpeg,image/png');
    c.payment.amount = 100000;
    c.submitAction();
    expect(api.recordPayment).not.toHaveBeenCalled();
    expect(c.proofError()).toBe('Chọn ảnh bill chuyển khoản.');
    await c.chooseProof(new File(['x'], 'a.gif', { type: 'image/gif' }));
    expect(c.proofError()).toBe('Chỉ nhận ảnh JPG hoặc PNG.');
    await c.chooseProof(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }));
    expect(c.proofError()).toBe('Ảnh tối đa 10 MB.');
    expect(c.paymentProof()).toBeNull();
    const file = png();
    await c.chooseProof(file);
    c.payment.note = 'Đợt 1';
    c.submitAction();
    const [id, body, proof] = api.recordPayment.mock.calls[0] as any[];
    expect(id).toBe('1');
    expect(proof).toBe(file);
    expect(body).toMatchObject({ transactionType: 'DEPOSIT', amount: 100000, note: 'Đợt 1', version: 3 });
    expect(body.requestId).toBeTruthy();
    expect(body).not.toHaveProperty('paymentMethod');
    expect(body).not.toHaveProperty('occurredAt');
  });
  it('reads the first bytes of a receipt photo whose type the device does not give', async () => {
    const { c } = await setup();
    c.openPayment('DEPOSIT');
    for (const [name, bytes, type] of [
      ['bill.jpg', [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0], 'image/jpeg'],
      ['bill', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'image/png'],
    ] as [string, number[], string][]) {
      await c.chooseProof(new File([new Uint8Array(bytes)], name));
      expect([c.proofError(), c.paymentProof()?.type, c.paymentProof()?.name]).toEqual(['', type, name]);
    }
    await c.chooseProof(new File(['GIF89a..'], 'a.jpg'));
    expect(c.proofError()).toBe('Chỉ nhận ảnh JPG hoặc PNG.');
    expect(c.paymentProof()).toBeNull();
    const late = c.chooseProof(new File(['GIF89a..'], 'a.jpg'));
    c.chooseProof(null);
    await late;
    expect(c.proofError()).toBe('');
  });
  it('confirms a transfer without a receipt image only with a note saying why', async () => {
    const { f, c, api } = await setup();
    c.openPayment('DEPOSIT');
    await settle(f);
    (f.nativeElement.querySelector('#payment-dialog input[name=noProof]') as HTMLInputElement).click();
    await settle(f);
    expect(c.payment.noProof).toBe(true);
    const dialog = f.nativeElement.querySelector('#payment-dialog') as HTMLElement;
    expect(dialog.querySelector('input[type=file]')).toBeNull();
    expect(text(dialog.querySelector('textarea[name=note]')!.closest('label'))).toContain('Lý do không có ảnh *');
    c.payment.amount = 50000;
    c.submitAction();
    expect(api.recordPayment).not.toHaveBeenCalled();
    c.payment.note = 'Khách trả tiền mặt tại tiệm';
    c.submitAction();
    const [, body, proof] = api.recordPayment.mock.calls.at(-1) as any[];
    expect(body).toMatchObject({ amount: 50000, note: 'Khách trả tiền mặt tại tiệm' });
    expect(proof).toBeNull();
  });
  it('marks a payment without receipt in the ledger', async () => {
    const { f, c } = await setup();
    c.order.set(billable({ payments: [{ id: '9', transactionType: 'DEPOSIT', amount: 50000, occurredAt: '2026-11-27T01:00:00Z', note: 'Khách trả tiền mặt tại tiệm', createdBy: '1', createdAt: '2026-11-27T01:00:00Z', voidedAt: null, voidReason: null, hasProof: false }] }));
    await settle(f);
    expect(text(f.nativeElement.querySelector('table.ledger tbody'))).toContain('Không có ảnh');
  });
  it('keeps Confirm locked until a receipt image is chosen', async () => {
    const { f, c } = await setup();
    c.openPayment('DEPOSIT');
    c.payment.amount = 100000;
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const confirm = () => buttonNamed(f, 'Xác nhận')!;
    expect(confirm().disabled).toBe(true);
    await c.chooseProof(png());
    f.detectChanges();
    expect(confirm().disabled).toBe(false);
  });
  it('places note before file upload for both deposit and refund, supports image paste, and clears on trash click', async () => {
    const { f, c } = await setup();
    for (const type of ['DEPOSIT', 'REFUND'] as const) {
      c.order.set({ ...detail, totals: { ...detail.totals, paidAmount: 5000 } });
      c.openPayment(type);
      await settle(f);
      const dialog = f.nativeElement.querySelector('#payment-dialog') as HTMLElement;
      const note = dialog.querySelector('textarea[name=note]')!;
      const upload = dialog.querySelector('app-file-upload')!;
      expect(note.compareDocumentPosition(upload) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    const img = png();
    const pasteImage = new Event('paste', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(pasteImage, 'clipboardData', {
      value: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => img }], files: [img] },
    });
    window.dispatchEvent(pasteImage);
    await settle(f);
    expect(pasteImage.defaultPrevented).toBe(true);
    expect(c.paymentProof()).toBe(img);
    expect(f.nativeElement.querySelector('#payment-dialog .file-label')?.textContent?.trim()).toBe('bill.png');

    const pasteText = new Event('paste', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(pasteText, 'clipboardData', {
      value: { items: [{ kind: 'string', type: 'text/plain' }], files: [] },
    });
    window.dispatchEvent(pasteText);
    expect(pasteText.defaultPrevented).toBe(false);

    (f.nativeElement.querySelector('#payment-dialog app-file-upload .clear-btn') as HTMLButtonElement).click();
    await settle(f);
    expect(c.paymentProof()).toBeNull();
    expect(c.proofPreview()).toBe('');

    (f.nativeElement.querySelector('#payment-dialog input[name=noProof]') as HTMLInputElement).click();
    await settle(f);
    const ignoredPaste = new Event('paste', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(ignoredPaste, 'clipboardData', {
      value: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => img }], files: [img] },
    });
    window.dispatchEvent(ignoredPaste);
    expect(ignoredPaste.defaultPrevented).toBe(false);
    expect(c.paymentProof()).toBeNull();
  });
  it('sends the lighter copy of a receipt and drops one replaced or cleared while it was made', async () => {
    const { f, c, api } = await setup();
    const turns: ((photo: object) => void)[] = [];
    vi.stubGlobal('createImageBitmap', () => new Promise((done) => turns.push(done)));
    const make = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
      tag !== 'canvas'
        ? make(tag)
        : {
            getContext: () => ({ fillRect: () => {}, drawImage: () => {} }),
            toBlob: (done: (b: Blob) => void) => done(new Blob([new Uint8Array(10)], { type: 'image/jpeg' })),
          }) as any);
    const photo = { width: 100, height: 200, close: () => {} };
    const file = (name: string) => new File([new Uint8Array(500)], name, { type: 'image/png' });
    try {
      c.openPayment('DEPOSIT');
      c.payment.amount = 100000;
      const [first, second] = [c.chooseProof(file('cu.png')), c.chooseProof(file('moi.png'))];
      c.submitAction();
      expect(api.recordPayment).not.toHaveBeenCalled();
      turns[1](photo);
      await second;
      turns[0](photo);
      await first;
      expect([c.proofFileName(), c.paymentProof()!.size, c.proofError()]).toEqual(['moi.jpg', 10, '']);
      expect(api.readBillAmount).toHaveBeenCalledExactlyOnceWith(c.paymentProof());
      const late = c.chooseProof(file('huy.png'));
      c.chooseProof(null);
      turns[2](photo);
      await late;
      expect(c.paymentProof()).toBeNull();
      expect(api.readBillAmount).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      f.destroy();
    }
  });
  describe('the amount read from the receipt', () => {
    const READ: BillAmount = { status: 'READ', amount: 250000 };
    async function open(kind: 'DEPOSIT' | 'REFUND' = 'DEPOSIT') {
      const t = await setup();
      t.c.order.set({ ...detail, totals: { ...detail.totals, paidAmount: 500000 } });
      t.c.openPayment(kind);
      await settle(t.f);
      const find = <T extends HTMLElement>(selector: string) => t.f.nativeElement.querySelector('#payment-dialog ' + selector) as T;
      const amount = () => find<HTMLInputElement>('input[name=amount]');
      const type = async (value: string) => {
        expect(amount().readOnly).toBe(false);
        amount().value = value;
        amount().dispatchEvent(new Event('input'));
        await settle(t.f);
      };
      const choose = async (file: File | null) => {
        await t.c.chooseProof(file);
        await settle(t.f);
      };
      return {
        ...t,
        find,
        amount,
        type,
        choose,
        /** The amount opens only once a receipt was read, so a number of the owner's own follows one that could not be. */
        typeByHand: async (value: string) => {
          t.api.readBillAmount.mockReturnValueOnce(of({ status: 'UNREADABLE' }));
          await choose(png());
          await type(value);
        },
        tag: () => text(find('.payment-amount .prefilled-tag')),
        status: () => text(find('#bill-status')),
        noProof: async () => {
          find('input[name=noProof]').click();
          await settle(t.f);
        },
      };
    }

    it('fills the amount and saves it with the receipt', async () => {
      const { f, c, api, amount, tag, status, find, choose } = await open();
      api.readBillAmount.mockReturnValue(of(READ));
      document.body.append(f.nativeElement);
      amount().focus();
      const file = png();
      await choose(file);
      expect(document.activeElement).toBe(amount());
      expect([amount().value, tag(), status()]).toEqual(['250.000', 'Nhập sẵn', '']);
      expect(find('.payment-amount').classList).toContain('prefilled');
      const described = amount().getAttribute('aria-describedby')!.split(' ');
      expect(described.map((id) => text(find('#' + id)))).toContain('Nhập sẵn');
      buttonNamed(f, 'Xác nhận')!.click();
      const [, body, proof] = api.recordPayment.mock.calls[0] as any[];
      expect(body).toMatchObject({ transactionType: 'DEPOSIT', amount: 250000 });
      expect(proof).toBe(file);
      f.nativeElement.remove();
    });
    it('drops the tag when the owner edits the number', async () => {
      const { c, api, amount, tag, find, type, choose } = await open();
      api.readBillAmount.mockReturnValue(of(READ));
      await choose(png());
      await type('260.000');
      expect([amount().value, tag(), c.payment.amount]).toEqual(['260.000', '', 260000]);
      expect(find('.payment-amount').classList).not.toContain('prefilled');
      await choose(null);
      expect(amount().value).toBe('260.000');
    });
    it('clears a number from the receipt when the receipt changes or goes away', async () => {
      const { f, c, api, amount, tag, find, choose, noProof } = await open();
      api.readBillAmount.mockReturnValue(of(READ));
      await choose(png());
      const next = new Subject<BillAmount>();
      api.readBillAmount.mockReturnValue(next);
      await choose(png());
      expect([amount().value, tag(), c.payment.amount]).toEqual(['', '', null]);
      next.next({ status: 'READ', amount: 90000 });
      await settle(f);
      expect([amount().value, tag()]).toEqual(['90.000', 'Nhập sẵn']);
      find('app-file-upload .clear-btn').click();
      await settle(f);
      expect([amount().value, tag()]).toEqual(['', '']);
      api.readBillAmount.mockReturnValue(of(READ));
      await choose(png());
      await noProof();
      expect([amount().value, tag(), find('#bill-status')]).toEqual(['', '', null]);
      expect(amount().hasAttribute('aria-describedby')).toBe(false);
    });
    it('reads the shown receipt again when "không có ảnh" is unticked', async () => {
      const { api, c, amount, choose, noProof } = await open();
      api.readBillAmount.mockReturnValue(of(READ));
      const file = png();
      await choose(file);
      await noProof();
      expect(api.readBillAmount).toHaveBeenCalledOnce();
      await noProof();
      expect(c.paymentProof()).toBe(file);
      expect(api.readBillAmount.mock.calls).toEqual([[file], [file]]);
      expect(amount().value).toBe('250.000');
    });
    it('does not send a receipt that is ready only after "không có ảnh" was ticked or the form was closed', async () => {
      const { f, c, api, noProof } = await open();
      const chosen = c.chooseProof(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'bill'));
      await noProof();
      await chosen;
      expect(api.readBillAmount).not.toHaveBeenCalled();
      await noProof();
      expect(api.readBillAmount).toHaveBeenCalledOnce();
      const late = c.chooseProof(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'bill'));
      c.panel.set('');
      f.detectChanges();
      await late;
      expect(api.readBillAmount).toHaveBeenCalledOnce();
      expect(c.paymentProof()).toBeNull();
    });
    it('offers the number beside a different one that was typed', async () => {
      const { f, api, amount, tag, status, typeByHand, choose } = await open();
      api.readBillAmount.mockReturnValue(of(READ));
      await typeByHand('25.000');
      await choose(png());
      expect([amount().value, tag(), status()]).toEqual(['25.000', '', 'Bill ghi 250.000đ Dùng số này']);
      const use = buttonNamed(f, 'Dùng số này')!;
      expect(use.type).toBe('button');
      document.body.append(f.nativeElement);
      // Opening the form puts the focus in the amount by itself; that must be over first.
      await new Promise((r) => setTimeout(r, 0));
      use.focus();
      expect(document.activeElement).toBe(use);
      use.click();
      await settle(f);
      expect([amount().value, tag(), status()]).toEqual(['250.000', 'Nhập sẵn', '']);
      expect(document.activeElement).toBe(amount());
      f.nativeElement.remove();
    });
    it('keeps text that is no amount yet, and warns again about a digit too many', async () => {
      const { f, c, api, amount, tag, status, type, typeByHand, choose } = await open();
      api.readBillAmount.mockReturnValue(of(READ));
      await typeByHand('300,000');
      expect(c.payment.amount).toBeNull();
      await choose(png());
      expect([amount().value, tag(), status()]).toEqual(['300,000', '', 'Bill ghi 250.000đ Dùng số này']);
      await type('250.000');
      expect(status()).toBe('');
      await type('2.500.000');
      expect(status()).toBe('Bill ghi 250.000đ Dùng số này');
      await type('2.500.000đ');
      buttonNamed(f, 'Dùng số này')!.click();
      await settle(f);
      expect([amount().value, tag(), c.payment.amount]).toEqual(['250.000', 'Nhập sẵn', 250000]);
    });
    it('says that it is reading, or why it could not', async () => {
      const { f, api, find, status, choose } = await open();
      expect(find('#bill-status').getAttribute('aria-live')).toBe('polite');
      expect(status()).toBe('');
      for (const [answer, line] of [
        ['UNREADABLE', 'Không đọc được số tiền, bạn nhập tay nhé.'],
        ['UNAVAILABLE', 'Không đọc được số tiền, bạn nhập tay nhé.'],
        ['LIMIT', 'Đã hết lượt đọc bill, bạn nhập tay nhé.'],
        ['OFF', ''],
      ] as const) {
        const reading = new Subject<BillAmount>();
        api.readBillAmount.mockReturnValue(reading);
        await choose(png());
        expect(status()).toBe('Đang đọc số tiền từ bill…');
        reading.next({ status: answer });
        await settle(f);
        expect(status()).toBe(line);
        expect(find('#bill-status').classList.contains('failed')).toBe(line !== '');
      }
      api.readBillAmount.mockReturnValue(throwError(() => ({ status: 500 })));
      await choose(png());
      expect(status()).toBe('Không đọc được số tiền, bạn nhập tay nhé.');
    });
    it('fills a refund the same way and still asks to confirm it', async () => {
      const { c, api, amount, tag, choose } = await open('REFUND');
      api.readBillAmount.mockReturnValue(of(READ));
      await choose(png());
      expect([amount().value, tag()]).toEqual(['250.000', 'Nhập sẵn']);
      c.submitAction();
      expect(api.recordPayment).not.toHaveBeenCalled();
      c.actualConfirmed = true;
      c.submitAction();
      expect((api.recordPayment.mock.calls[0] as any[])[1]).toMatchObject({ transactionType: 'REFUND', amount: 250000 });
    });
    it('keeps the amount locked until a receipt was read, whatever came of it', async () => {
      const { f, api, amount, find, choose, noProof } = await open();
      const locked = () => [amount().readOnly, amount().placeholder];
      document.body.append(f.nativeElement);
      await new Promise((r) => setTimeout(r, 0));
      amount().focus();
      expect(locked()).toEqual([true, 'Thêm ảnh bill trước']);
      let reading = new Subject<BillAmount>();
      const next = async () => {
        reading = new Subject<BillAmount>();
        api.readBillAmount.mockReturnValue(reading);
        await choose(png());
        expect(locked()).toEqual([true, '']);
      };
      for (const answer of [READ, { status: 'UNREADABLE' }, { status: 'LIMIT' }, { status: 'UNAVAILABLE' }, { status: 'OFF' }] as BillAmount[]) {
        await next();
        reading.next(answer);
        await settle(f);
        expect(locked()).toEqual([false, '']);
      }
      await next();
      reading.error({ status: 0 });
      await settle(f);
      expect(locked()).toEqual([false, '']);
      expect([amount().disabled, document.activeElement === amount()]).toEqual([false, true]);
      find('app-file-upload .clear-btn').click();
      await settle(f);
      expect(locked()).toEqual([true, 'Thêm ảnh bill trước']);
      await noProof();
      expect(locked()).toEqual([false, '']);
      await noProof();
      expect(locked()).toEqual([true, 'Thêm ảnh bill trước']);
      await choose(new File(['x'], 'bill.pdf', { type: 'application/pdf' }));
      expect(locked()).toEqual([true, 'Thêm ảnh bill trước']);
      f.nativeElement.remove();
    });
    it('says that it is reading from the moment a receipt is chosen, not only once it is compressed', async () => {
      const { f, c, api, amount, status, noProof } = await open();
      api.readBillAmount.mockReturnValue(new Subject<BillAmount>());
      const chosen = c.chooseProof(png());
      f.detectChanges();
      expect(api.readBillAmount).not.toHaveBeenCalled();
      expect([amount().readOnly, amount().placeholder, status()]).toEqual([true, '', 'Đang đọc số tiền từ bill…']);
      await noProof();
      expect(amount().readOnly).toBe(false);
      await chosen;
      await settle(f);
      expect(amount().readOnly).toBe(false);
      expect(api.readBillAmount).not.toHaveBeenCalled();
    });
    it('lets the owner save while the receipt is read, and drops the late answer', async () => {
      const { f, c, api, amount, status, typeByHand, choose } = await open();
      const reading = new Subject<BillAmount>();
      api.readBillAmount.mockReturnValue(reading);
      const saving = new Subject<any>();
      api.recordPayment.mockReturnValue(saving);
      await typeByHand('100.000');
      await choose(png());
      expect(reading.observed).toBe(true);
      buttonNamed(f, 'Xác nhận')!.click();
      await settle(f);
      expect((api.recordPayment.mock.calls[0] as any[])[1]).toMatchObject({ amount: 100000 });
      expect(reading.observed).toBe(false);
      expect([amount().value, status()]).toEqual(['100.000', '']);
      saving.error({ status: 0 });
      await settle(f);
      expect(c.payment.amount).toBe(100000);
    });
    it('drops an answer that comes after the form was closed', async () => {
      const { f, c, api, amount, status, choose } = await open();
      const reading = new Subject<BillAmount>();
      api.readBillAmount.mockReturnValue(reading);
      await choose(png());
      expect(reading.observed).toBe(true);
      vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
      await c.closePanel();
      await settle(f);
      expect(reading.observed).toBe(false);
      c.openPayment('DEPOSIT');
      await settle(f);
      expect([amount().value, status()]).toEqual(['', '']);
    });
    it('stops reading when the page goes away', async () => {
      const { f, api, choose } = await open();
      const reading = new Subject<BillAmount>();
      api.readBillAmount.mockReturnValue(reading);
      await choose(png());
      expect(reading.observed).toBe(true);
      f.destroy();
      expect(reading.observed).toBe(false);
    });
    it('does not send a receipt that is ready only after the page went away', async () => {
      const { f, c, api } = await open();
      const late = c.chooseProof(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'bill'));
      f.destroy();
      await late;
      expect(api.readBillAmount).not.toHaveBeenCalled();
      expect(c.paymentProof()).toBeNull();
    });
  });
  it('titles the refund form and still asks to confirm the actual refund', async () => {
    const { f, c, api } = await setup();
    c.order.set({ ...detail, totals: { ...detail.totals, paidAmount: 5000 } });
    c.openPayment('REFUND');
    f.detectChanges();
    expect(f.nativeElement.querySelector('#payment-dialog h2').textContent.trim()).toBe('Hoàn tiền');
    c.payment.amount = 5000;
    await c.chooseProof(png());
    c.submitAction();
    expect(api.recordPayment).not.toHaveBeenCalled();
    c.actualConfirmed = true;
    c.submitAction();
    expect((api.recordPayment.mock.calls[0] as any[])[1]).toMatchObject({ transactionType: 'REFUND', actualConfirmed: true });
  });
  it('keeps amount, note and receipt and resends the same request after a network failure', async () => {
    const { c, api } = await setup();
    api.recordPayment.mockReturnValueOnce(throwError(() => ({ status: 0 })) as any);
    c.openPayment('DEPOSIT');
    const file = png();
    c.payment.amount = 100000;
    await c.chooseProof(file);
    c.submitAction();
    expect(c.pending()).toBeTruthy();
    c.retry();
    const [first, second] = api.recordPayment.mock.calls as any[];
    expect(second[1]).toEqual(first[1]);
    expect(second[2]).toBe(file);
    expect(c.payment.amount).toBe(100000);
  });
  it('shows receipt thumbnails without a payment method and opens the large image', async () => {
    const { f, c } = await setup();
    const base = { amount: 1000, occurredAt: '2026-11-20T01:00:00Z', createdBy: '1', note: null, voidedAt: null, voidReason: null };
    c.order.set({ ...detail, payments: [
      { ...base, id: '9', transactionType: 'DEPOSIT', hasProof: true },
      { ...base, id: '10', transactionType: 'REFUND', hasProof: false },
    ] });
    f.detectChanges();
    const ledger = f.nativeElement.querySelector('table.ledger') as HTMLElement;
    expect(ledger.textContent).not.toContain('BANK_TRANSFER');
    expect(ledger.textContent).toContain('Không có ảnh');
    const thumb = ledger.querySelector('button.proof-thumb img') as HTMLImageElement;
    expect(thumb.getAttribute('src')).toBe('/proof/1/9');
    (thumb.parentElement as HTMLButtonElement).click();
    f.detectChanges();
    expect(c.viewing()?.id).toBe('9');
    expect(f.nativeElement.querySelector('#proof-viewer img').getAttribute('src')).toBe('/proof/1/9');
  });
  it('offers a one-step return only for completed orders and no resend actions', async () => {
    const { f, c, api } = await setup();
    for (const status of ['DRAFT', 'KEEPING', 'READY_TO_SHIP', 'COMPLETED', 'CANCELLED']) {
      c.order.set({ ...detail, status });
      f.detectChanges();
      const text = f.nativeElement.textContent;
      expect(!!buttonNamed(f, 'Hoàn đơn'), status).toBe(status === 'COMPLETED');
      expect(c.menu().some((a) => a.key === 'cancel'), status).toBe(['DRAFT', 'KEEPING', 'READY_TO_SHIP'].includes(status));
      for (const gone of ['không thành công', 'Không thành công', 'gửi lại', 'Gửi lại'])
        expect(text.includes(gone), status + gone).toBe(false);
    }
    const item = { id: '5', sourceType: 'CATALOG', titleSnapshot: 'Sách', unitPriceVnd: 1, quantity: 1 };
    c.order.set({ ...detail, status: 'COMPLETED', items: [item] });
    f.detectChanges();
    buttonNamed(f, 'Hoàn đơn')!.click();
    f.detectChanges();
    expect(f.nativeElement.querySelector('#action-title').textContent.trim()).toBe('Hoàn đơn & nhập lại tồn');
    c.actionReason = 'Khách không nhận';
    c.actualConfirmed = true;
    c.returns[0].quantityReceived = 1;
    c.returns[0].quantityRestocked = 1;
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    await c.submitAction();
    expect(api.command.mock.calls.at(-1)![1]).toBe('return');
    vi.restoreAllMocks();
  });
  it('labels ready orders as being packed', async () => {
    const { STATUS_LABELS } = await import('../order-models');
    expect(STATUS_LABELS.READY_TO_SHIP).toBe('Đang đóng gói');
    expect(Object.values(STATUS_LABELS)).not.toContain('Chờ giao');
  });
  it('summarises the finished keep of handed-over orders only', async () => {
    const { f, c } = await setup();
    const line = () => f.nativeElement.querySelector('.keep-summary')?.textContent.trim().replace(/\s+/g, ' ');
    const shipments = [
      { id: '1', state: 'HANDED_OVER', shippingSnapshot: {}, handedOverAt: '2026-11-03T18:00:00Z' },
      { id: '2', state: 'FAILED', shippingSnapshot: {}, handedOverAt: null },
      { id: '3', state: 'HANDED_OVER', shippingSnapshot: {}, handedOverAt: '2026-11-20T01:00:00Z' },
    ];
    for (const status of ['COMPLETED']) {
      c.order.set({ ...detail, status, shipments });
      f.detectChanges();
      expect(line(), status).toBe('Đã keep 01/11/2026 → bàn giao 04/11/2026 (hạn 15/11/2026)');
    }
    for (const patch of [
      { status: 'KEEPING' },
      { status: 'READY_TO_SHIP' },
      { status: 'CANCELLED' },
      { status: 'COMPLETED', keepStartedAt: null, keepUntil: null },
    ]) {
      c.order.set({ ...detail, shipments, ...patch });
      f.detectChanges();
      expect(line(), JSON.stringify(patch)).toBeUndefined();
    }
  });
  const book = { id: '1', sourceType: 'MANUAL', titleSnapshot: 'Sách thử', unitPriceVnd: 75000, quantity: 2, unitWeightGrams: 250, coverUrl: null };
  const billable = (patch: object = {}) => ({
    ...detail,
    items: [book],
    totalQuantity: 2,
    recipientName: 'Reader',
    recipientPhone: '0901234567',
    shippingAddress: 'Số 1 đường thử',
    shippingFee: null,
    codAmount: 0,
    customerPhoneSnapshot: '0909999999',
    totals: { ...detail.totals, goodsTotal: 150000, subtotal: 150000, totalBookWeightGrams: 500 },
    ...patch,
  });
  async function settle(f: any) {
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
  }
  const text = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  it('shows a chip with the combo code that opens the combo in a new tab', async () => {
    const { f, c } = await setup();
    const line = { sourceType: 'CATALOG', bookCodeSnapshot: 'MM-000001', unitPriceVnd: 1000, quantity: 1, unitWeightGrams: 100, soldOn: '2026-12-17' };
    c.order.set(billable({ status: 'DRAFT', items: [{ ...line, id: '1', titleSnapshot: 'Alone' }, { ...line, id: '2', titleSnapshot: 'Boxed', comboId: '9', comboCode: 'CB-000001' }] }));
    await settle(f);
    const chips = [...f.nativeElement.querySelectorAll('tr[data-item] a.combo-chip')] as HTMLAnchorElement[];
    expect(chips.map((a) => text(a))).toEqual(['CB-000001']);
    expect(chips[0].getAttribute('href')).toBe('/admin/combo/9');
    expect(chips[0].target).toBe('_blank');
    expect(chips[0].closest('tr')!.dataset['item']).toBe('2');
  });
  describe('adding a combo', () => {
    const body = { comboId: '3', items: [{ bookCopyId: '1', unitPriceVnd: 50000, unitWeightGrams: 100 }], soldOn: '2026-12-19', lotLabel: 'Lô 1' };
    const refusal = (error: string, fieldErrors: object = {}) => throwError(() => ({ status: 409, error: { error, fieldErrors } }));
    it('sends the combo with the order version and one request id', async () => {
      const { c, api } = await setup();
      const form = c.itemForm()!;
      form.open(c.order()!);
      c.comboSaved(body);
      expect(api.addCombo).toHaveBeenCalledExactlyOnceWith('1', { ...body, version: 3, requestId: expect.any(String) });
    });
    it('retries a lost answer with exactly the same body', async () => {
      const { c, api } = await setup();
      api.addCombo.mockReturnValueOnce(throwError(() => ({ status: 0 })));
      c.itemForm()!.open(c.order()!);
      c.comboSaved(body);
      expect(c.pending()?.kind).toBe('comboAdd');
      c.retry();
      expect(api.addCombo).toHaveBeenCalledTimes(2);
      expect(api.addCombo.mock.calls[1]).toEqual(api.addCombo.mock.calls[0]);
      expect(api.addCombo.mock.calls[1][1].requestId).toBeTruthy();
      expect(api.addItem).not.toHaveBeenCalled();
    });
    it('closes the box and says it was saved', async () => {
      const { c } = await setup();
      const toast = vi.spyOn(TestBed.inject(Toast), 'show');
      c.itemForm()!.open(c.order()!);
      c.comboSaved(body);
      expect(toast).toHaveBeenCalledWith('Đã lưu thao tác.');
      expect(c.itemForm()!.visible()).toBe(false);
    });
    it('asks to pick the combo again when it changed, keeping the box, lot and date', async () => {
      const { c, api } = await setup();
      api.addCombo.mockReturnValue(refusal('combo_changed'));
      const form = c.itemForm()!;
      form.open(c.order()!);
      const again = vi.spyOn(form, 'comboRefused');
      c.comboSaved(body);
      expect(form.error()).toBe('Combo vừa được sửa. Chọn lại combo.');
      expect(again).toHaveBeenCalledOnce();
      expect(form.visible()).toBe(true);
      expect(form.locked()).toBe(false);
      expect(c.pending()).toBeNull();
    });
    it('hands the books the server refused to the form', async () => {
      const { c, api } = await setup();
      const fieldErrors = { 'items[1].bookCopyId': ['MM-000002 đã hết.'] };
      api.addCombo.mockReturnValue(refusal('stock_conflict', fieldErrors));
      const form = c.itemForm()!;
      form.open(c.order()!);
      c.comboSaved(body);
      expect(form.fieldErrors()).toEqual(fieldErrors);
    });
    it('has the form read the combo stock again after a stock refusal', async () => {
      const { c, api } = await setup();
      const form = c.itemForm()!;
      form.open(c.order()!);
      const reread = vi.spyOn(form, 'comboStockChanged');
      for (const error of ['stock_conflict', 'stock_changed', 'combo_changed']) {
        api.addCombo.mockReturnValueOnce(refusal(error));
        c.comboSaved(body);
      }
      expect(reread).toHaveBeenCalledTimes(2);
      expect(form.visible()).toBe(true);
    });
  });
  it('marks the draft books that are out of stock', async () => {
    const { f, c } = await setup();
    const line = { sourceType: 'CATALOG', bookCodeSnapshot: 'MM-000001', unitPriceVnd: 1000, quantity: 1, unitWeightGrams: 100, soldOn: '2026-12-17' };
    c.order.set(billable({ status: 'DRAFT', items: [{ ...line, id: '1', titleSnapshot: 'Held', stockShort: false }, { ...line, id: '2', titleSnapshot: 'Gone', stockShort: true }] }));
    await settle(f);
    const rows = [...f.nativeElement.querySelectorAll('tr[data-item]')] as HTMLElement[];
    expect(rows.map((r) => text(r.querySelector('.sold-out')))).toEqual(['', 'Thiếu tồn']);
  });
  it('names the short books in the keep dialog', async () => {
    const { f, c } = await setup();
    const line = { sourceType: 'CATALOG', unitPriceVnd: 1000, quantity: 1, unitWeightGrams: 100, soldOn: '2026-12-17' };
    const held = { ...line, id: '1', bookCodeSnapshot: 'MM-000001', titleSnapshot: 'Held', stockShort: false };
    const gone = { ...line, id: '2', bookCodeSnapshot: 'MM-000002', titleSnapshot: 'Gone', stockShort: true };
    c.order.set(billable({ status: 'DRAFT', items: [held, gone] }));
    c.panel.set('keep');
    await settle(f);
    expect(text(f.nativeElement.querySelector('.keep-short'))).toBe('Thiếu tồn: Gone (MM-000002). Bỏ khỏi đơn hoặc tăng tồn thì mới keep được.');
    expect(text(f.nativeElement.querySelector('.inline-form'))).not.toContain('Sách đã được trừ tồn');
    c.order.set(billable({ status: 'DRAFT', items: [held] }));
    await settle(f);
    expect(f.nativeElement.querySelector('.keep-short')).toBeNull();
    expect(text(f.nativeElement.querySelector('.inline-form'))).toContain('Sách đã được trừ tồn từ lúc thêm vào đơn.');
  });
  it('puts one main action in the header and the rest behind the menu', async () => {
    const { f, c } = await setup();
    for (const [patch, primary] of [
      [{ status: 'DRAFT', fulfillmentType: 'KEEP' }, 'Bắt đầu keep'],
      [{ status: 'READY_TO_SHIP', shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }] }, 'Đã bàn giao vận chuyển'],
      [{ status: 'COMPLETED' }, 'Hoàn đơn'],
    ] as const) {
      c.order.set(billable(patch));
      await settle(f);
      expect(f.nativeElement.querySelector('.page-head .primary').textContent.trim(), primary).toBe(primary);
    }
    c.order.set(billable({ status: 'DRAFT' }));
    await settle(f);
    f.nativeElement.querySelector('.actions-menu-toggle').click();
    f.detectChanges();
    expect(f.nativeElement.querySelector('.actions-menu-toggle').getAttribute('aria-label')).toBe('Thao tác DH-000001');
    (Array.from(f.nativeElement.querySelectorAll('[role="menuitem"]')) as HTMLButtonElement[]).find((b) => b.textContent!.trim() === 'Hủy đơn')!.click();
    f.detectChanges();
    expect(c.panel()).toBe('cancel');
    expect(buttonNamed(f, 'Sửa thông tin bill')).toBeUndefined();
    expect(buttonNamed(f, 'Xem bill gửi khách')).toBeUndefined();
  });
  it('links website book titles to the book page in a new tab, outside books stay text', async () => {
    const { f, c } = await setup();
    const web = { ...book, id: '2', sourceType: 'CATALOG', bookCopyId: '6', bookCodeSnapshot: 'MM-000006', titleSnapshot: 'Book A' };
    const check = () => {
      const links = Array.from(f.nativeElement.querySelectorAll('.item-table tbody a')) as HTMLAnchorElement[];
      expect(links.map((a) => [text(a), a.getAttribute('href'), a.target, a.rel])).toEqual([['Book A', '/admin/sach/6', '_blank', 'noopener']]);
      expect(f.nativeElement.querySelector('.item-table tbody').textContent).toContain('Sách thử');
    };
    c.order.set(billable({ status: 'COMPLETED', items: [{ ...book, bookCopyId: null }, web] }));
    await settle(f);
    check();
    c.correctionRows.set(c.order()!.items.map((view: any) => ({ key: view.id, original: view, line: null, view })));
    await settle(f);
    check();
  });
  it('links J&T tracking codes to the public lookup page with only the last 4 phone digits', async () => {
    const { f, c } = await setup();
    const shipment = { id: '1', attemptNo: 1, state: 'HANDED_OVER', trackingCode: '842800765741', shippingSnapshot: { recipientPhone: '0901 239 876' }, handedOverAt: '2026-12-14T09:00:00Z' };
    const links = () => Array.from(f.nativeElement.querySelectorAll('a.tracking-link')) as HTMLAnchorElement[];
    const show = async (patch: object) => {
      c.order.set(billable({ status: 'COMPLETED', shipments: [shipment], trackingCode: '842800765741', ...patch }));
      await settle(f);
    };
    await show({ shippingProvider: 'JNT' });
    expect(links().map((a) => [a.firstChild!.textContent!.trim(), a.getAttribute('href'), a.target, a.rel])).toEqual(
      Array(2).fill(['842800765741', 'https://jtexpress.vn/vi/tracking?type=track&billcode=842800765741&cellphone=9876', '_blank', 'noopener noreferrer']),
    );
    await show({ shippingProvider: 'JNT', shipments: [{ ...shipment, shippingSnapshot: {} }] });
    expect(links()[0].getAttribute('href')).toMatch(/&cellphone=4567$/);
    await show({ shippingProvider: 'JNT', shipments: [], recipientPhone: null });
    expect(links()[0].getAttribute('href')).toMatch(/billcode=842800765741$/);
    for (const patch of [{ shippingProvider: 'SPX' }, { shippingProvider: 'PICKUP' }, { shippingProvider: 'JNT', trackingCode: null }]) {
      await show(patch);
      expect(links().length, JSON.stringify(patch)).toBe(0);
    }
    await show({ shippingProvider: 'SPX' });
    expect(f.nativeElement.textContent).toContain('842800765741');
  });
  it('copies the J&T code before opening the J&T order list', async () => {
    const { f, c } = await setup();
    const steps: string[] = [];
    const writeText = vi.fn(async (code: string) => void steps.push('copy ' + code));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const tab = { opener: window } as any;
    const open = vi.spyOn(window, 'open').mockImplementation((url) => (steps.push('open ' + url), tab));
    const toast = vi.spyOn(TestBed.inject(Toast), 'show');
    try {
      c.order.set(billable({ status: 'COMPLETED', shippingProvider: 'JNT', trackingCode: '842800765741' }));
      await settle(f);
      const button = () => f.nativeElement.querySelector('.jnt-open') as HTMLButtonElement | null;
      button()!.click();
      await settle(f);
      expect(steps).toEqual(['copy 842800765741', 'open https://khachhang.jtexpress.vn/orderTable']);
      expect(tab.opener).toBeNull();
      expect(toast).toHaveBeenLastCalledWith('Đã chép mã 842800765741.');
      writeText.mockRejectedValueOnce(new Error('denied'));
      open.mockReturnValueOnce(null);
      await c.openJnt('842800765741');
      expect(toast.mock.lastCall![0]).toContain('Chưa chép được mã 842800765741');
      expect(toast.mock.lastCall![0]).toContain('chặn tab J&T');
      c.order.set(billable({ status: 'COMPLETED', shippingProvider: 'SPX', trackingCode: 'SPXVN0001' }));
      await settle(f);
      expect(button()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
  it('lists books with lot and sale date first, the count beside Thêm sách and book money in the summary', async () => {
    const { f, c } = await setup();
    c.order.set(
      billable({
        status: 'DRAFT',
        items: [
          { ...book, lotLabel: 'Lô Mỹ 11', soldOn: '2026-11-27' },
          { ...book, id: '2', sourceType: 'CATALOG', bookCodeSnapshot: 'MM-000002', lotLabel: null, soldOn: '2026-11-28' },
        ],
      }),
    );
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(Array.from(el.querySelectorAll('.item-table thead th'), text).slice(0, 5)).toEqual(['', 'Lô hàng', 'Ngày bán', 'Ảnh bìa', 'Sách / nguồn']);
    const rows = Array.from(el.querySelectorAll('.item-table tbody tr'), (r) => Array.from(r.children, text).slice(1, 3));
    expect(rows).toEqual([['Lô Mỹ 11', '27/11/2026'], ['—', '28/11/2026']]);
    expect(text(el.querySelector('#items-title')!.parentElement)).toMatch(/Sách trong đơn 2 quyển · 500 g Đối chiếu sách \(0\/2\) ＋ Thêm sách/);
    const basics = Array.from(el.querySelectorAll('.basics > div'), text);
    expect(basics.at(-1)).toBe('Tiền sách150.000đ');
    expect(el.querySelector('.item-scroll')).not.toBeNull();
    expect(el.querySelector('#order-detail-panel')!.classList).toContain('tab-sheet');
  });
  it('labelsFlashSaleItems', async () => {
    const { f, c } = await setup();
    c.order.set(billable({ status: 'DRAFT', items: [
      { ...book, flashSaleCampaignId: 'c1', flashSaleCampaignName: 'Sale 12.12' },
      { ...book, id: '2', flashSaleCampaignId: null, flashSaleCampaignName: null },
    ] }));
    await settle(f);
    const tags = (f.nativeElement as HTMLElement).querySelectorAll('.item-table .flash-tag');
    expect(tags.length).toBe(1);
    expect(text(tags[0])).toBe('Flash Sale');
    expect(tags[0].getAttribute('title')).toBe('Sale 12.12');
  });
  describe('packing from the header', () => {
    const pack = (f: any) => buttonNamed(f, 'Chuyển sang đóng gói')!;
    const dialog = (f: any) => f.nativeElement.querySelector('#pack-dialog') as HTMLElement | null;
    const timer = () => new Promise((r) => setTimeout(r, 5));
    it('confirms what the bill form holds, then packs and stays on the tab', async () => {
      const { f, c, api } = await setup();
      c.order.set(billable({ shippingFee: 30000 }));
      await settle(f);
      await timer();
      c.shippingForm()!.model.recipientName = 'Typed, not saved';
      c.shippingForm()!.emitChange();
      pack(f).click();
      await settle(f);
      expect(api.command).not.toHaveBeenCalled();
      expect(text(dialog(f))).toContain('Typed, not saved');
      expect(text(dialog(f))).toContain('Phí ship30.000đCOD180.000đCân nặng1.500 g');
      expect(text(dialog(f))).toContain('Đã đối chiếu 0/1 dòng sách');
      buttonNamed(f, 'Quay lại')!.click();
      await settle(f);
      expect(dialog(f)).toBeNull();
      pack(f).click();
      await settle(f);
      buttonNamed(f, 'Xác nhận đóng gói')!.click();
      await settle(f);
      expect(api.command).toHaveBeenCalledExactlyOnceWith('1', 'finalize', expect.objectContaining({ recipientName: 'Typed, not saved', codAmount: 180000, codConfirmed: true }));
      expect(dialog(f)).toBeNull();
      expect(c.tab()).toBe('detail');
    });
    it('asks only for the contact when the customer collects', async () => {
      const { f, c } = await setup();
      c.order.set(billable({ shippingProvider: 'PICKUP', shippingFee: 0 }));
      await settle(f);
      pack(f).click();
      await settle(f);
      expect(text(dialog(f))).toContain('Khách tự lấy');
      expect(text(dialog(f))).not.toMatch(/COD|Phí ship|Cân nặng|Địa chỉ/);
    });
    it('opens the bill on the first gap instead of confirming', async () => {
      const { f, c } = await setup();
      c.order.set(billable({ shippingAddress: null, shippingFee: 30000 }));
      await settle(f);
      await timer();
      pack(f).click();
      await settle(f);
      expect(dialog(f)).toBeNull();
      expect(c.tab()).toBe('bill');
      expect(TestBed.inject(Toast).items()).toMatchObject([{ text: 'Còn thiếu để đóng gói: địa chỉ', tone: 'error' }]);
    });
    it('waits for the J&T fee before showing the numbers', async () => {
      const { f, c, api } = await setup();
      const quote = new Subject<any>();
      api.shippingQuote.mockReturnValue(quote);
      c.order.set(billable());
      await settle(f);
      await timer();
      pack(f).click();
      await settle(f);
      expect(dialog(f)).toBeNull();
      expect(c.tab()).toBe('detail');
      quote.next({ actualFee: 22000, insuranceFee: 162, jntTotal: 22162, shopExtra: 0, customerFeeSuggestion: 25000, codSuggestion: 152838, codShortfall: null });
      await settle(f);
      expect(text(dialog(f))).toContain('Phí ship25.000đCOD152.838đ');
    });
    it('shows the bill when packing is refused', async () => {
      const { f, c, api } = await setup();
      c.order.set(billable({ shippingFee: 30000 }));
      await settle(f);
      await timer();
      api.command.mockReturnValueOnce(throwError(() => ({ status: 409, error: { error: 'version_conflict' } })) as any);
      pack(f).click();
      await settle(f);
      buttonNamed(f, 'Xác nhận đóng gói')!.click();
      await settle(f);
      expect(c.tab()).toBe('bill');
      expect(text(f.nativeElement.querySelector('#order-bill-panel'))).toContain('Tải lại dữ liệu đơn');
    });
  });
  it('offers packing in the header while the order is open', async () => {
    const { f, c } = await setup();
    c.order.set(billable());
    await settle(f);
    expect(c.tab()).toBe('detail');
    for (const patch of [
      { status: 'DRAFT' },
      { status: 'KEEPING' },
    ]) {
      c.order.set(billable(patch));
      await settle(f);
      expect(text(f.nativeElement.querySelector('.head-actions')), patch.status).toContain('Chuyển sang đóng gói');
    }
    for (const patch of [
      { status: 'READY_TO_SHIP', shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }] },
      { status: 'COMPLETED', shippingFee: 30000 },
      { status: 'CANCELLED', returns: [{ id: '1' }], shippingFee: 30000 },
    ]) {
      c.order.set(billable(patch));
      await settle(f);
      expect(text(f.nativeElement.querySelector('.head-actions')), patch.status).not.toContain('Chuyển sang đóng gói');
      expect(f.nativeElement.querySelector('#order-bill-tab')).not.toBeNull();
    }
    TestBed.resetTestingModule();
    expect((await setup('1', { tab: 'total' })).c.tab()).toBe('bill');
  });
  it('lets the bill follow the form and keeps typing across tabs', async () => {
    const { f, c } = await setup();
    c.order.set(billable());
    c.selectTab('bill');
    await settle(f);
    const fee = f.nativeElement.querySelector('input[name=fee]') as HTMLInputElement;
    fee.value = '30000';
    fee.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(f);
    const bill = () =>
      Array.from(f.nativeElement.querySelectorAll('.bill header > *, .bill-totals > *') as NodeListOf<Element>, (row) =>
        row.children.length ? Array.from(row.children, text).join(' ') : text(row),
      ).join(' | ');
    expect(bill()).toContain('Tổng tiền 180.000đ');
    const bill1 = f.nativeElement.querySelector('.bill') as HTMLElement;
    expect((bill1.querySelector('input[name=phone]') as HTMLInputElement).value).toBe('0901234567');
    expect(bill1.querySelector('input[name=fee]')).not.toBeNull();
    expect(bill1.querySelector('input[name=weight]')).toBeNull();
    expect(f.nativeElement.querySelector('.internal input[name=weight]')).not.toBeNull();
    expect(text(f.nativeElement.querySelector('.unsaved'))).toContain('Chưa lưu');
    c.selectTab('detail');
    await settle(f);
    c.selectTab('bill');
    await settle(f);
    expect(c.shippingForm()!.model.shippingFee).toBe(30000);
    expect(bill()).toContain('Tổng tiền 180.000đ');
  });
  it('saves a draft bill without moving to packing and syncs the detail tab', async () => {
    const { f, c, api } = await setup();
    c.order.set(billable({ status: 'KEEPING' }));
    c.selectTab('bill');
    await settle(f);
    c.shippingForm()!.model.shippingFee = 25000;
    c.shippingForm()!.emitChange();
    await settle(f);
    api.command.mockReturnValueOnce(of({ id: '1', version: 4, status: 'KEEPING' }));
    api.detail.mockReturnValue(
      of(
        billable({
          status: 'KEEPING',
          version: 4,
          shippingFee: 25000,
          shippingProvider: 'JNT',
          customerPaymentMode: 'RECIPIENT',
          codAmount: 175000,
          parcelWeightGrams: 1500,
          parcelWeightOverridden: true,
          totals: { ...billable().totals, orderTotal: 175000, balance: 175000, provisional: false },
        }),
      ),
    );
    buttonNamed(f, 'Lưu bill')!.click();
    await settle(f);
    const [, action, body] = api.command.mock.calls.at(-1)! as any[];
    expect(action).toBe('bill');
    expect(body).toMatchObject({ shippingFee: 25000, version: 3 });
    expect(c.order()!.status).toBe('KEEPING');
    expect(c.shippingForm()!.dirty()).toBe(false);
    c.selectTab('detail');
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(text(el.querySelector('.payment-card .money-lines .total'))).toContain('Tổng');
    expect(text(el.querySelector('.payment-card .money-lines .total'))).toContain('175.000');
    expect(text(el.querySelector('.delivery-card'))).toContain('Đã lưu bill · chưa đóng gói');
    expect(text(el.querySelector('.delivery-card'))).toContain('Mở tab Xuất bill →');
  });
  it('saves the bill from the tab and stays there with the saved values', async () => {
    const { f, c, api } = await setup();
    c.order.set(billable());
    c.selectTab('bill');
    await settle(f);
    c.shippingForm()!.model.shippingFee = 30000;
    c.shippingForm()!.suggestCod();
    api.command.mockReturnValueOnce(of({ id: '1', version: 4, status: 'READY_TO_SHIP' }));
    api.detail.mockReturnValue(of(billable({ status: 'READY_TO_SHIP', version: 4, shippingFee: 30000, shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }] })));
    c.shippingForm()!.submit();
    await settle(f);
    const [, action, body] = api.command.mock.calls.at(-1)! as any[];
    expect(action).toBe('finalize');
    expect(body).toMatchObject({ shippingFee: 30000, recipientPhone: '0901234567', version: 3 });
    expect(c.tab()).toBe('bill');
    expect(c.shippingForm()!.mode).toBe('shipping');
    expect(c.shippingForm()!.dirty()).toBe(false);
    expect(f.nativeElement.querySelector('.unsaved')).toBeNull();
  });
  it('explains when there is no bill to make and only shows a finished one', async () => {
    const { f, c } = await setup();
    c.selectTab('bill');
    c.order.set(billable({ items: [] }));
    await settle(f);
    expect(text(f.nativeElement.querySelector('#order-bill-panel'))).toContain('Đơn chưa có sách.');
    c.order.set(billable({ status: 'CANCELLED' }));
    await settle(f);
    expect(text(f.nativeElement.querySelector('#order-bill-panel'))).toContain('Đơn đã hủy, không xuất bill.');
    expect(f.nativeElement.querySelector('.head-actions').textContent).not.toContain('Chuyển sang đóng gói');
    c.order.set(billable({ status: 'COMPLETED', shippingFee: 30000 }));
    await settle(f);
    expect(f.nativeElement.querySelector('#order-bill-panel fieldset').disabled).toBe(true);
    expect(buttonNamed(f, 'Lưu bill')).toBeUndefined();
  });
  it('asks before a header action drops unsaved bill edits', async () => {
    const packing = { status: 'READY_TO_SHIP', shippingFee: 30000, shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }] };
    const { f, c } = await setup();
    c.order.set(billable(packing));
    c.selectTab('bill');
    await settle(f);
    c.shippingForm()!.model.codAmount = 12345;
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    c.selectTab('detail');
    await c.runHeaderAction('ship');
    expect(ask).toHaveBeenCalledWith(discard('Bill có thay đổi chưa lưu. Tiếp tục sẽ bỏ các thay đổi này.'));
    expect(c.panel()).toBe('');
    expect(c.tab()).toBe('bill');
    expect(c.shippingForm()!.model.codAmount).toBe(12345);
    ask.mockResolvedValue(true);
    await c.runHeaderAction('ship');
    expect(c.panel()).toBe('ship');
    vi.restoreAllMocks();
  });
  it('shows J&T fees and copy buttons from the packed shipment snapshot', async () => {
    const { f, c } = await setup();
    const snap = { recipientName: 'Reader', recipientPhone: '0901', shippingAddress: 'A', shippingProvider: 'JNT', customerPaymentMode: 'RECIPIENT', shippingFee: 38000, parcelWeightGrams: 5747, codAmount: 384476, declaredValue: 485000, jntActualFee: 38000, jntInsuranceFee: 524, jntTotalFee: 38524 };
    c.order.set(billable({ status: 'READY_TO_SHIP', shippingProvider: 'JNT', shippingFee: 38000, shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: snap, handedOverAt: null }] }));
    await settle(f);
    const card = f.nativeElement.querySelector('.delivery-card');
    const rows = [...card.querySelectorAll('.facts > div')].map((d: Element) => [...d.children].map((x) => text(x)).join(' '));
    expect(rows).toEqual(expect.arrayContaining(['Ship thực tế 38.000đ', 'Phí khai giá 524đ', 'Tổng ship J&T 38.524đ', 'Ship khách chịu 38.000đ', 'Tiệm chịu thêm 524đ']));
    expect(rows.find((r) => r.startsWith('COD nhập J&T'))).toContain('384.476đ');
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    (card.querySelector('[aria-label="Sao chép COD 384476"]') as HTMLButtonElement).click();
    await settle(f);
    expect(writeText).toHaveBeenCalledWith('384476');
    expect(TestBed.inject(Toast).message()).toBe('Đã sao chép COD.');
    writeText.mockRejectedValueOnce(new Error('denied'));
    (card.querySelector('[aria-label="Sao chép khai giá 485000"]') as HTMLButtonElement).click();
    await settle(f);
    expect(TestBed.inject(Toast).message()).toBe('Chưa sao chép được khai giá, hãy chép tay.');
  });
  describe('copying the recipient', () => {
    const recipient = { shippingProvider: 'JNT', shippingFee: 30000, recipientName: ' Yến Nhi ', recipientPhone: '0985642424', shippingAddress: '12 Lý Thường Kiệt,\nPhường 7\n\nQuận 10 ' };
    const copyButton = (f: any) =>
      f.nativeElement.querySelector('.delivery-card .copy-recipient') as HTMLButtonElement | null;
    const clipboard = () => {
      const writeText = vi.fn(() => Promise.resolve());
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      return writeText;
    };
    it('puts name, phone and address of the saved bill on one line', async () => {
      const { f, c } = await setup();
      const writeText = clipboard();
      c.order.set(billable(recipient));
      await settle(f);
      copyButton(f)!.click();
      await settle(f);
      expect(writeText).toHaveBeenCalledExactlyOnceWith('Yến Nhi, 0985642424, 12 Lý Thường Kiệt, Phường 7, Quận 10');
      expect(TestBed.inject(Toast).message()).toBe('Đã sao chép thông tin người nhận.');
    });
    it('takes the packed shipment over the order', async () => {
      const { f, c } = await setup();
      const writeText = clipboard();
      const shippingSnapshot = { ...recipient, recipientName: 'Người nhận kiện', recipientPhone: '0901', shippingAddress: 'Hà Nội' };
      c.order.set(billable({ ...recipient, status: 'READY_TO_SHIP', shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot, handedOverAt: null }] }));
      await settle(f);
      copyButton(f)!.click();
      await settle(f);
      expect(writeText).toHaveBeenCalledExactlyOnceWith('Người nhận kiện, 0901, Hà Nội');
    });
    it('leaves out what is missing and the address of a pickup', async () => {
      const { f, c } = await setup();
      const writeText = clipboard();
      c.order.set(billable({ ...recipient, shippingProvider: 'PICKUP', shippingFee: 0, recipientPhone: null }));
      await settle(f);
      copyButton(f)!.click();
      await settle(f);
      expect(writeText).toHaveBeenCalledExactlyOnceWith('Yến Nhi');
    });
    it('has no button before a bill is saved', async () => {
      const { f, c } = await setup();
      c.order.set(billable({ shippingFee: null }));
      await settle(f);
      expect(f.nativeElement.querySelector('.delivery-card').textContent).toContain('Chưa chốt bill');
      expect(copyButton(f)).toBeNull();
    });
  });
  it('hides J&T fees for bills saved before they existed', async () => {
    const { f, c } = await setup();
    const snap = { shippingProvider: 'JNT', customerPaymentMode: 'RECIPIENT', shippingFee: 30000, codAmount: 120000, declaredValue: 150000 };
    c.order.set(billable({ status: 'READY_TO_SHIP', shippingProvider: 'JNT', shippingFee: 30000, shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: snap, handedOverAt: null }] }));
    await settle(f);
    const card = text(f.nativeElement.querySelector('.delivery-card'));
    expect(card).not.toContain('Tổng ship J&T');
    expect(card).toContain('COD 120.000đ');
    expect(card).not.toContain('COD nhập J&T');
  });
  it('asks the backend for J&T fees of a saved draft bill', async () => {
    const { f, c, api } = await setup();
    api.shippingQuote.mockReturnValue(of({ actualFee: 20000, insuranceFee: 162, jntTotal: 20162, shopExtra: -9838, customerFeeSuggestion: 20000, codSuggestion: 129838, codShortfall: 0 }));
    c.order.set(billable({ shippingProvider: 'JNT', shippingFee: 30000, parcelWeightGrams: 1200, customerPaymentMode: 'RECIPIENT', codAmount: 129838, recipientName: 'Reader' }));
    await settle(f);
    expect(c.billDraftSaved()).toBe(true);
    expect(api.shippingQuote).toHaveBeenCalledWith('1', expect.objectContaining({ weightGrams: 1200, shippingFee: 30000 }));
    const rows = [...f.nativeElement.querySelectorAll('.delivery-card .facts > div')].map((d: Element) => [...d.children].map((x) => text(x)).join(' '));
    expect(rows).toContain('Tổng ship J&T 20.162đ');
    expect(rows).toContain('Tiệm chịu thêm -9.838đ tiệm có lời');
  });
  it('hands a pickup over without a tracking code once paid', async () => {
    const { f, c, api } = await setup();
    c.order.set(billable({ status: 'READY_TO_SHIP', shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }], shippingProvider: 'PICKUP', shippingFee: 0, totals: { ...billable().totals, orderTotal: 150000, paidAmount: 150000, balance: 0 } }));
    await settle(f);
    expect(text(f.nativeElement.querySelector('.head-actions'))).toContain('Khách đã lấy hàng');
    expect(text(f.nativeElement.querySelector('.basics'))).toContain('Khách tự lấy');
    c.runHeaderAction('ship');
    f.detectChanges();
    expect(f.nativeElement.querySelector('input[name=tracking]')).toBeNull();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    await c.submitAction();
    expect((api.command.mock.calls.at(-1) as any[]).slice(1, 3)).toEqual(['ship', expect.not.objectContaining({ trackingCode: expect.anything() })]);
    vi.restoreAllMocks();
  });
  it('hands over only after the question is answered, and not when the order went away meanwhile', async () => {
    const { f, c, api, params } = await setup();
    c.order.set(billable({ status: 'READY_TO_SHIP', shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }], shippingFee: 30000, shippingProvider: 'JNT' }));
    await settle(f);
    const question = () => document.querySelector<HTMLDialogElement>('dialog.confirm')!;
    const ship = () => {
      c.openPanel('ship');
      c.trackingCode = '842800765741';
      return c.submitAction();
    };
    let sent = ship();
    expect(text(question())).toContain('Đã bàn giao kiện hàng cho đơn vị vận chuyển?');
    expect(question().classList.contains('danger')).toBe(false);
    question().querySelector<HTMLButtonElement>('.confirm-no')!.click();
    await sent;
    expect(api.command).not.toHaveBeenCalled();

    sent = ship();
    params.next(convertToParamMap({ id: '2' }));
    question().querySelector<HTMLButtonElement>('.confirm-yes')!.click();
    await sent;
    expect(api.command).not.toHaveBeenCalled();
  });
  it('switches between J&T and Shopee Express at handover, not to pickup', async () => {
    const { f, c, api } = await setup();
    c.order.set(billable({ status: 'READY_TO_SHIP', shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }], shippingFee: 30000, shippingProvider: 'JNT' }));
    await settle(f);
    c.runHeaderAction('ship');
    await settle(f);
    const carriers = Array.from(f.nativeElement.querySelectorAll('.inline-form input[name=shipCarrier]') as NodeListOf<HTMLInputElement>);
    expect(carriers.map((r) => [text(r.closest('label')), r.disabled, r.checked])).toEqual([
      ['J&T Express', false, true],
      ['Shopee Express', false, false],
      ['Khách tự lấy', true, false],
    ]);
    c.shipCarrier = 'SPX';
    c.trackingCode = 'spxvn0001';
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    await c.submitAction();
    expect((api.command.mock.calls.at(-1) as any[]).slice(1, 3)).toEqual(['ship', expect.objectContaining({ trackingCode: 'spxvn0001', shippingProvider: 'SPX' })]);
    vi.restoreAllMocks();
  });
  it('opens header actions without asking while the bill has no edits', async () => {
    const { f, c } = await setup();
    c.order.set(billable({ status: 'DRAFT' }));
    await settle(f);
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask');
    c.runHeaderAction('cancel');
    expect(ask).not.toHaveBeenCalled();
    expect(c.panel()).toBe('cancel');
    vi.restoreAllMocks();
  });
  it('keeps typed bill text when a deposit reloads the order, and asks to recheck', async () => {
    const { f, c, api } = await setup();
    c.order.set(billable());
    c.selectTab('bill');
    await settle(f);
    c.shippingForm()!.model.recipientName = 'Typed name';
    api.detail.mockReturnValue(of(billable({ version: 4, totals: { ...billable().totals, paidAmount: 100000 } })));
    c.openPayment('DEPOSIT');
    c.payment.amount = 100000;
    await c.chooseProof(new File([new Uint8Array([137, 80, 78, 71])], 'bill.png', { type: 'image/png' }));
    c.submitAction();
    await settle(f);
    expect(c.order()!.version).toBe(4);
    expect(c.shippingForm()!.model.recipientName).toBe('Typed name');
    expect(c.shippingForm()!.reviewRequired).toBe(true);
    expect(c.shippingForm()!.dirty()).toBe(true);
  });
  it('reloads saved bill values after a confirmed command', async () => {
    const { f, c, api } = await setup();
    c.order.set(billable());
    c.selectTab('bill');
    await settle(f);
    c.shippingForm()!.model.recipientName = 'Typed name';
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    api.detail.mockReturnValue(of(billable({ version: 4 })));
    await c.runHeaderAction('cancel');
    c.actionReason = 'Khách hủy';
    c.submitAction();
    await settle(f);
    expect(api.command.mock.calls.at(-1)![1]).toBe('cancel');
    expect(c.order()!.version).toBe(4);
    expect(c.shippingForm()!.model.recipientName).toBe('Reader');
    expect(c.shippingForm()!.dirty()).toBe(false);
    vi.restoreAllMocks();
  });
  it('does not wipe later typing when the reload after a command failed', async () => {
    const { f, c, api } = await setup();
    c.order.set(billable());
    c.selectTab('bill');
    await settle(f);
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    api.detail.mockReturnValueOnce(throwError(() => ({ status: 0 })) as any);
    c.runHeaderAction('extend-keep');
    c.mutate('extend-keep', { keepUntil: '2026-12-01' });
    await settle(f);
    expect(c.error()).toContain('Chưa tải được');
    c.shippingForm()!.model.recipientName = 'Typed later';
    api.detail.mockReturnValue(of(billable({ version: 5 })));
    c.refresh();
    await settle(f);
    expect(c.order()!.version).toBe(5);
    expect(c.shippingForm()!.model.recipientName).toBe('Typed later');
    vi.restoreAllMocks();
  });
  it('keeps the bill form and its typing while the last book is removed and added back', async () => {
    const { f, c } = await setup();
    c.order.set(billable());
    c.selectTab('bill');
    await settle(f);
    c.shippingForm()!.model.recipientName = 'Typed name';
    c.order.set(billable({ items: [], version: 4 }));
    await settle(f);
    expect(text(f.nativeElement.querySelector('#order-bill-panel'))).toContain('Đơn chưa có sách.');
    c.order.set(billable({ version: 5 }));
    await settle(f);
    expect(c.shippingForm()!.model.recipientName).toBe('Typed name');
  });
  it('says when a reopened order gets a new keep deadline', async () => {
    const { f, c } = await setup();
    const text = () => (f.nativeElement.querySelector('.inline-form') as HTMLElement).textContent!.replace(/\s+/g, ' ');
    const at = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
    for (const [until, fresh] of [[at(3), false], [at(-3), true]] as [string, boolean][]) {
      c.order.set({ ...detail, status: 'READY_TO_SHIP', keepStartedAt: at(-20), keepUntil: until } as any);
      c.openPanel('reopen');
      f.detectChanges();
      expect(text().includes('Hạn keep 14 ngày tính từ hôm nay.')).toBe(fresh);
    }
  });
  it('warns that only a parcel still at the shop may be reopened after completion', async () => {
    const { f, c } = await setup();
    const handedOver = { id: '1', attemptNo: 1, state: 'HANDED_OVER', shippingSnapshot: {}, handedOverAt: '2026-11-04T05:00:00Z' };
    const warning = 'Chỉ mở lại khi kiện còn ở tiệm và đã hủy vận đơn J&T.';
    c.order.set(billable({ status: 'COMPLETED', shipments: [handedOver] }));
    c.openPanel('reopen');
    await settle(f);
    expect(text(f.nativeElement)).toContain(warning);
    c.order.set(billable({ status: 'READY_TO_SHIP', shipments: [{ ...handedOver, state: 'PLANNED', handedOverAt: null }] }));
    c.openPanel('reopen');
    await settle(f);
    expect(text(f.nativeElement)).not.toContain(warning);
  });
  it('lets a keep start without an exception once the whole cheaper book total is paid', async () => {
    const { f, c } = await setup();
    const keepDraft = (paidAmount: number) =>
      billable({ status: 'DRAFT', fulfillmentType: 'KEEP', requiredDepositVnd: 100000, totals: { ...detail.totals, goodsTotal: 30000, paidAmount } });
    c.order.set(keepDraft(0));
    c.openPanel('keep');
    await settle(f);
    expect(text(f.nativeElement)).toContain('Cọc yêu cầu 30.000đ');
    expect(f.nativeElement.querySelector('input[name=allow]')).not.toBeNull();
    c.order.set(keepDraft(30000));
    await settle(f);
    expect(f.nativeElement.querySelector('input[name=allow]')).toBeNull();
  });
  it('tells a reopened order that its bill must be exported again', async () => {
    const { f, c } = await setup();
    c.order.set(billable({ shipments: [{ id: '1', state: 'ABORTED', shippingSnapshot: {}, handedOverAt: null }] }));
    await settle(f);
    expect(text(f.nativeElement.querySelector('.delivery-card'))).toContain('Cần xuất lại bill cho đơn này.');
    c.order.set(billable());
    await settle(f);
    expect(text(f.nativeElement.querySelector('.delivery-card'))).toContain('Chưa chốt bill');
  });
  it('drops the cover column when the order has only outside books', async () => {
    const { f, c } = await setup();
    c.order.set(billable({ items: [{ ...book, coverUrl: null }] }));
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    const heads = [...el.querySelectorAll('.item-table th')].map(text);
    expect(heads).not.toContain('Ảnh bìa');
    expect(el.querySelectorAll('.item-table tbody tr:first-child td').length).toBe(heads.length);
    c.itemQuery.set('không có cuốn này');
    await settle(f);
    expect(el.querySelector('.item-table td.empty')!.getAttribute('colspan')).toBe(String(heads.length));
  });
  it('lays the detail out in cards with cover, contact, delivery, payment and timeline', async () => {
    const { f, c } = await setup();
    c.order.set(billable({
      items: [
        { ...book, sourceType: 'CATALOG', coverUrl: '/cover/1' },
        { ...book, id: '2', sourceType: 'CATALOG', coverUrl: null },
        { ...book, id: '3', coverUrl: null },
      ],
      customerChannel: { type: 'TIKTOK', value: 'tt.reader' },
      customerCodeSnapshot: 'KH-000007',
    }));
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.item-table img.cover')!.getAttribute('src')).toBe('/cover/1?size=320&format=webp');
    expect(el.querySelectorAll('.item-table .cover.empty').length).toBe(1);
    expect(el.querySelector('[data-item="3"] .cover')).toBeNull();
    const customer = text(el.querySelector('.customer-card'));
    for (const part of ['Reader', 'KH-000007', '0909999999', 'TikTok · tt.reader']) expect(customer).toContain(part);
    const chip = el.querySelector<HTMLElement>('.customer-card .channel-chip')!;
    expect(chip.closest('.customer-name')).not.toBeNull();
    expect(getComputedStyle(chip).backgroundColor).toBe('rgb(0, 0, 0)');
    expect(el.querySelector('.customer-card dt')).toBeNull();
    expect(text(el.querySelector('.delivery-card'))).toContain('Chưa chốt bill');
    buttonNamed(f, 'Xuất bill →')!.click();
    expect(c.tab()).toBe('bill');
    c.selectTab('detail');
    await settle(f);
    expect(text(el.querySelector('.heading .payment-badge'))).toBe('Chưa cọc');
    expect(el.querySelector('.payment-card .badge')).toBeNull();
    expect(text(el.querySelector('.payment-card .money-lines .total'))).toContain('Tạm tính');
    expect(text(el.querySelector('.payment-card .card-head'))).toContain('Nhận cọc');
    expect(el.querySelector('.payment-card .card-head button.dark')).not.toBeNull();
    expect(text(el.querySelector('.item-table')!.closest('.card')!.querySelector('.card-head'))).toContain('＋ Thêm sách');
    expect(el.querySelector('.add-book')!.classList.contains('dark')).toBe(true);
    expect(text(el.querySelector('.items-total'))).toContain('quyển');
    const basics = text(el.querySelector('.basics'));
    for (const gone of ['Mã đơn', 'Ngày tạo']) expect(basics).not.toContain(gone);
    expect(el.querySelector('table.ledger')!.closest('details')).toBeNull();
    expect(el.querySelector('app-order-timeline')).not.toBeNull();
  });
  it('shows the keep deadline on every order and no order type', async () => {
    const { f, c } = await setup();
    const basics = () => text(f.nativeElement.querySelector('.basics'));
    c.order.set(billable());
    await settle(f);
    expect(basics()).toContain('Hạn keep');
    expect(basics()).not.toContain('Hình thức');
    expect(f.nativeElement.textContent).not.toContain('Giao ngay');
  });
  it('asks to refund what a cancelled order still holds instead of collecting the rest', async () => {
    const { f, c } = await setup();
    const due = () => text(f.nativeElement.querySelector('.money-lines .due'));
    c.order.set(billable({ status: 'CANCELLED', totals: { ...billable().totals, paidAmount: 70000 } }));
    await settle(f);
    expect(due()).toContain('Cần hoàn');
    expect(due()).toContain('70.000');
    c.order.set(billable({ status: 'CANCELLED', totals: { ...billable().totals, paidAmount: 0 } }));
    await settle(f);
    expect(due()).toBe('Không còn giữ tiền');
  });
  it('labels a cancelled order apart from a closed return', async () => {
    const { f, c } = await setup();
    const badge = () => f.nativeElement.querySelector('.heading .badge').textContent.trim();
    c.order.set({ ...detail, status: 'CANCELLED' });
    f.detectChanges();
    expect(badge()).toBe('Đã hủy');
    c.order.set({ ...detail, status: 'CANCELLED', returns: [{ id: '1' }] });
    f.detectChanges();
    expect(badge()).toBe('Đã hoàn đơn');
  });
  it('requires reason before deleting keep item and retains form after validation rejection', async () => {
    const { c, api } = await setup();
    c.remove({ id: '9', titleSnapshot: 'Book', quantity: 2 } as any);
    c.submitAction();
    expect(api.removeItem).not.toHaveBeenCalled();
    c.actionReason = 'Khách đổi ý';
    api.removeItem.mockReturnValue(
      throwError(() => ({ status: 400, error: { error: 'invalid_request' } })) as any,
    );
    c.submitAction();
    expect(api.removeItem.mock.calls[0][2].reason).toBe('Khách đổi ý');
    expect(c.actionReason).toBe('Khách đổi ý');
    expect(c.panel()).toBe('remove');
  });
  it('retries indeterminate write with identical key and body, then reads fresh detail', async () => {
    const { c, api } = await setup();
    api.command.mockReturnValueOnce(throwError(() => ({ status: 0 })) as any);
    c.mutate('keep', { allowInsufficientDeposit: true, reason: 'Exception' });
    expect(c.pending()).toBeTruthy();
    const sent = api.command.mock.calls[0][2];
    c.retry();
    expect(api.command.mock.calls[1][2]).toEqual(sent);
    expect(api.detail).toHaveBeenCalledTimes(2);
    expect(c.order()?.version).toBe(3);
  });
  it('clamps overdue progress and guards pending state', async () => {
    const { c } = await setup();
    expect(c.keepProgress()).toBe(100);
    expect(c.keepText()).toContain('Quá hạn');
    c.pending.set({ kind: 'command', action: 'keep', body: { version: 3, requestId: 'x' } } as any);
    const spy = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    expect(await c.canLeave()).toBe(false);
    spy.mockRestore();
  });
  it('quick-created active customer is selected and archived is rejected', async () => {
    const { c, api } = await setup('');
    c.customerSaved({ id: '7', status: 'ACTIVE', fullName: 'New' } as any);
    expect(c.selectedCustomer()?.id).toBe('7');
    expect(api.list).toHaveBeenCalled();
    c.customerSaved({ id: '8', status: 'ARCHIVED' } as any);
    expect(c.selectedCustomer()?.id).toBe('7');
  });
  it('ignores refresh for a previous routed order and stale overlapping versions', async () => {
    const { c, f, api, params } = await setup();
    const delayed = new Subject<any>();
    api.detail.mockReturnValueOnce(delayed as any);
    c.refresh();
    api.detail.mockReturnValueOnce(of({ ...detail, id: '2', orderCode: 'DH-000002', version: 8 }));
    params.next(convertToParamMap({ id: '2' }));
    f.detectChanges();
    await f.whenStable();
    delayed.next({ ...detail, version: 4 });
    delayed.complete();
    expect(c.order()?.id).toBe('2');
    const older = new Subject<any>(),
      newer = new Subject<any>();
    api.detail.mockReturnValueOnce(older as any).mockReturnValueOnce(newer as any);
    c.refresh();
    c.refresh();
    newer.next({ ...detail, id: '2', version: 10 });
    newer.complete();
    older.next({ ...detail, id: '2', version: 9 });
    older.complete();
    expect(c.order()?.version).toBe(10);
  });
  for (const kind of ['item', 'shipping'] as const)
    it('recovers ' + kind + ' version conflict inside dialog without losing draft', async () => {
      const { c, f, api } = await setup();
      
      if (kind === 'item') {
        c.itemForm()!.open(c.order()!);
        c.itemForm()!.model.unitPriceVnd = 123456;
      } else {
        c.order.set(billable());
        c.selectTab('bill');
        await settle(f);
        c.shippingForm()!.model.recipientName = 'Changed recipient';
        c.shippingForm()!.model.codConfirmed = true;
        c.shippingForm()!.model.parcelWeightConfirmed = true;
      }
      api.command.mockReturnValueOnce(
        throwError(() => ({ status: 409, error: { error: 'version_conflict' } })) as any,
      );
      c.mutate('finalize', {});
      f.detectChanges();
      const button = Array.from(
        f.nativeElement.querySelectorAll(kind === 'item' ? 'dialog button' : '#order-bill-panel button'),
      ) as HTMLButtonElement[];
      const reload = button.find((b) => b.textContent?.trim() === 'Tải lại dữ liệu đơn');
      expect(reload).toBeTruthy();
      api.detail.mockReturnValueOnce(of(kind === 'item' ? { ...detail, version: 4 } : billable({ version: 4 })));
      reload!.click();
      f.detectChanges();
      await f.whenStable();
      expect(c.order()?.version).toBe(4);
      expect(kind === 'item' ? c.itemForm()!.visible() : true).toBe(true);
      if (kind === 'item') expect(c.itemForm()!.model.unitPriceVnd).toBe(123456);
      else {
        expect(c.shippingForm()!.model.recipientName).toBe('Changed recipient');
        expect(c.shippingForm()!.model.codConfirmed).toBe(false);
        expect(c.shippingForm()!.model.parcelWeightConfirmed).toBe(false);
      }
      c.mutate('finalize', {});
      expect(api.command.mock.calls.at(-1)![2].version).toBe(4);
    });
  it('delegates dirty and pending quick-customer navigation protection', async () => {
    const { c } = await setup('');
    const child = c.customerForm()!;
    child.open();
    child.form.controls.fullName.setValue('Unsaved customer');
    child.form.markAsDirty();
    const confirm = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    expect(await c.canLeave()).toBe(false);
    child.busy.set(true);
    expect(await c.canLeave()).toBe(false);
    confirm.mockRestore();
  });
  describe('customer picker', () => {
    const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
    async function picker(id = '', queryParams = {}) {
      const r = await setup(id, queryParams, readers);
      r.f.autoDetectChanges();
      await wait(400);
      const el = r.f.nativeElement as HTMLElement;
      const button = (label: string) =>
        [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(label));
      return { ...r, el, button, settle: () => wait(20) };
    }
    const expectCollapsed = (el: HTMLElement) => {
      expect(el.querySelector('.order-panel input[type=search]')).toBeNull();
      expect(el.querySelector('.catalog-results')).toBeNull();
      expect(el.querySelector('app-pagination')).toBeNull();
      expect(el.querySelector('.order-panel')!.textContent).not.toContain('Thêm khách mới');
      expect(el.querySelector('.picked-customer')!.textContent).toContain('Yến Nhi');
      expect(el.querySelector('.picked-customer')!.textContent).toContain('0985642424');
    };
    it('collapses after choosing in a new order and focuses the change button', async () => {
      const { el, button, settle } = await picker();
      button('KH-000007')!.click();
      await settle();
      expectCollapsed(el);
      expect(document.activeElement).toBe(button('Đổi khách'));
    });
    it('collapses for a quick-created customer', async () => {
      const { c, el, settle } = await picker();
      c.customerForm()!.saved.emit(reader);
      await settle();
      expectCollapsed(el);
    });
    it('collapses for a customer preselected by the link without stealing focus', async () => {
      const { el } = await picker('', { customerId: '7' });
      expectCollapsed(el);
      expect(document.activeElement).toBe(document.body);
    });
    it('reopens with the same query and page but no customer', async () => {
      const { c, el, button, settle } = await picker();
      c.customerQ = 'nhi';
      c.searchCustomers(2);
      await wait(400);
      button('KH-000007')!.click();
      await settle();
      button('Đổi khách')!.click();
      await settle();
      expect([c.selectedCustomer(), c.customerQ, c.customerPageNumber]).toEqual([null, 'nhi', 2]);
      expect(el.querySelector('.catalog-results')!.textContent).toContain('KH-000007');
      expect(document.activeElement?.getAttribute('type')).toBe('search');
      expect(el.textContent).not.toContain('Tạo đơn nháp cho khách');
    });
    it('stays open when the chosen customer is archived', async () => {
      const { c, el, settle } = await picker();
      c.customerSaved({ ...reader, status: 'ARCHIVED' });
      await settle();
      expect(el.querySelector('.picked-customer')).toBeNull();
      expect(el.querySelector('.catalog-results')).not.toBeNull();
    });
    it('drops a late keep lookup after changing customer', async () => {
      const { c, api, settle } = await picker();
      const late = new Subject<any>();
      api.list.mockReturnValueOnce(late as any);
      c.customerSaved(reader);
      c.changeCustomer();
      late.next({ items: [], totalElements: 2, totalPages: 1 });
      await settle();
      expect(c.existingKeeps()).toBeNull();
      late.error(new Error('late'));
      expect(c.keepError()).toBe('');
    });
    it('retries a failed keep lookup beside the collapsed customer', async () => {
      const { c, api, el, button, settle } = await picker();
      api.list.mockReturnValueOnce(throwError(() => new Error('offline')));
      c.customerSaved(reader);
      await settle();
      expect(el.querySelector('[role=alert]')!.textContent).toContain('Chưa kiểm tra được đơn đang keep');
      button('Thử lại')!.click();
      await settle();
      expect(c.keepError()).toBe('');
      expect(c.existingKeeps()).not.toBeNull();
    });
    it('a failed customer list neither blocks nor mislabels the chosen customer', async () => {
      const { c, f, el, button, settle } = await picker();
      c.customerSaved(reader);
      vi.spyOn(TestBed.inject(CustomerApi), 'list').mockReturnValue(throwError(() => new Error('offline')));
      c.searchCustomers();
      await wait(400);
      await settle();
      expect(el.textContent).not.toContain('Chưa tải được khách hàng');
      expect(button('Tạo đơn nháp cho khách')!.disabled).toBe(false);
      button('Đổi khách')!.click();
      await settle();
      expect(el.textContent).toContain('Chưa tải được khách hàng');
      expect(f.componentInstance.selectedCustomer()).toBeNull();
    });
    it('a failed keep lookup still blocks creating the order', async () => {
      const { c, api, button, settle } = await picker();
      api.list.mockReturnValueOnce(throwError(() => new Error('offline')));
      c.customerSaved(reader);
      await settle();
      expect(button('Tạo đơn nháp cho khách')!.disabled).toBe(true);
      c.create();
      expect(api.create).not.toHaveBeenCalled();
    });
    async function editing() {
      const r = await picker('1');
      r.c.order.set({ ...detail, status: 'DRAFT' });
      r.c.openPanel('edit');
      await r.settle();
      const type = async () => {
        const input = r.el.querySelector('input[name=customerQ]') as HTMLInputElement;
        input.value = 'nhi';
        input.dispatchEvent(new Event('input'));
        await wait(400);
      };
      return { ...r, type };
    }
    it('collapses the draft edit picker and can keep the current customer', async () => {
      const { c, el, button, settle, type } = await editing();
      expect(el.querySelector('.catalog-results')).toBeNull();
      await type();
      button('KH-000007')!.click();
      await settle();
      expect(el.querySelector('input[name=customerQ]')).toBeNull();
      expect(el.querySelector('.catalog-results')).toBeNull();
      expect(el.querySelector('.picked-customer')!.textContent).toContain('Yến Nhi');
      button('Đổi khách')!.click();
      await settle();
      expect((el.querySelector('input[name=customerQ]') as HTMLInputElement).value).toBe('nhi');
      button('KH-000007')!.click();
      await settle();
      button('Giữ khách hiện tại')!.click();
      await settle();
      expect([c.selectedCustomer(), c.customerQ]).toEqual([null, '']);
      expect(el.querySelector('.catalog-results')).toBeNull();
    });
    it('forgets an unsaved customer when the edit panel closes or reopens', async () => {
      const { c, button, settle, type } = await editing();
      const confirm = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
      await type();
      button('KH-000007')!.click();
      await settle();
      await c.closePanel();
      expect([c.selectedCustomer(), c.customerQ]).toEqual([null, '']);
      c.selectedCustomer.set(reader);
      c.openPanel('edit');
      expect(c.selectedCustomer()).toBeNull();
      confirm.mockRestore();
    });
  });

  describe('book checks', () => {
    const at = '2026-12-10T03:00:00Z';
    const twoItems = (over: object = {}, first: object = {}, second: object = {}) =>
      billable({
        status: 'KEEPING',
        items: [
          { ...billable().items[0], id: 'i1', titleSnapshot: 'French', quantity: 1, checkedAt: null, ...first },
          { ...billable().items[0], id: 'i2', titleSnapshot: 'Queen Elizabeth', quantity: 1, checkedAt: null, ...second },
        ],
        ...over,
      });
    const planned = { status: 'READY_TO_SHIP', shipments: [{ id: '1', state: 'PLANNED', shippingSnapshot: {}, handedOverAt: null }] };
    const parts = (f: any) => {
      const el = f.nativeElement as HTMLElement;
      return {
        el,
        button: () => el.querySelector('button.check-books') as HTMLButtonElement | null,
        row: (id: string) => el.querySelector(`tr[data-item="${id}"]`) as HTMLTableRowElement,
        checked: (id: string) => el.querySelector(`tr[data-item="${id}"]`)!.classList.contains('checked'),
      };
    };

    it('ticks rows only in check mode, saving each tick on the server', async () => {
      const { f, c, api } = await setup();
      c.order.set(twoItems({}, { checkedAt: at }));
      await settle(f);
      const p = parts(f);
      expect(text(p.button()!)).toBe('Đối chiếu sách (1/2)');
      expect(p.checked('i1')).toBe(true);
      p.row('i2').click();
      expect(api.checkItem).not.toHaveBeenCalled();

      p.button()!.click();
      await settle(f);
      expect(p.el.querySelectorAll('.item-table button')).toHaveLength(0);
      p.row('i2').click();
      p.row('i1').click();
      await settle(f);
      expect(api.checkItem.mock.calls).toEqual([
        ['1', 'i2', 3, true],
        ['1', 'i1', 3, false],
      ]);
      expect([p.checked('i1'), p.checked('i2')]).toEqual([false, true]);
      expect(text(p.button()!)).toBe('Đang đối chiếu (1/2)');

      p.button()!.click();
      await settle(f);
      expect(p.el.querySelectorAll('.item-table button').length).toBe(4);
      // A reload shows what the server holds.
      c.order.set(twoItems({ version: 4 }, { checkedAt: at }, { checkedAt: at }));
      await settle(f);
      expect(text(p.button()!)).toBe('Đối chiếu sách (2/2) ✓');
    });

    it('sends ticks one after another so the last click wins', async () => {
      const { f, c, api } = await setup();
      const first = new Subject<void>();
      api.checkItem.mockReturnValueOnce(first);
      c.order.set(twoItems());
      await settle(f);
      c.checkingBooks.set(true);
      c.toggleItemCheck(c.order()!.items[0]);
      c.toggleItemCheck(c.order()!.items[0]);
      expect(api.checkItem).toHaveBeenCalledTimes(1);
      first.next();
      first.complete();
      expect(api.checkItem.mock.calls.at(-1)).toEqual(['1', 'i1', 3, false]);
      await settle(f);
      expect(parts(f).checked('i1')).toBe(false);
    });

    it('takes the tick back and reloads when the server refuses it', async () => {
      const { f, c, api } = await setup();
      c.order.set(twoItems());
      await settle(f);
      api.checkItem.mockReturnValueOnce(throwError(() => ({ status: 409, error: { error: 'version_conflict' } })));
      api.detail.mockReturnValue(of(twoItems({ version: 4 })));
      c.toggleItemCheck(c.order()!.items[0]);
      await settle(f);
      expect(parts(f).checked('i1')).toBe(false);
      expect(c.order()!.version).toBe(4);
      expect(TestBed.inject(Toast).message()).toContain('Chưa lưu được đối chiếu');
    });

    describe('the message when every book is checked', () => {
      const done = 'Đã đối chiếu đủ 2/2 dòng sách.';
      const open = async (first: object = {}, second: object = {}) => {
        const page = await setup();
        page.c.order.set(twoItems({}, first, second));
        await settle(page.f);
        page.c.checkingBooks.set(true);
        const said = vi.spyOn(TestBed.inject(Toast), 'show');
        return { ...page, said, tick: (i: number) => page.c.toggleItemCheck(page.c.order()!.items[i]) };
      };
      it('waits until the server saved every tick, then keeps check mode on', async () => {
        const { c, api, said, tick } = await open();
        const saves = [new Subject<void>(), new Subject<void>()];
        saves.forEach((s) => api.checkItem.mockReturnValueOnce(s));
        const saved = (s: Subject<void>) => (s.next(), s.complete());
        tick(0);
        tick(1);
        saved(saves[0]);
        expect(said).not.toHaveBeenCalled();
        saved(saves[1]);
        expect(said.mock.calls).toEqual([[done]]);
        expect(c.checkingBooks()).toBe(true);
      });
      it('says nothing for an order opened with every book checked, only for a line ticked again', async () => {
        const { said, tick } = await open({ checkedAt: at }, { checkedAt: at });
        expect(said).not.toHaveBeenCalled();
        tick(1);
        expect(said).not.toHaveBeenCalled();
        tick(1);
        expect(said.mock.calls).toEqual([[done]]);
      });
      it('says nothing when the last tick was not saved', async () => {
        const { api, said, tick } = await open({ checkedAt: at });
        api.checkItem.mockReturnValueOnce(throwError(() => ({ status: 409, error: { error: 'version_conflict' } })));
        api.detail.mockReturnValue(of(twoItems({ version: 4 }, { checkedAt: at })));
        tick(1);
        expect(said.mock.calls.flat()).not.toContain(done);
      });
    });

    it('does not disturb what is typed in the bill', async () => {
      const { f, c } = await setup();
      c.order.set(twoItems());
      await settle(f);
      c.shippingForm()!.model.recipientName = 'Typed name';
      c.toggleItemCheck(c.order()!.items[0]);
      await settle(f);
      expect(c.shippingForm()!.model.recipientName).toBe('Typed name');
      expect(c.shippingForm()!.reviewRequired).toBe(false);
    });

    it('packs without checks, then keeps hand-over locked until every book is checked', async () => {
      const { f, c } = await setup();
      c.order.set(twoItems());
      c.selectTab('bill');
      await settle(f);
      c.shippingForm()!.model.shippingFee = 25000;
      c.shippingForm()!.emitChange();
      await settle(f);
      expect(buttonNamed(f, 'Chuyển sang đóng gói')!.disabled).toBe(false);

      c.order.set(twoItems({ ...planned, version: 4 }, { checkedAt: at }));
      await settle(f);
      const p = parts(f);
      const ship = () => buttonNamed(f, 'Đã bàn giao vận chuyển')!;
      expect(ship().disabled).toBe(true);
      expect(text(p.el.querySelector('.check-gate')!)).toContain('Đã đối chiếu 1/2');
      expect(buttonNamed(f, '＋ Thêm sách')).toBeUndefined();

      (p.el.querySelector('.check-gate button') as HTMLButtonElement).click();
      await settle(f);
      expect(c.tab()).toBe('detail');
      expect(c.checkingBooks()).toBe(true);
      p.row('i2').click();
      await settle(f);
      expect(p.el.querySelector('.check-gate')).toBeNull();
      expect(ship().disabled).toBe(false);
    });

    it('has nothing to check once the order is finished', async () => {
      const { f, c, api } = await setup();
      for (const status of ['COMPLETED', 'CANCELLED']) {
        c.order.set(twoItems({ status }, { checkedAt: at }));
        await settle(f);
        expect(parts(f).button(), status).toBeNull();
        expect(parts(f).checked('i1'), status).toBe(false);
        c.toggleItemCheck(c.order()!.items[0]);
      }
      expect(api.checkItem).not.toHaveBeenCalled();
    });
  });
  it('shows a dismissible non-blocking duplicate phone notice when mutation returns matches and sends syncCustomerProfile on edit', async () => {
    const { f, c, api } = await setup();
    c.order.set({
      ...detail,
      status: 'DRAFT',
      recipientName: 'Hương Thi',
      recipientPhone: '0986942756',
      shippingAddress: 'Old Addr',
      customerProfile: { fullName: 'Hương Thi', phone: '0986942756', defaultAddress: 'Old Addr' },
    });
    f.detectChanges();
    c.openPanel('edit');
    await settle(f);
    const addr = f.nativeElement.querySelector('textarea[name=address]') as HTMLTextAreaElement;
    addr.value = 'New Addr';
    addr.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(f);
    const box = f.nativeElement.querySelector('input[name=editSyncCustomerProfile]') as HTMLInputElement;
    expect(box).not.toBeNull();
    expect(box.checked).toBe(false);
    box.click();
    await settle(f);
    expect(c.edit.syncCustomerProfile).toBe(true);
    (api as any).update = vi.fn(() =>
      of({
        id: '1',
        orderCode: 'DH-000001',
        version: 4,
        status: 'DRAFT',
        duplicatePhoneMatches: [{ id: '9', customerCode: 'KH-000009', fullName: 'Khách Trùng' }],
      }),
    );
    c.submitAction();
    await f.whenStable();
    f.detectChanges();
    expect((api as any).update).toHaveBeenCalledWith(
      '1',
      expect.objectContaining({ syncCustomerProfile: true }),
    );
    const banner = f.nativeElement.querySelector('.duplicate-phone-warning') as HTMLElement;
    expect(banner).not.toBeNull();
    expect(banner.textContent).toContain('Khách Trùng (KH-000009)');
    (banner.querySelector('button') as HTMLButtonElement).click();
    f.detectChanges();
    expect(f.nativeElement.querySelector('.duplicate-phone-warning')).toBeNull();
  });

  describe('searching the books of an order', () => {
    const line = (id: string, titleSnapshot: string, over: any = {}) => ({
      id, sourceType: 'MANUAL', bookCopyId: null, bookCodeSnapshot: null, titleSnapshot, unitPriceVnd: 10000, quantity: 1, unitWeightGrams: 100, soldOn: '2026-12-01', lotLabel: null, categoryCode: null, addedAt: '2026-12-01T00:00:00Z', ...over,
    });
    const three = { ...detail, totalQuantity: 3, items: [line('a', 'Đàn kiến'), line('b', 'Tabby'), line('c', 'Willbee')], totals: { ...detail.totals, goodsTotal: 30000, totalBookWeightGrams: 300 } };
    const open = async (order: any = three) => {
      const t = await setup();
      t.c.order.set(order);
      t.f.detectChanges();
      const el = t.f.nativeElement as HTMLElement;
      const box = () => el.querySelector<HTMLInputElement>('input[name=itemSearch]');
      const type = (value: string) => {
        box()!.value = value;
        box()!.dispatchEvent(new Event('input'));
        t.f.detectChanges();
      };
      const shown = () => [...el.querySelectorAll('.item-table tr[data-item]')].map((r) => r.getAttribute('data-item'));
      return { ...t, el, box, type, shown };
    };
    it('shows only matching lines and keeps the totals of the whole order', async () => {
      const { el, type, shown } = await open();
      const totals = el.querySelector('.items-total')!.textContent;
      expect(el.querySelector('.item-search [aria-live=polite]')!.textContent!.trim()).toBe('');
      type('dan');
      expect(shown()).toEqual(['a']);
      expect(el.querySelector('.item-search [aria-live=polite]')!.textContent!.trim()).toBe('1/3 dòng');
      expect(el.querySelector('.items-total')!.textContent).toBe(totals);
    });
    it('says when nothing matches and clears from the button or Escape', async () => {
      const { f, el, box, type, shown } = await open();
      type('zzz');
      expect(shown()).toEqual([]);
      expect(el.querySelector('.item-table')!.textContent).toContain('Không có sách khớp');
      buttonNamed(f, 'Xóa tìm')!.click();
      f.detectChanges();
      expect(shown()).toEqual(['a', 'b', 'c']);
      expect(box()!.value).toBe('');
      type('tabby');
      box()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      f.detectChanges();
      expect(shown()).toEqual(['a', 'b', 'c']);
    });
    it('ticks the row that is shown while checking books', async () => {
      const { f, c, el, api, type } = await open();
      c.toggleCheckMode();
      type('willbee');
      (el.querySelector('tr[data-item]') as HTMLElement).click();
      f.detectChanges();
      expect(api.checkItem).toHaveBeenCalledWith('1', 'c', 3, true);
    });
    it('filters the lines of a correction', async () => {
      const { f, c, type, shown } = await open({ ...three, status: 'COMPLETED' });
      c.startCorrection();
      type('tabby');
      expect(shown()).toEqual(['b']);
      buttonNamed(f, 'Xóa')!.click();
      expect(c.correctionChanges()).toEqual([{ op: 'REMOVE', itemId: 'b' }]);
    });
    it('clears the search when the line just saved would be hidden', async () => {
      const { f, c, api, type } = await open();
      const added = { ...three, version: 4, items: [...three.items, line('d', 'New book')] };
      api.detail.mockReturnValue(of(added));
      type('tabby');
      c.itemForm()!.open(c.order()!);
      c.itemSaved({} as any);
      f.detectChanges();
      expect(c.itemQuery()).toBe('');
      expect(c.flashed()).toBe('d');
      api.detail.mockReturnValue(of({ ...added, version: 5, items: [...added.items, line('e', 'New tabby')] }));
      type('tabby');
      c.itemForm()!.open(c.order()!);
      c.itemSaved({} as any);
      f.detectChanges();
      expect(c.flashed()).toBe('e');
      expect(c.itemQuery()).toBe('tabby');
    });
    it('clears the search when a staged correction line would be hidden', async () => {
      const { c, type } = await open({ ...three, status: 'COMPLETED' });
      c.startCorrection();
      type('tabby');
      const form = c.itemForm()!;
      form.open(c.order()!, null, c.correctionRows());
      vi.spyOn(form, 'preview').mockReturnValue({ titleSnapshot: 'Book C' } as any);
      c.itemSaved({ sourceType: 'MANUAL', title: 'Book C', unitPriceVnd: 1, quantity: 1, unitWeightGrams: 1 } as any);
      expect(c.itemQuery()).toBe('');
    });
    it('keeps the search on a reload, drops it for another order and hides it without books', async () => {
      const { f, c, box, type, params, api } = await open();
      type('tabby');
      c.order.set({ ...three, version: 4 } as any);
      f.detectChanges();
      expect(box()!.value).toBe('tabby');
      api.detail.mockReturnValue(of({ ...three, id: '2' }));
      params.next(convertToParamMap({ id: '2' }));
      f.detectChanges();
      expect(c.itemQuery()).toBe('');
      c.order.set(detail);
      f.detectChanges();
      expect(box()).toBeNull();
    });
  });

  describe('splitting books into a new order', () => {
    const line = (id: string, titleSnapshot: string, over: any = {}) => ({
      id, sourceType: 'MANUAL', bookCopyId: null, bookCodeSnapshot: null, titleSnapshot, unitPriceVnd: 40000, quantity: 1, unitWeightGrams: 227, soldOn: '2026-12-01', lotLabel: null, categoryCode: null, addedAt: '2026-12-01T00:00:00Z', ...over,
    });
    const four = { ...detail, totalQuantity: 4, items: ['Ant', 'Bee', 'Cat', 'Dog'].map((t) => line(t[0].toLowerCase(), t)), totals: { ...detail.totals, goodsTotal: 160000, totalBookWeightGrams: 908 } };
    const open = async (over: any = {}) => {
      const t = await setup();
      const api = t.api as any;
      api.split = vi.fn((..._args: any[]) => of({ id: '1', orderCode: 'DH-000001', version: 4, status: 'KEEPING', createdOrder: { id: '150', orderCode: 'DH-000150' } }));
      t.api.detail.mockReturnValue(of({ ...four, version: 4 }));
      const el = t.f.nativeElement as HTMLElement;
      const settle = async () => {
        t.f.detectChanges();
        await t.f.whenStable();
        t.f.detectChanges();
      };
      t.c.order.set({ ...four, ...over });
      await settle();
      const boxes = () => [...el.querySelectorAll<HTMLInputElement>('.item-table tbody input[type=checkbox]')];
      const all = () => el.querySelector<HTMLInputElement>('.item-table thead input[type=checkbox]');
      const pick = async (...titles: string[]) => {
        for (const title of titles) el.querySelector<HTMLInputElement>(`input[aria-label="Chọn ${title}"]`)!.click();
        await settle();
      };
      const bar = () => el.querySelector('.split-bar')?.textContent!.replace(/\s+/g, ' ').trim();
      const dialog = () => el.querySelector('app-order-split-dialog');
      const confirm = async () => {
        (dialog()!.querySelector('button.primary') as HTMLButtonElement).click();
        await settle();
      };
      const openDialog = async () => {
        buttonNamed(t.f, 'Tách đơn')!.click();
        await settle();
      };
      return { ...t, api, el, settle, boxes, all, pick, bar, dialog, confirm, openDialog };
    };
    it('offers tickboxes only on open orders and not while checking books', async () => {
      const { c, boxes, pick, settle, bar } = await open();
      expect(boxes()).toHaveLength(4);
      await pick('Ant');
      c.toggleCheckMode();
      await settle();
      expect(boxes()).toHaveLength(0);
      c.toggleCheckMode();
      await settle();
      expect(bar()).toBeUndefined();
      for (const [status, count] of [['DRAFT', 4], ['READY_TO_SHIP', 0], ['COMPLETED', 0], ['CANCELLED', 0]] as const) {
        c.order.set({ ...four, status } as any);
        await settle();
        expect(boxes().length, status).toBe(count);
      }
    });
    it('sums the chosen lines and keeps them while searching', async () => {
      const { c, all, pick, bar, settle, openDialog, confirm, api } = await open();
      await pick('Ant', 'Bee');
      expect(all()!.indeterminate).toBe(true);
      c.itemQuery.set('cat');
      await settle();
      expect(all()!.checked).toBe(false);
      all()!.click();
      await settle();
      expect(bar()).toContain('Đã chọn 3 dòng · 120.000đ · 681 g');
      expect(bar()).toContain('(2 dòng đang ẩn)');
      await openDialog();
      await confirm();
      expect(api.split.mock.calls[0][1]).toMatchObject({ version: 3, transferAmount: 0, items: ['a', 'b', 'c'].map((itemId) => ({ itemId, quantity: 1 })) });
    });
    it('says when the weight of a chosen line is missing', async () => {
      const { pick, bar } = await open({ items: [line('a', 'Ant', { unitWeightGrams: null }), line('b', 'Bee')] });
      await pick('Ant');
      expect(bar()).toContain('Chưa đủ trọng lượng');
    });
    it('drops a chosen line that another tab removed', async () => {
      const { c, pick, bar, settle } = await open();
      await pick('Ant', 'Bee');
      c.order.set({ ...four, version: 4, items: four.items.slice(1) } as any);
      await settle();
      expect(bar()).toContain('Đã chọn 1 dòng');
    });
    it('asks to settle an unsaved bill first', async () => {
      const { f, c, pick, openDialog, dialog } = await open();
      await pick('Ant');
      vi.spyOn(c.shippingForm()!, 'dirty').mockReturnValue(true);
      await openDialog();
      expect(dialog()).toBeNull();
      expect(f.debugElement.injector.get(Toast).message()).toBe('Lưu hoặc hoàn tác bill đang sửa trước khi tách đơn.');
    });
    it('shows where the books went and clears the choice', async () => {
      const { f, el, pick, openDialog, confirm, dialog, bar, settle } = await open();
      document.body.append(el);
      await pick('Ant', 'Bee', 'Cat');
      await openDialog();
      await confirm();
      expect(dialog()).toBeNull();
      expect(bar()).toBeUndefined();
      const done = el.querySelector('.split-done')!;
      expect(done.textContent).toContain('Đã tách 3 cuốn sang DH-000150');
      expect(done.querySelector('a')!.getAttribute('href')).toBe('/admin/orders/150');
      expect(f.debugElement.injector.get(Toast).message()).toBeNull();
      expect(document.activeElement).toBe(done.querySelector('a'));
      el.remove();
      done.querySelector('button')!.click();
      await settle();
      expect(el.querySelector('.split-done')).toBeNull();
    });
    it('retries the same split with the same request and a changed one as new', async () => {
      const { f, c, api, pick, openDialog, confirm, dialog, settle, el } = await open({ items: [line('a', 'Ant', { quantity: 2 }), line('b', 'Bee')] });
      api.split.mockReturnValue(throwError(() => ({ status: 0 })));
      await pick('Ant');
      await openDialog();
      await confirm();
      await confirm();
      const quantity = el.querySelector<HTMLInputElement>('input[name="quantity-a"]')!;
      quantity.value = '1';
      quantity.dispatchEvent(new Event('input'));
      await settle();
      await confirm();
      const ids = api.split.mock.calls.map((x: any[]) => x[1].requestId);
      expect(ids[0]).toBe(ids[1]);
      expect(ids[2]).not.toBe(ids[0]);
      const reads = api.detail.mock.calls.length;
      c.cancelSplit();
      await settle();
      expect(c.selected().size).toBe(0);
      expect(f.debugElement.injector.get(Toast).message()).toBe('Chưa rõ lần tách vừa rồi đã lưu chưa. Xem Ghi chú / lịch sử xử lý trước khi tách lại.');
      expect(dialog()).toBeNull();
      expect(c.pending()).toBeNull();
      expect(api.detail.mock.calls.length).toBe(reads + 1);
    });
    describe('into an order that is already there', () => {
      const there = (id: string) => ({ id, orderCode: 'DH-000' + id, status: 'KEEPING', keepUntil: null, keepWarning: '', totalQuantity: 1, version: 7, shippingFee: null, totals: { goodsTotal: 10000, paidAmount: 0 } });
      const openWith = async (...ids: string[]) => {
        const t = await open();
        t.api.list.mockImplementation((q: any) => of({ items: q.status === 'KEEPING' ? ids.map(there) : [], totalPages: 1 }));
        t.api.detail.mockImplementation((id: any) => of(id === '1' ? { ...four, version: 4 } : there(id)));
        t.api.split.mockReturnValue(of({ id: '1', orderCode: 'DH-000001', version: 4, status: 'KEEPING' }));
        await t.pick('Ant');
        await t.openDialog();
        const choose = async (name: string) => {
          [...t.dialog()!.querySelectorAll('label')].find((l) => l.textContent!.includes(name))!.querySelector('input')!.click();
          await t.settle();
        };
        return { ...t, choose };
      };
      it('sends the order with the version on screen and links to it afterwards', async () => {
        const { api, choose, confirm, dialog, el, bar } = await openWith('150');
        await choose('DH-000150');
        await confirm();
        expect(api.split.mock.calls[0]).toEqual(['1', { items: [{ itemId: 'a', quantity: 1 }], transferAmount: 0, targetOrderId: '150', targetVersion: 7, version: 3, requestId: expect.any(String) }]);
        expect(dialog()).toBeNull();
        expect(bar()).toBeUndefined();
        const done = el.querySelector('.split-done')!;
        expect(done.textContent).toContain('Đã chuyển 1 cuốn sang DH-000150');
        expect(done.querySelector('a')!.textContent).toBe('Mở đơn');
        expect(done.querySelector('a')!.getAttribute('href')).toBe('/admin/orders/150');
      });
      it('retries a lost answer as it was, and another order as a new request', async () => {
        const { api, choose, confirm } = await openWith('150', '151');
        api.split.mockReturnValue(throwError(() => ({ status: 0 })));
        await choose('DH-000150');
        await confirm();
        await confirm();
        await choose('DH-000151');
        await confirm();
        await choose('Đơn mới');
        await confirm();
        const ids = api.split.mock.calls.map((x: any[]) => x[1].requestId);
        expect(ids[1]).toBe(ids[0]);
        expect(new Set(ids).size).toBe(3);
        expect(api.split.mock.calls[3][1]).not.toHaveProperty('targetOrderId');
      });
      it('stays open with the reason when that order has changed', async () => {
        const { api, choose, confirm, dialog, c } = await openWith('150');
        api.split.mockReturnValueOnce(throwError(() => ({ status: 409, error: { error: 'target_changed', fieldErrors: { targetOrderId: ['DH-000150 vừa được sửa ở nơi khác.'] } } })));
        await choose('DH-000150');
        await confirm();
        expect(dialog()!.textContent).toContain('Đơn nhận sách vừa thay đổi. Xem lại rồi bấm lần nữa.');
        expect(dialog()!.textContent).toContain('DH-000150 vừa được sửa ở nơi khác.');
        expect(c.pending()).toBeNull();
        await confirm();
        expect(api.split).toHaveBeenCalledTimes(2);
        expect(dialog()).toBeNull();
      });
    });
    it('keeps the dialog and the choice on a refusal, and the choice when closed', async () => {
      const { c, el, api, pick, openDialog, confirm, dialog, bar, settle } = await open();
      document.body.append(el);
      api.split.mockReturnValue(throwError(() => ({ status: 400, error: { error: 'validation_error', fieldErrors: { items: ['Đơn cũ phải còn ít nhất một cuốn'] } } })));
      await pick('Ant');
      await openDialog();
      expect(c.dirty()).toBe(true);
      await confirm();
      expect(dialog()!.textContent).toContain('Đơn cũ phải còn ít nhất một cuốn');
      c.cancelSplit();
      await settle();
      await new Promise((r) => setTimeout(r));
      expect(bar()).toContain('Đã chọn 1 dòng');
      expect(document.activeElement?.textContent?.trim()).toBe('Tách đơn');
      expect(c.fieldErrors()).toEqual({});
      el.remove();
    });
    it('forgets the choice and the notice on another order', async () => {
      const { c, pick, openDialog, confirm, params, api } = await open();
      await pick('Ant');
      await openDialog();
      await confirm();
      await pick('Bee');
      api.detail.mockReturnValue(of({ ...four, id: '2' }));
      params.next(convertToParamMap({ id: '2' }));
      expect(c.selected().size).toBe(0);
      expect(c.splitDone()).toBeNull();
    });
  });

  describe('money moved between orders', () => {
    const payment = (id: string, transactionType: string, transferOrderCode: string | null = null) => ({ id, transactionType, amount: 500000, occurredAt: '2026-12-16T02:00:00Z', note: null, createdBy: '1', createdAt: '2026-12-16T02:00:00Z', voidedAt: null, voidReason: null, hasProof: false, transferOrderCode });
    const moved = { ...detail, totals: { ...detail.totals, paidAmount: 500000 }, payments: [payment('1', 'DEPOSIT'), payment('2', 'TRANSFER_OUT', 'DH-000150'), payment('3', 'TRANSFER_IN', 'DH-000149'), payment('4', 'REFUND')] };
    const open = async () => {
      const t = await setup();
      t.c.order.set(moved as any);
      t.f.detectChanges();
      const el = t.f.nativeElement as HTMLElement;
      const rows = () => [...el.querySelectorAll('.ledger tbody tr')] as HTMLElement[];
      return { ...t, el, rows };
    };
    it('names and links the other order in the ledger', async () => {
      const { rows } = await open();
      const kinds = rows().map((r) => text(r.children[1]));
      expect(kinds).toEqual(['Nhận cọc', 'Chuyển sang DH-000150', 'Chuyển từ DH-000149', 'Đã hoàn tiền']);
      expect(rows().map((r) => r.children[1].querySelector('a')?.getAttribute('href') ?? null)).toEqual([null, '/admin/orders/150', '/admin/orders/149', null]);
      expect(rows().map((r) => text(r.children[2]))).toEqual(['Không có ảnh', '—', '—', 'Không có ảnh']);
    });
    it('says that voiding a transfer touches both orders', async () => {
      const { f, c, el } = await open();
      c.voidPayment(moved.payments[1] as any);
      f.detectChanges();
      expect(text(el.querySelector('.inline-form'))).toContain('Khoản chuyển ở cả hai đơn sẽ bị vô hiệu: tiền trả về DH-000001.');
      c.panel.set('');
      f.detectChanges();
      c.voidPayment(moved.payments[2] as any);
      f.detectChanges();
      expect(text(el.querySelector('.inline-form'))).toContain('tiền trả về DH-000149.');
      c.panel.set('');
      f.detectChanges();
      c.voidPayment(moved.payments[0] as any);
      f.detectChanges();
      expect(text(el.querySelector('.inline-form'))).not.toContain('cả hai đơn');
    });
    it('shows the reason a transfer cannot be voided once', async () => {
      const { f, c, el, api } = await open();
      const reason = 'Đơn DH-000150 đã hoàn tiền nên không đủ để trả lại khoản chuyển này.';
      (api as any).voidPayment = vi.fn(() => throwError(() => ({ status: 409, error: { error: 'transfer_locked', fieldErrors: { transfer: [reason] } } })));
      c.voidPayment(moved.payments[1] as any);
      c.actionReason = 'Wrong amount';
      c.submitAction();
      f.detectChanges();
      expect(c.error()).toBe(reason);
      expect(c.fieldErrors()).toEqual({});
      expect(el.textContent).not.toContain('transfer:');
    });
    it('links the other order from a split note only', async () => {
      const { f, c, el } = await open();
      const note = (id: string, operation: string, reason: string) => ({ id, operation, reason, version: 1, actorId: '1', createdAt: '2026-12-16T02:00:00Z', itemId: null, bookCodeSnapshot: null, titleSnapshot: null, quantityRemoved: null });
      c.order.set({ ...moved, notes: [note('1', 'CANCEL', 'Tách sang DH-000777: no'), note('2', 'ORDER_SPLIT', 'Tách sang DH-000150: Ant ×1')] } as any);
      f.detectChanges();
      const links = [...el.querySelectorAll('.history-entry a')];
      expect(links.map((a) => [text(a), a.getAttribute('href')])).toEqual([['Mở DH-000150', '/admin/orders/150']]);
    });
  });
});
