import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of } from 'rxjs';
import { vi } from 'vitest';
import { routes } from '../../../../app.routes';
import { AuthService, CurrentAdmin } from '../../../../core/auth/auth.service';
import { OrderApi } from '../order-api';
import { ReconcileChange, ReconcileIssue, ReconcileOrderPlan, ReconcilePreview, ReconcileResult } from '../order-models';
import { OrderImport } from './order-import';

const change = (kind: 'ADD' | 'UPDATE', extra: Partial<ReconcileChange> = {}): ReconcileChange => ({
  kind,
  row: kind === 'ADD' ? 7 : 3,
  itemId: kind === 'ADD' ? null : 21,
  sourceType: 'MANUAL',
  bookCopyId: null,
  bookCode: null,
  title: kind === 'UPDATE' ? 'Peppa Pig' : 'Totoro',
  lot: kind === 'ADD' ? 'T11' : null,
  categoryCode: null,
  soldOn: '2026-11-18',
  weight: 200,
  quantity: 1,
  unitPrice: 60000,
  diffs: kind === 'UPDATE' ? [{ field: 'soldOn', before: '2026-11-30', after: '2026-11-18' }] : [],
  optional: false,
  warnings: [],
  ...extra,
});
const maybe = change('ADD', { row: 8, title: 'History atlas', optional: true, warnings: ['Có thể là "World History atlas" đã có trong đơn.'] });
const extra = { itemId: 11, bookCode: null, title: 'Harry Potter 1', soldOn: '2026-12-10', quantity: 1, unitPrice: 50000 };
const issue = (row: number): ReconcileIssue => ({ sheet: 'Don hang', row, column: 'Số lượng', code: 'invalid', message: 'Số lượng phải là số nguyên từ 1.' });
const order = (patch: Partial<ReconcileOrderPlan> = {}): ReconcileOrderPlan => ({
  orderId: 5,
  orderCode: 'DH-000123',
  version: 3,
  customerCode: 'KH-000110',
  customerName: 'Khách Một',
  customerChannel: 'Zalo · nick-mot',
  status: 'KEEPING',
  changes: [change('UPDATE'), change('ADD')],
  extras: [],
  unchanged: 14,
  warnings: [],
  ...patch,
});
const preview = (orders = [order()], issues: ReconcileIssue[] = []): ReconcilePreview => ({
  orders,
  issues,
  totalIssues: issues.length,
  skippedRows: new Set(issues.map((i) => i.row)).size,
  fingerprint: 'f'.repeat(64),
});
const result: ReconcileResult = { orders: 1, added: 1, updated: 1, removed: 1, links: [{ id: '5', orderCode: 'DH-000123' }] };

describe('OrderImport', () => {
  let previews: Subject<ReconcilePreview>[], confirms: Subject<ReconcileResult>[], api: any;
  let user: ReturnType<typeof signal<CurrentAdmin | null>>, epoch: ReturnType<typeof signal<number>>;
  beforeEach(() => {
    previews = [];
    confirms = [];
    user = signal<CurrentAdmin | null>({ id: 1, email: 'owner@qa.test', role: 'OWNER' });
    epoch = signal(0);
    api = {
      reconcilePreview: vi.fn(() => {
        const s = new Subject<ReconcilePreview>();
        previews.push(s);
        return s;
      }),
      reconcileConfirm: vi.fn(() => {
        const s = new Subject<ReconcileResult>();
        confirms.push(s);
        return s;
      }),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: OrderApi, useValue: api },
        { provide: AuthService, useValue: { user, epoch, refresh: () => of(user()) } },
      ],
    });
  });
  const setup = () => {
    const f = TestBed.createComponent(OrderImport);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const text = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const button = (label: string) => Array.from(el.querySelectorAll('button')).find((b) => text(b).startsWith(label)) as HTMLButtonElement;
    const tick = (label: string) => {
      const box = Array.from(el.querySelectorAll('label')).find((l) => text(l).includes(label))!.querySelector('input') as HTMLInputElement;
      box.click();
      f.detectChanges();
      return box;
    };
    return { f, c: f.componentInstance, el, text, button, tick };
  };
  const checked = (t: ReturnType<typeof setup>, p = preview()) => {
    const file = new File(['x'], 'don.xlsx');
    t.c.select(file);
    t.c.check();
    previews.at(-1)!.next(p);
    t.f.detectChanges();
    return file;
  };

  it('shows before and after for every changed column', () => {
    const t = setup();
    const diffs = [
      { field: 'soldOn' as const, before: '2026-11-30', after: '2026-11-18' },
      { field: 'quantity' as const, before: '1', after: '2' },
      { field: 'unitPrice' as const, before: '45000', after: '40000' },
      { field: 'weight' as const, before: '200', after: '210' },
      { field: 'title' as const, before: 'A', after: 'B' },
      { field: 'lot' as const, before: null, after: 'T11' },
      { field: 'category' as const, before: 'Board book', after: 'Picture book' },
    ];
    checked(t, preview([order({ changes: [change('UPDATE', { title: 'B', diffs }), change('ADD')] })]));
    const rows = Array.from(t.el.querySelectorAll('.change'), (e) => t.text(e));
    for (const part of ['Ngày bán 30/11/2026 → 18/11/2026', 'SL 1 → 2', 'Giá 45.000đ → 40.000đ', 'Trọng lượng 200g → 210g', 'Tên "A" → "B"', 'Lô hàng (trống) → T11', 'Thể loại Board book → Picture book']) expect(rows[0]).toContain(part);
    expect(rows[1]).toContain('Sách ngoài "Totoro" · Lô T11 ×1 60.000đ · Ngày bán 18/11/2026');
    expect(t.text(t.el)).toContain('Khách Một · Zalo · nick-mot · KH-000110');
    expect(t.text(t.el)).toContain('DH-000123 · Đang keep');
    expect(t.text(t.el)).toContain('Không đổi: 14 dòng');
  });

  it('shows Hoàn tất label for completed orders', () => {
    const t = setup();
    checked(t, preview([order({ status: 'COMPLETED', changes: [change('UPDATE')], extras: [] })]));
    expect(t.text(t.el)).toContain('DH-000123 · Hoàn tất');
  });

  it('shows the lot of a new website book', () => {
    const t = setup();
    checked(t, preview([order({ changes: [change('ADD', { sourceType: 'CATALOG', bookCode: 'MM-000001', title: 'Alpha' })] })]));
    expect(t.text(t.el.querySelector('.change'))).toContain('Alpha · MM-000001 · Lô T11 ×1 ');
  });

  it('counts ticks in the summary and on the button', () => {
    const t = setup();
    checked(t, preview([order({ changes: [change('UPDATE'), change('ADD'), maybe], extras: [extra] })], [issue(4), issue(9)]));
    const summary = () => t.text(t.el.querySelector('.summary'));
    expect(summary()).toBe('Tổng: 1 đơn · 1 sửa · 1 thêm · 0 xóa · 2 dòng bỏ qua');
    expect(t.text(t.button('Nhập'))).toBe('Nhập 2 thay đổi, bỏ qua 2 dòng');
    expect(Array.from(t.el.querySelectorAll<HTMLInputElement>('input[type=checkbox]'), (b) => b.checked)).toEqual([false, false]);
    t.tick('History atlas');
    t.tick('Harry Potter 1');
    expect(summary()).toBe('Tổng: 1 đơn · 1 sửa · 2 thêm · 1 xóa · 2 dòng bỏ qua');
    expect(t.text(t.button('Nhập'))).toBe('Nhập 4 thay đổi, bỏ qua 2 dòng');
    t.tick('Harry Potter 1');
    expect(t.text(t.button('Nhập'))).toBe('Nhập 3 thay đổi, bỏ qua 2 dòng');
  });

  it('asks before removing, then sends the file, fingerprint and ticked rows and links each order', () => {
    const t = setup();
    const file = checked(t, preview([order({ changes: [change('UPDATE'), maybe], extras: [{ ...extra, quantity: 3 }] })]));
    t.tick('Harry Potter 1');
    t.tick('History atlas');
    const main = t.button('Nhập 3');
    main.click();
    main.click();
    t.f.detectChanges();
    expect(main.disabled).toBe(true);
    expect(api.reconcileConfirm).not.toHaveBeenCalled();
    expect(t.text(t.el.querySelector('[role="alertdialog"]'))).toContain('Sẽ xóa 3 cuốn khỏi 1 đơn');
    t.button('Xóa và nhập').click();
    expect(api.reconcileConfirm).toHaveBeenCalledWith(file, 'f'.repeat(64), [11], [8]);
    confirms[0].next(result);
    t.f.detectChanges();
    expect(t.text(t.el)).toContain('Đã nhập: 1 đơn · 1 sửa · 1 thêm · 1 xóa');
    expect(t.el.querySelector('a[href="/admin/orders/5"]')?.textContent).toContain('DH-000123');
  });

  it('imports the good rows and keeps listing the skipped ones', () => {
    const t = setup();
    const file = checked(t, preview([order()], [issue(4)]));
    expect(t.text(t.el)).toContain('Dòng bị bỏ qua');
    expect(t.text(t.el)).toContain('Dòng 4 · Số lượng: Số lượng phải là số nguyên từ 1.');
    t.button('Nhập 2').click();
    expect(api.reconcileConfirm).toHaveBeenCalledWith(file, 'f'.repeat(64), [], []);
    confirms[0].next(result);
    t.f.detectChanges();
    expect(t.text(t.el)).toContain('1 dòng bị bỏ qua');
    expect(t.text(t.el)).toContain('Dòng 4 · Số lượng');
  });

  it('has nothing to import until a leftover book is ticked', () => {
    const t = setup();
    checked(t, preview([]));
    expect(t.text(t.el)).toContain('File không có thay đổi.');
    expect(t.button('Nhập').disabled).toBe(true);
    checked(t, preview([order({ changes: [], extras: [extra] })]));
    expect(t.text(t.el)).toContain('File không có thay đổi.');
    expect(t.text(t.el)).toContain('Web có, file không có (giữ lại nếu không tích)');
    expect(t.button('Nhập').disabled).toBe(true);
    t.tick('Harry Potter 1 ×1 50.000đ · Ngày bán 10/12/2026');
    expect(t.button('Nhập').disabled).toBe(false);
  });

  it('shows order and row warnings as plain text', () => {
    const t = setup();
    checked(t, preview([order({ changes: [change('ADD', { title: '<b>x</b>', warnings: ['Trùng tên sách trên web (MM-000001); ghi Mã sách nếu là sách này.'] })], warnings: ['Tên khách trong file là "<i>X</i>".'] })]));
    expect(t.el.querySelector('.order-changes b, .order-changes i')).toBeNull();
    expect(t.text(t.el)).toContain('<b>x</b>');
    expect(t.text(t.el)).toContain('Tên khách trong file là "<i>X</i>".');
    expect(t.text(t.el)).toContain('Trùng tên sách trên web (MM-000001)');
  });

  it('a new check clears the ticks', () => {
    const t = setup();
    const p = preview([order({ changes: [maybe], extras: [extra] })]);
    checked(t, p);
    t.tick('Harry Potter 1');
    t.tick('History atlas');
    checked(t, p);
    expect(t.el.querySelectorAll('input[type=checkbox]:checked')).toHaveLength(0);
    expect(t.button('Nhập').disabled).toBe(true);
  });

  it('drops a late preview for a file that is no longer selected', () => {
    const t = setup();
    t.c.select(new File(['a'], 'a.xlsx'));
    t.c.check();
    t.c.select(new File(['b'], 'b.xlsx'));
    previews[0].next(preview());
    t.f.detectChanges();
    expect(t.c.preview()).toBeNull();
    expect(t.el.querySelector('.change')).toBeNull();
  });

  it('counts a row with two errors as one skipped row', () => {
    const t = setup();
    checked(t, preview([order()], [issue(4), { ...issue(4), column: 'Giá bán', message: 'Giá bán phải là số nguyên từ 0.' }]));
    expect(t.text(t.el)).toContain('1 dòng bỏ qua');
    expect(t.text(t.el)).not.toContain('Còn');
  });

  it('drops the old skipped rows when the orders changed on the web', () => {
    const t = setup();
    checked(t, preview([order()], [issue(4)]));
    t.button('Nhập 2').click();
    confirms[0].error(new HttpErrorResponse({ status: 409, error: { error: 'fingerprint_mismatch', issues: [{ message: 'Đơn hoặc file vừa thay đổi. Kiểm tra lại trước khi nhập.' }] } }));
    t.f.detectChanges();
    expect(t.text(t.el)).not.toContain('Lỗi cần sửa trong file');
    expect(t.text(t.el)).not.toContain('Dòng 4');
  });

  it('asks to check again on a fingerprint mismatch and reports file errors', () => {
    const t = setup();
    checked(t);
    t.button('Nhập 2').click();
    confirms[0].error(new HttpErrorResponse({ status: 409, error: { error: 'fingerprint_mismatch', issues: [{ message: 'Đơn hoặc file vừa thay đổi. Kiểm tra lại trước khi nhập.' }] } }));
    t.f.detectChanges();
    expect(t.c.preview()).toBeNull();
    expect(t.text(t.el.querySelector('[role="alert"]'))).toContain('Đơn hoặc file vừa thay đổi. Kiểm tra lại trước khi nhập.');
    t.c.check();
    previews.at(-1)!.error(new HttpErrorResponse({ status: 422, error: { error: 'order_import_invalid', issues: [{ sheet: null, row: null, column: 'file', message: 'Không đọc được file Excel.' }], totalIssues: 1 } }));
    t.f.detectChanges();
    expect(t.text(t.el)).toContain('Không đọc được file Excel.');
    checked(t);
    t.button('Nhập 2').click();
    confirms[1].error(new HttpErrorResponse({ status: 422, error: { error: 'import_validation_error', issues: [{ ...issue(3), message: 'Không đủ tồn kho cho sách này.' }], totalIssues: 1 } }));
    t.f.detectChanges();
    expect(t.text(t.el.querySelector('[role="alert"]'))).toContain('Chưa nhập dòng nào');
    expect(t.text(t.el)).toContain('Dòng 3 · Số lượng: Không đủ tồn kho cho sách này.');
    checked(t);
    t.button('Nhập 2').click();
    const whole = { ...issue(3), row: null, message: 'Lỗi của cả file.' };
    confirms[2].error(new HttpErrorResponse({ status: 422, error: { error: 'import_validation_error', issues: [issue(3), whole], totalIssues: 2 } }));
    t.f.detectChanges();
    expect(t.f.componentInstance.skipped()).toBe(1);
  });

  it('is reachable at /admin/orders/nhap-doi-chieu, not swallowed by the order detail route', async () => {
    TestBed.inject(Router).resetConfig(routes);
    const harness = await RouterTestingHarness.create('/admin/orders/nhap-doi-chieu');
    expect(harness.routeNativeElement?.querySelector('app-order-import')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-order-detail')).toBeNull();
  });
});
