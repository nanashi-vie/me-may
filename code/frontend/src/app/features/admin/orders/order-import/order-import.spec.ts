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
import { ReconcileChange, ReconcilePreview, ReconcileResult } from '../order-models';
import { OrderImport } from './order-import';

const change = (kind: 'ADD' | 'UPDATE' | 'REMOVE', extra: object = {}): ReconcileChange => ({
  kind,
  row: kind === 'REMOVE' ? null : 3,
  itemId: kind === 'ADD' ? null : 11,
  sourceType: 'MANUAL' as const,
  bookCopyId: null,
  bookCode: null,
  title: kind === 'REMOVE' ? 'Harry Potter 1' : kind === 'UPDATE' ? 'Peppa Pig' : 'Totoro',
  lot: kind === 'ADD' ? 'T11' : null,
  categoryCode: null,
  soldOn: null,
  weight: 200,
  quantity: kind === 'UPDATE' ? 2 : 1,
  unitPrice: kind === 'UPDATE' ? 40000 : kind === 'ADD' ? 60000 : 120000,
  beforeQuantity: kind === 'UPDATE' ? 1 : null,
  beforePrice: kind === 'UPDATE' ? 45000 : null,
  warnings: [] as string[],
  ...extra,
});
const preview = (patch: Partial<ReconcilePreview> = {}): ReconcilePreview => ({
  exportId: 'e1',
  exportedAt: '2026-12-08T02:15:00Z',
  orders: [
    {
      orderId: 5,
      orderCode: 'DH-000123',
      customerCode: 'KH-000110',
      customerName: 'Lương Yến Linh',
      customerChannel: 'Zalo · embechuche',
      status: 'KEEPING',
      changes: [change('REMOVE'), change('UPDATE'), change('ADD')],
      unchanged: 14,
    },
  ],
  issues: [],
  totalIssues: 0,
  alreadyImported: false,
  fingerprint: 'f'.repeat(64),
  ...patch,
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
    return { f, c: f.componentInstance, el, text, button };
  };
  const checked = (t: ReturnType<typeof setup>, p = preview()) => {
    const file = new File(['x'], 'don.xlsx');
    t.c.select(file);
    t.c.check();
    previews.at(-1)!.next(p);
    t.f.detectChanges();
    return file;
  };

  it('lists removals first, then updates and additions, with the summary line', () => {
    const t = setup();
    checked(t);
    const rows = Array.from(t.el.querySelectorAll('.change'), (e) => t.text(e));
    expect(rows[0]).toContain('Xóa');
    expect(rows[0]).toContain('Harry Potter 1');
    expect(rows[1]).toContain('SL 1 → 2');
    expect(rows[1]).toContain('Giá 45.000đ → 40.000đ');
    expect(rows[2]).toContain('Thêm');
    expect(rows[2]).toContain('Sách ngoài "Totoro" · Lô T11');
    expect(t.el.querySelector('.change.remove')).not.toBeNull();
    expect(t.text(t.el)).toContain('Lương Yến Linh · Zalo · embechuche · KH-000110');
    expect(t.text(t.el)).toContain('Không đổi: 14 dòng');
    expect(t.text(t.el.querySelector('.summary'))).toBe('Tổng: 1 đơn · 1 xóa · 1 sửa · 1 thêm (file xuất 08/12 09:15)');
  });

  it('asks before removing, then sends the same file and fingerprint and links each order', () => {
    const t = setup();
    const file = checked(t);
    t.button('Xác nhận nhập').click();
    t.f.detectChanges();
    expect(api.reconcileConfirm).not.toHaveBeenCalled();
    expect(t.text(t.el.querySelector('[role="alertdialog"]'))).toContain('Sẽ xóa 1 cuốn khỏi 1 đơn');
    t.button('Xóa và nhập').click();
    expect(api.reconcileConfirm).toHaveBeenCalledWith(file, 'f'.repeat(64));
    confirms[0].next(result);
    t.f.detectChanges();
    expect(t.text(t.el)).toContain('Đã nhập: 1 đơn · 1 thêm · 1 sửa · 1 xóa');
    expect(t.el.querySelector('a[href="/admin/orders/5"]')?.textContent).toContain('DH-000123');
  });

  it('confirms straight away when nothing is removed', () => {
    const t = setup();
    checked(t, preview({ orders: [{ ...preview().orders[0], changes: [change('ADD')] }] }));
    t.button('Xác nhận nhập').click();
    expect(api.reconcileConfirm).toHaveBeenCalledOnce();
  });

  it.each([
    ['issues', preview({ issues: [{ sheet: 'Don hang', row: 4, column: 'Số lượng', code: 'invalid', message: 'Số lượng phải là số nguyên từ 1.' }], totalIssues: 1, fingerprint: null, orders: [] }), 'Dòng 4 · Số lượng: Số lượng phải là số nguyên từ 1.'],
    ['no change', preview({ orders: [] }), 'File không có thay đổi'],
    ['already imported', preview({ alreadyImported: true, fingerprint: null }), 'File này đã được nhập. Xuất lại nếu cần sửa tiếp'],
  ])('disables confirm for %s', (_n, p, message) => {
    const t = setup();
    checked(t, p);
    expect(t.text(t.el)).toContain(message);
    expect(t.button('Xác nhận nhập')?.disabled ?? true).toBe(true);
  });

  it('shows warnings and keeps cell text as plain text', () => {
    const t = setup();
    checked(t, preview({ orders: [{ ...preview().orders[0], changes: [change('ADD', { title: '<b>x</b>', warnings: ['Trùng tên sách trên web (MM-000001); ghi Mã sách nếu là sách này.'] })] }] }));
    expect(t.el.querySelector('.change b')).toBeNull();
    expect(t.text(t.el)).toContain('<b>x</b>');
    expect(t.text(t.el)).toContain('Trùng tên sách trên web (MM-000001)');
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

  it('asks to check again on a fingerprint mismatch and reports file errors', () => {
    const t = setup();
    checked(t, preview({ orders: [{ ...preview().orders[0], changes: [change('ADD')] }] }));
    t.button('Xác nhận nhập').click();
    confirms[0].error(new HttpErrorResponse({ status: 409, error: { error: 'fingerprint_mismatch', issues: [{ message: 'File đã thay đổi; kiểm tra lại trước khi nhập.' }] } }));
    t.f.detectChanges();
    expect(t.c.preview()).toBeNull();
    expect(t.text(t.el.querySelector('[role="alert"]'))).toContain('File đã thay đổi; kiểm tra lại trước khi nhập.');
    t.c.check();
    previews.at(-1)!.error(new HttpErrorResponse({ status: 422, error: { error: 'order_import_invalid', issues: [{ sheet: null, row: null, column: 'file', message: 'File gốc bị sửa, hãy xuất lại.' }], totalIssues: 1 } }));
    t.f.detectChanges();
    expect(t.text(t.el)).toContain('File gốc bị sửa, hãy xuất lại.');
  });

  it('is reachable at /admin/orders/nhap-doi-chieu, not swallowed by the order detail route', async () => {
    TestBed.inject(Router).resetConfig(routes);
    const harness = await RouterTestingHarness.create('/admin/orders/nhap-doi-chieu');
    expect(harness.routeNativeElement?.querySelector('app-order-import')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-order-detail')).toBeNull();
  });
});
