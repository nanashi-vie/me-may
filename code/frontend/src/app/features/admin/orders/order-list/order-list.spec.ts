import { DATE_PRESETS, presetRange, shopDay } from '../../../../shared/date-presets/date-presets';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { OrderList } from './order-list';
import { OrderApi } from '../order-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { ORDER_TABS, tabOf } from './order-groups';
import { vi } from 'vitest';
import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { Toast } from '../../../../shared/toast/toast';
const stats = {
  keeping: 12,
  soon: 3,
  due: 1,
  overdue: 2,
  readyToShip: 5,
  completed: 9,
  draft: 2,
  cancelled: 4,
  returned: 6,
  readyUnchecked: 3,
};
const page = (code: string) => ({
  items: [
    {
      id: '1',
      orderCode: code,
      customerId: '3',
      customerNameSnapshot: 'Synthetic reader',
      customerPhoneSnapshot: null,
      status: 'KEEPING',
      fulfillmentType: 'KEEP',
      createdAt: '2026-11-17T01:00:00Z',
      keepUntil: '2026-11-30T17:00:00Z',
      totalQuantity: 2,
      version: 2,
      keepWarning: 'SOON',
      totals: {
        subtotal: 500000,
        goodsTotal: 500000,
        orderTotal: null,
        paidAmount: 100000,
        balance: null,
        totalBookWeightGrams: 500,
        provisional: true,
        paymentStatus: 'PROVISIONAL',
      },
    },
  ],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
});
async function setup(role: 'OWNER' | 'STAFF' = 'OWNER', query: Record<string, string> = {}) {
  const params = new BehaviorSubject(convertToParamMap(query));
  const auth = { user: signal({ id: 1, email: 'owner@test', role }), epoch: signal(0) };
  const api = {
    list: vi.fn((): Observable<any> => of(page('DH-000001'))),
    stats: vi.fn((): Observable<any> => of(stats)),
    excelExport: vi.fn((_q?: unknown): Observable<any> => NEVER),
    lotRows: vi.fn((): Observable<any[]> => of([])),
    lots: vi.fn((_all?: boolean): Observable<string[]> => of(['Lô B', 'Lô A'])),
    salesSummary: vi.fn((_query?: Record<string, string>): Observable<any> =>
      of({ soldFrom: null, soldTo: null, books: 3, orders: 1, bookAmountVnd: 90000, weightGrams: 600, booksMissingWeight: 0 }),
    ),
  };
  TestBed.configureTestingModule({
    imports: [OrderList],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { queryParamMap: params } },
      { provide: AuthService, useValue: auth },
      { provide: OrderApi, useValue: api },
    ],
  });
  const f = TestBed.createComponent(OrderList);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const text = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    f,
    c: f.componentInstance,
    api,
    params,
    auth,
    el,
    tabs: () => Array.from(el.querySelectorAll('nav[aria-label="Nhóm đơn hàng"] a'), text),
    subs: () => Array.from(el.querySelectorAll<HTMLButtonElement>('.order-subs button')),
    button: (label: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => text(b).startsWith(label)) as HTMLButtonElement,
    text,
    more: () => el.querySelector<HTMLButtonElement>('.sales-export-wrap .actions-menu-toggle')!,
    /** Presses one of the secondary actions behind the header's ⋮. */
    async header(label: string) {
      el.querySelector<HTMLButtonElement>('.sales-export-wrap .actions-menu-toggle')!.click();
      f.detectChanges();
      const items = Array.from(el.querySelectorAll<HTMLElement>('[role="menuitem"]'));
      items.find((i) => text(i) === label)!.click();
      await f.whenStable();
      f.detectChanges();
    },
    async settle() {
      await f.whenStable();
      f.detectChanges();
    },
    async go(q: Record<string, string>) {
      params.next(convertToParamMap(q));
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();
    },
  };
}
describe('OrderList', () => {
  it('opens the lot list for the owner only', async () => {
    const t = await setup();
    const open = vi.spyOn(t.c.lotManager()!, 'open').mockImplementation(() => {});
    await t.header('Quản lý lô');
    expect(open).toHaveBeenCalledOnce();
  });
  it('hides the lot list from staff', async () => {
    const t = await setup('STAFF');
    expect(t.more()).toBeNull();
  });
  it.each([
    ['follows the filtered lot to the one it was merged into', 't7-  2026', { from: 'T7- 2026', to: 'T7 - 2026', books: 3 }, { lot: 'T7 - 2026' }],
    ['drops the lot filter when that lot was deleted', 'T7- 2026', { from: 'T7- 2026', to: null, books: 0 }, {}],
    ['keeps the filter on another lot', 'Lô B', { from: 'T7- 2026', to: 'T7 - 2026', books: 3 }, null],
    ['keeps the filter when a lot was only created', 'Lô B', null, null],
  ])('%s', async (_name, filtered, change, expected) => {
    const t = await setup('OWNER', { lot: filtered });
    t.c.filterOpen.set(true);
    await t.settle();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    for (const m of [t.api.list, t.api.lots, t.api.salesSummary]) m.mockClear();
    t.c.lotsChanged(change);
    await t.settle();
    if (expected) {
      const params = navigate.mock.calls[0][1]!.queryParams!;
      expect(params['lot'] ?? undefined).toBe((expected as { lot?: string }).lot);
    } else expect(navigate).not.toHaveBeenCalled();
    expect(t.api.list).toHaveBeenCalled();
    expect(t.api.lots).toHaveBeenCalledWith(true);
    expect(t.api.salesSummary).toHaveBeenCalled();
  });
  it('indicates provisional shipping total', async () => {
    const { f } = await setup();
    expect(f.nativeElement.textContent).toContain('Quản lý đơn hàng');
    expect(f.nativeElement.textContent).toContain('DH-000001');
    expect(f.nativeElement.textContent).toContain('Tạm tính · chưa có phí ship');
    expect(f.nativeElement.querySelector('[href="/admin/orders/new"]')).toBeTruthy();
  });
  it('shows shipping fee details under order total for paid, free, pickup and legacy payloads', async () => {
    const t = await setup();
    const base = page('DH-000001').items[0];
    const totalSub = () => t.text(t.el.querySelector('tbody td:nth-child(5) small'));
    const showItem = async (patch: object) => {
      t.api.list.mockReturnValue(of({ ...page('DH-000001'), items: [{ ...base, ...patch }] }));
      t.c.refresh();
      await t.settle();
    };
    await showItem({
      shippingFee: 25000,
      shippingProvider: 'JNT',
      totals: { ...base.totals, orderTotal: 525000, balance: 425000, provisional: false },
    });
    expect(totalSub()).toMatch(/Phí ship 25\.000\s?đ/);
    await showItem({
      shippingFee: 0,
      shippingProvider: 'SPX',
      totals: { ...base.totals, orderTotal: 500000, balance: 400000, provisional: false },
    });
    expect(totalSub()).toBe('Miễn phí ship');
    await showItem({
      shippingFee: 0,
      shippingProvider: 'PICKUP',
      totals: { ...base.totals, orderTotal: 500000, balance: 400000, provisional: false },
    });
    expect(totalSub()).toBe('Khách tự lấy');
    await showItem({
      totals: { ...base.totals, orderTotal: 530000, balance: 430000, provisional: false },
    });
    expect(totalSub()).toMatch(/Phí ship 30\.000\s?đ/);
  });
  it('opens the order from anywhere on its row except its controls', async () => {
    const { f, api } = await setup();
    api.list.mockReturnValue(of({ ...page('DH-000001'), items: [{ ...page('DH-000001').items[0], trashable: true }] }));
    f.componentInstance.refresh();
    await f.whenStable();
    f.detectChanges();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const row = f.nativeElement.querySelector('tbody tr') as HTMLElement;
    const rowLink = row.querySelector<HTMLAnchorElement>('a.row-link')!;
    expect(rowLink).not.toBeNull();
    expect(rowLink.getAttribute('draggable')).toBe('false');
    expect(rowLink.getAttribute('href')).toContain('/admin/orders/');
    const dialog = f.nativeElement.querySelector('app-trash-dialog dialog') as HTMLDialogElement;
    dialog.showModal = vi.fn();
    const toggle = row.querySelector<HTMLButtonElement>('.row-menu-toggle')!;
    expect(toggle.getAttribute('aria-label')).toBe('Thao tác DH-000001');
    toggle.click();
    f.detectChanges();
    expect(navigate).not.toHaveBeenCalled();
    const item = row.querySelector<HTMLButtonElement>('[role="menuitem"]')!;
    expect(item.textContent!.trim()).toBe('Xóa');
    item.click();
    f.detectChanges();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
    row.querySelector<HTMLElement>('td:nth-child(5)')!.click();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/admin/orders', '1'], { queryParams: f.componentInstance.query() });
  });
  it('opens the focused row with Enter but not from its menu', async () => {
    const { f, api } = await setup();
    api.list.mockReturnValue(of({ ...page('DH-000001'), items: [{ ...page('DH-000001').items[0], trashable: true }] }));
    f.componentInstance.refresh();
    await f.whenStable();
    f.detectChanges();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const row = f.nativeElement.querySelector('tbody tr') as HTMLElement;
    expect(row.getAttribute('tabindex')).toBe('0');
    expect(row.getAttribute('aria-label')).toBe('Mở đơn DH-000001');
    row.querySelector('.row-menu-toggle')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(navigate).not.toHaveBeenCalled();
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/admin/orders', '1'], { queryParams: f.componentInstance.query() });
  });
  it('keeps text selection and modified clicks from leaving the list', async () => {
    const { f } = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const selection = vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'Synthetic' } as Selection);
    const cell = f.nativeElement.querySelector('tbody td:nth-child(2)') as HTMLElement;
    try {
      cell.click();
      expect(navigate).not.toHaveBeenCalled();
      selection.mockReturnValue({ toString: () => '' } as Selection);
      cell.dispatchEvent(new MouseEvent('click', { bubbles: true, metaKey: true }));
      expect(navigate).not.toHaveBeenCalled();
      expect(open).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('/admin/orders/1'), '_blank', 'noopener');
    } finally {
      open.mockRestore();
      selection.mockRestore();
    }
  });
  it('shows a dash instead of the menu for orders that must be kept', async () => {
    const { f, c, api } = await setup();
    expect(f.nativeElement.querySelector('.row-menu-toggle')).toBeNull();
    expect(f.nativeElement.querySelector('tbody tr').lastElementChild.textContent.trim()).toBe('—');
    const calls = api.list.mock.calls.length;
    c.onTrashed('DH-000001');
    expect(api.list).toHaveBeenCalledTimes(calls + 1);
    await f.whenStable();
    f.detectChanges();
    expect(TestBed.inject(Toast).message()).toContain('DH-000001');
  });
  it('counts the cards again after an order goes to or comes back from the trash', async () => {
    const { c, api } = await setup();
    const calls = api.salesSummary.mock.calls.length;
    c.onTrashed('DH-000001');
    expect(api.salesSummary).toHaveBeenCalledTimes(calls + 1);
    c.refresh();
    expect(api.salesSummary).toHaveBeenCalledTimes(calls + 2);
  });
  async function show(patch: object) {
    const t = await setup();
    const result = page('DH-000001');
    t.api.list.mockReturnValue(of({ ...result, items: [{ ...result.items[0], keepWarning: '', ...patch }] }));
    t.c.refresh();
    await t.f.whenStable();
    t.f.detectChanges();
    return t;
  }
  it('explains in a dialog why a cancelled order holding money cannot be deleted', async () => {
    const { f } = await show({ status: 'CANCELLED', trashable: false });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const dialog = f.nativeElement.querySelector('app-trash-dialog dialog') as HTMLDialogElement;
    dialog.showModal = vi.fn();
    (f.nativeElement.querySelector('tbody .row-menu-toggle') as HTMLButtonElement).click();
    f.detectChanges();
    (f.nativeElement.querySelector('tbody [role="menuitem"]') as HTMLButtonElement).click();
    f.detectChanges();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(dialog.textContent).toMatch(/Đơn còn giữ 100\.000\s?đ của khách\. Ghi nhận hoàn tiền trước khi xóa\./);
    expect(dialog.textContent).not.toContain('Chuyển vào Thùng rác');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('shows the keep deadline only while the order is being kept', async () => {
    const t = await setup();
    const cell = () => t.f.nativeElement.querySelector('tbody td:nth-child(8)').textContent.trim();
    expect(cell()).toBe('Giữ hết 30/11/2026');
    for (const status of ['DRAFT', 'READY_TO_SHIP', 'COMPLETED', 'CANCELLED']) {
      const result = page('DH-000001');
      t.api.list.mockReturnValue(of({ ...result, items: [{ ...result.items[0], status, keepWarning: '' }] }));
      t.c.refresh();
      await t.f.whenStable();
      t.f.detectChanges();
      expect(cell(), status).toBe('—');
    }
  });
  it('names cancelled orders and closed returns separately and filters each', async () => {
    const cancelled = await show({ status: 'CANCELLED', returned: false });
    const badge = () => cancelled.f.nativeElement.querySelector('tbody .badge').textContent.trim();
    expect(badge()).toBe('Đã hủy');
    cancelled.api.list.mockReturnValue(of({ ...page('DH-000001'), items: [{ ...page('DH-000001').items[0], status: 'CANCELLED', returned: true }] }));
    cancelled.params.next(convertToParamMap({ status: 'RETURNED' }));
    await cancelled.f.whenStable();
    cancelled.f.detectChanges();
    expect(badge()).toBe('Đã hoàn đơn');
    expect(cancelled.api.list).toHaveBeenLastCalledWith(expect.objectContaining({ group: 'CLOSED', status: 'RETURNED' }));
  });
  it('staff never loads private data', async () => {
    const { api, f } = await setup('STAFF');
    expect(api.list).not.toHaveBeenCalled();
    expect(api.stats).not.toHaveBeenCalled();
    expect(f.nativeElement.textContent).not.toContain('DH-000001');
  });
  it('cancels stale query responses and clears data on auth epoch change', async () => {
    const { f, c, api, params, auth } = await setup();
    const old = new Subject<any>();
    api.list.mockImplementationOnce(() => old);
    params.next(convertToParamMap({ q: 'old' }));
    f.detectChanges();
    await f.whenStable();
    params.next(convertToParamMap({ q: 'new' }));
    f.detectChanges();
    await f.whenStable();
    old.next(page('STALE'));
    old.complete();
    f.detectChanges();
    expect(c.page()?.items[0].orderCode).toBe('DH-000001');
    auth.user.set({ id: 1, email: 'staff@test', role: 'STAFF' });
    auth.epoch.update((v) => v + 1);
    f.detectChanges();
    await f.whenStable();
    expect(c.page()).toBeNull();
    expect(c.stats()).toBeNull();
  });
  it('links six counted tabs and marks the open one', async () => {
    const t = await setup('OWNER', { nhom: 'hoan-tat' });
    expect(t.tabs()).toEqual(['Tất cả 38', 'Chờ xử lý 2', 'Đang keep 12 · 2 quá hạn', 'Đang đóng gói 5', 'Hoàn tất 9', 'Hủy/Hoàn 10']);
    const open = t.el.querySelectorAll('nav[aria-label="Nhóm đơn hàng"] [aria-current="page"]');
    expect(Array.from(open, t.text)).toEqual(['Hoàn tất 9']);
    const tones = Array.from(t.el.querySelectorAll('nav[aria-label="Nhóm đơn hàng"] a'), (a) => a.className.match(/tone-\w+/)?.[0]);
    expect(tones).toEqual(['tone-all', 'tone-draft', 'tone-keeping', 'tone-packing', 'tone-completed', 'tone-closed']);
    expect(t.el.querySelector('.metrics')).toBeNull();
    expect(t.el.querySelector('select')).toBeNull();
    t.api.stats.mockReturnValue(of({ ...stats, overdue: 0 }));
    t.c.refresh();
    await t.settle();
    expect(t.tabs()[2]).toBe('Đang keep 12');
  });
  it('switching tabs keeps search and dates only', async () => {
    const t = await setup('OWNER', {
      nhom: 'dang-keep',
      keepWarning: 'OVERDUE',
      q: 'Lan',
      createdFrom: '2026-11-01',
      page: '2',
      size: '50',
    });
    t.api.list.mockReturnValue(NEVER);
    const kept = { q: 'Lan', createdFrom: '2026-11-01', size: 50 };
    expect(t.c.tabQuery(tabOf('COMPLETED'))).toEqual({ nhom: 'hoan-tat', ...kept });
    expect(t.c.tabQuery(tabOf('ALL'))).toEqual(kept);
    const href = t.el.querySelectorAll('nav[aria-label="Nhóm đơn hàng"] a')[4].getAttribute('href')!;
    const url = new URL(href, 'http://test');
    expect(url.pathname).toBe('/admin/orders');
    expect(Object.fromEntries(url.searchParams)).toEqual({ nhom: 'hoan-tat', ...kept, size: '50' });
  });
  it('offers the sub filters of each tab', async () => {
    const t = await setup();
    const labels = () => t.subs().map(t.text);
    const expected = [
      [],
      [],
      ['Tất cả 12', 'Quá hạn 2', 'Đến hạn hôm nay 1', 'Sắp hết hạn 3'],
      ['Tất cả 5', 'Chưa đối chiếu 3', 'Đã đối chiếu 2'],
      [],
      ['Tất cả 10', 'Đã hủy 4', 'Đã hoàn đơn 6'],
    ];
    for (const [i, tab] of ORDER_TABS.entries()) {
      await t.go(tab.slug ? { nhom: tab.slug } : {});
      expect(labels(), tab.label).toEqual(expected[i]);
    }
    t.api.stats.mockReturnValue(of({ ...stats, due: 0 }));
    await t.go({ nhom: 'dang-keep', keepWarning: 'SOON', page: '0' });
    expect(t.subs().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'true']);
    expect(t.subs().map((b) => b.classList.contains('zero'))).toEqual([false, false, true, false]);
    expect(t.subs().some((b) => b.disabled)).toBe(false);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    t.subs()[1].click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ nhom: 'dang-keep', keepWarning: 'OVERDUE' });
    t.subs()[0].click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ nhom: 'dang-keep' });
  });
  it('shows the same nine columns on every tab', async () => {
    const t = await setup();
    const headingsFor = (group: string) => [
      'Khách hàng',
      'Mã đơn',
      ['ALL', 'COMPLETED', 'CLOSED'].includes(group) ? 'Ngày tạo ↕ / Thêm sách ↕ / Bàn giao ↕' : 'Ngày tạo ↕ / Thêm sách ↕ / Bàn giao',
      'Số lượng sách',
      'Tổng đơn',
      'Đã cọc',
      'Trạng thái',
      'Hạn keep',
      'Thao tác',
    ];
    for (const tab of ORDER_TABS) {
      await t.go(tab.slug ? { nhom: tab.slug } : {});
      expect(Array.from(t.el.querySelectorAll('thead th'), t.text), tab.label).toEqual(headingsFor(tab.group));
      expect(t.el.querySelectorAll('tbody td').length, tab.label).toBe(9);
    }
    const cells = Array.from(t.el.querySelectorAll('tbody td'), t.text);
    expect(cells[1]).toBe('DH-000001');
    expect(cells[5]).toMatch(/^100\.000\s?đ$/);
  });
  it('names the order status with its colour', async () => {
    for (const [patch, cls, label] of [
      [{ status: 'DRAFT' }, 'draft', 'Nháp'],
      [{ status: 'KEEPING' }, 'keeping', 'Đang keep'],
      [{ status: 'READY_TO_SHIP' }, 'packing', 'Đang đóng gói'],
      [{ status: 'COMPLETED' }, 'completed', 'Hoàn tất'],
      [{ status: 'CANCELLED' }, 'closed', 'Đã hủy'],
      [{ status: 'CANCELLED', returned: true }, 'closed', 'Đã hoàn đơn'],
    ] as const) {
      const t = await show(patch);
      const badge = t.el.querySelector('tbody .badge') as HTMLElement;
      expect(badge.classList, label).toContain(cls);
      expect(badge.textContent!.trim()).toBe(label);
      TestBed.resetTestingModule();
    }
  });
  it('shows one contact channel under the customer name', async () => {
    for (const [patch, line] of [
      [{ customerChannel: { type: 'TIKTOK', value: 'tt.reader' } }, 'TikTok: tt.reader'],
      [{ customerChannel: { type: 'THREADS', value: 'th.reader' } }, 'Threads: th.reader'],
      [{ customerChannel: { type: 'ZALO', value: 'Zalo Mẹ Bin' } }, 'Zalo: Zalo Mẹ Bin'],
      [{ customerChannel: null, customerPhoneSnapshot: '0901234567' }, '0901234567'],
      [{ customerChannel: null, customerPhoneSnapshot: null }, 'Chưa có SĐT'],
    ] as const) {
      const t = await show(patch);
      expect(t.text(t.el.querySelector('tbody td:first-child small')), line).toBe(line);
      TestBed.resetTestingModule();
    }
  });
  it('opens quick-day dropdown on hover or click, picks created/handover date, and clears via ×', async () => {
    const t = await setup();
    const today = shopDay();
    const yesterday = presetRange(DATE_PRESETS[1]).from;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const presets = () => Array.from(t.el.querySelectorAll<HTMLElement>('.quick-days .day-preset'));
    const triggers = () => Array.from(t.el.querySelectorAll<HTMLButtonElement>('.quick-days .day-trigger'));
    expect(triggers().map((b) => [t.text(b), b.getAttribute('aria-pressed')])).toEqual([
      ['Hôm nay▾', 'false'],
      ['Hôm qua▾', 'false'],
    ]);

    // Hover opens the menu immediately; clicking the trigger while hovered keeps it open.
    presets()[0].dispatchEvent(new MouseEvent('mouseenter'));
    t.f.detectChanges();
    let items = Array.from(presets()[0].querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
    expect(items.map((b) => t.text(b))).toEqual(['Tạo đơn', 'Thêm sách', 'Bàn giao']);
    triggers()[0].click();
    t.f.detectChanges();
    expect(presets()[0].querySelector('[role="menu"]')).toBeTruthy();

    // Selecting handover date navigates with completedFrom/completedTo and clears created*.
    items[2].click();
    t.f.detectChanges();
    expect(presets()[0].querySelector('[role="menu"]')).toBeNull();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ completedFrom: today, completedTo: today });

    await t.go({ completedFrom: today, completedTo: today });
    expect(triggers().map((b) => [t.text(b), b.getAttribute('aria-pressed')])).toEqual([
      ['Hôm nay · Bàn giao', 'true'],
      ['Hôm qua▾', 'false'],
    ]);

    // Hovering active pill marks current choice and mouseleave closes it; switching to yesterday created clears completed*.
    presets()[0].dispatchEvent(new MouseEvent('mouseenter'));
    t.f.detectChanges();
    items = Array.from(presets()[0].querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
    expect(items.map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true']);
    presets()[0].dispatchEvent(new MouseEvent('mouseleave'));
    t.f.detectChanges();
    expect(presets()[0].querySelector('[role="menu"]')).toBeNull();

    // Escape closes and refocuses trigger.
    document.body.append(t.el);
    triggers()[1].click();
    t.f.detectChanges();
    expect(presets()[1].querySelector('[role="menu"]')).toBeTruthy();
    presets()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    t.f.detectChanges();
    expect(presets()[1].querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(triggers()[1]);

    triggers()[1].click();
    t.f.detectChanges();
    presets()[1].querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')[0].click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ createdFrom: yesterday, createdTo: yesterday });

    await t.go({ createdFrom: yesterday, createdTo: yesterday });
    expect(triggers().map((b) => [t.text(b), b.getAttribute('aria-pressed')])).toEqual([
      ['Hôm nay▾', 'false'],
      ['Hôm qua · Tạo đơn', 'true'],
    ]);

    // Clicking × clears without reopening the dropdown.
    (presets()[1].querySelector('.day-clear') as HTMLButtonElement).click();
    t.f.detectChanges();
    expect(presets()[1].querySelector('[role="menu"]')).toBeNull();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({});

    await t.go({ createdFrom: yesterday, createdTo: today });
    expect(triggers().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
  });
  it('keeps the toolbar still on a quick day: no date row, no dot, no clear button', async () => {
    const t = await setup();
    const day = shopDay();
    await t.go({ completedFrom: day, completedTo: day });
    expect(t.el.querySelector('.filter-dot')).toBeNull();
    expect(t.el.querySelectorAll('input[type=date]').length).toBe(0);
    expect(t.button('Xóa lọc')).toBeUndefined();
    await t.go({ completedFrom: '2026-11-01', completedTo: day });
    expect(t.el.querySelector('.filter-dot')).not.toBeNull();
    expect(t.el.querySelector('.toolbar.dates')?.textContent).toContain('Xóa lọc');
    expect(t.text(t.button('Bộ lọc'))).toBe('Bộ lọc (đang lọc ngày)');
  });
  it('searches social channels too', async () => {
    const t = await setup();
    expect(t.el.querySelector('input[type=search]')?.getAttribute('placeholder')).toContain('Zalo, TikTok, Threads');
    expect(t.el.querySelector('input[type=search]')?.getAttribute('placeholder')).toContain('mã vận đơn');
  });
  it('opens the date row while a date is set', async () => {
    const t = await setup();
    const toggle = () => t.button('Bộ lọc');
    const dates = () => t.el.querySelectorAll('input[type=date]').length;
    expect([t.text(toggle()), toggle().getAttribute('aria-expanded'), dates()]).toEqual(['Bộ lọc', 'false', 0]);
    toggle().click();
    f(t);
    expect([toggle().getAttribute('aria-expanded'), dates()]).toEqual(['true', 2]);
    expect(t.el.querySelector('#' + toggle().getAttribute('aria-controls'))).toBeTruthy();
    toggle().click();
    f(t);
    for (const q of [{ createdTo: '2026-11-20' }, { createdFrom: '2026-11-01', createdTo: '2026-11-20' }]) {
      await t.go({});
      await t.go(q as Record<string, string>);
      expect([t.text(toggle()), dates()]).toEqual(['Bộ lọc (đang lọc ngày)', 2]);
    }
    toggle().click();
    f(t);
    expect(dates()).toBe(0);
    await t.go({ nhom: 'hoan-tat', createdFrom: '2026-11-01', createdTo: '2026-11-20' });
    expect(dates()).toBe(0);
  });
  it('ignores an old customerId link: no customer row, no customer in the list query', async () => {
    const t = await setup('OWNER', { customerId: '3' });
    await t.go({ customerId: '3' });
    expect(t.el.querySelector('.customer-filter')).toBeNull();
    expect((t.api.list.mock.lastCall as unknown[])[0]).not.toHaveProperty('customerId');
  });
  it('moves focus to the filter button when a clear button disappears', async () => {
    const t = await setup('OWNER', { createdFrom: '2026-11-01' });
    await t.go({ createdFrom: '2026-11-01' });
    document.body.append(t.el);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const clear = t.button('Xóa lọc');
    clear.focus();
    clear.click();
    expect(t.text(document.activeElement)).toMatch(/^Bộ lọc/);
  });
  it('never rewrites the search box while it is being typed in', async () => {
    const t = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const input = t.el.querySelector('input[type=search]') as HTMLInputElement;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    vi.useFakeTimers();
    try {
      type('Chị ');
      vi.advanceTimersByTime(300);
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Chị' });
      t.params.next(convertToParamMap({ q: 'Chị' }));
      t.f.detectChanges();
      expect(input.value).toBe('Chị ');
      type('Chị Lan');
      t.params.next(convertToParamMap({ q: 'Chị', nhom: 'dang-keep' }));
      t.f.detectChanges();
      expect(input.value).toBe('Chị Lan');
      vi.advanceTimersByTime(300);
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Chị Lan', nhom: 'dang-keep' });
      t.params.next(convertToParamMap({ q: 'Chị Lan', nhom: 'dang-keep' }));
      t.f.detectChanges();
      expect(input.value).toBe('Chị Lan');
      type('Chị Lan A');
      vi.advanceTimersByTime(300);
      type('Chị Lan Anh');
      t.params.next(convertToParamMap({ q: 'Chị Lan A', nhom: 'dang-keep' }));
      t.f.detectChanges();
      expect(input.value).toBe('Chị Lan Anh');
      vi.advanceTimersByTime(300);
      t.params.next(convertToParamMap({ q: 'Chị Lan Anh', nhom: 'dang-keep' }));
    } finally {
      vi.useRealTimers();
    }
    await t.go({ q: 'Hoa' });
    expect(input.value).toBe('Hoa');
    await t.go({});
    expect(input.value).toBe('');
  });
  it('switches the filter row between created and handover dates and validates reversed handover dates', async () => {
    const t = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    t.button('Bộ lọc').click();
    t.f.detectChanges();
    const select = () => t.el.querySelector('#order-filters select') as HTMLSelectElement;
    expect(select().value).toBe('CREATED');
    select().value = 'COMPLETED';
    select().dispatchEvent(new Event('change'));
    t.f.detectChanges();
    expect(navigate).not.toHaveBeenCalled();

    const dateInputs = () => Array.from(t.el.querySelectorAll<HTMLInputElement>('#order-filters input[type=date]'));
    dateInputs()[0].value = '2026-11-25';
    dateInputs()[0].dispatchEvent(new Event('change'));
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ completedFrom: '2026-11-25' });

    await t.go({ completedFrom: '2026-11-25', completedTo: '2026-11-28' });
    expect(select().value).toBe('COMPLETED');
    expect(t.c.tabQuery(tabOf('COMPLETED'))).toEqual({
      nhom: 'hoan-tat',
      completedFrom: '2026-11-25',
      completedTo: '2026-11-28',
    });

    select().value = 'CREATED';
    select().dispatchEvent(new Event('change'));
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({
      createdFrom: '2026-11-25',
      createdTo: '2026-11-28',
    });

    const calls = [t.api.list.mock.calls.length, t.api.stats.mock.calls.length];
    await t.go({ completedFrom: '2026-11-29', completedTo: '2026-11-25' });
    expect([t.api.list.mock.calls.length, t.api.stats.mock.calls.length]).toEqual(calls);
    expect(Array.from(t.el.querySelectorAll('[role="alert"]'), t.text)).toEqual(['Từ ngày phải trước hoặc bằng Đến ngày.']);

    t.button('Xóa lọc').click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({});
    expect(t.c.dateField()).toBe('CREATED');
  });
  it('shows handover date under created date for completed and returned orders and highlights it when filtering by handover', async () => {
    const t = await show({
      status: 'COMPLETED',
      createdAt: '2026-11-28T05:00:00Z',
      completedAt: '2026-11-29T05:00:00Z',
    });
    const base = page('DH-000001').items[0];
    const dateCell = () => t.el.querySelector('tbody td:nth-child(3)')!;
    expect(t.text(dateCell())).toBe('28/11/2026 Giao 29/11/2026');
    expect(dateCell().querySelector('.handover-active')).toBeNull();

    await t.go({ completedFrom: '2026-11-29', completedTo: '2026-11-29' });
    expect(dateCell().querySelector('.handover-active')).toBeTruthy();

    t.api.list.mockReturnValue(
      of({
        ...page('DH-000001'),
        items: [
          {
            ...base,
            status: 'CANCELLED',
            returned: true,
            createdAt: '2026-11-29T02:00:00Z',
            completedAt: '2026-11-29T08:00:00Z',
          },
        ],
      }),
    );
    t.c.refresh();
    await t.settle();
    expect(t.text(dateCell())).toBe('29/11/2026 Giao 29/11/2026');

    t.api.list.mockReturnValue(
      of({
        ...page('DH-000001'),
        items: [{ ...base, status: 'DRAFT', completedAt: null }],
      }),
    );
    t.c.refresh();
    await t.settle();
    expect(dateCell().querySelector('small')).toBeNull();
  });
  it('cycles 3-state sort on created and handover labels, hides handover sort on non-handover tabs, and resets sort on tab change', async () => {
    const t = await setup('OWNER', { page: '2' });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const sortBtn = (kind: 'created' | 'completed') =>
      t.el.querySelector(`button[data-sort="${kind}"]`) as HTMLButtonElement | null;

    expect(sortBtn('created')).toBeTruthy();
    expect(sortBtn('completed')).toBeTruthy();

    // Created date 3-click cycle: desc -> asc -> clear, always resetting page to 0.
    sortBtn('created')!.click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ sort: 'created_desc' });
    await t.go({ sort: 'created_desc' });
    expect(t.text(sortBtn('created'))).toBe('Ngày tạo ↓');
    expect(sortBtn('created')!.classList.contains('active')).toBe(true);

    sortBtn('created')!.click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ sort: 'created_asc' });
    await t.go({ sort: 'created_asc' });
    expect(t.text(sortBtn('created'))).toBe('Ngày tạo ↑');

    sortBtn('created')!.click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({});
    await t.go({});
    expect(t.text(sortBtn('created'))).toBe('Ngày tạo ↕');

    // Handover sort cycles on ALL / COMPLETED / CLOSED and highlights handover date.
    t.api.list.mockReturnValue(
      of({
        ...page('DH-000001'),
        items: [
          {
            ...page('DH-000001').items[0],
            status: 'COMPLETED',
            completedAt: '2026-11-29T05:00:00Z',
          },
        ],
      }),
    );
    sortBtn('completed')!.click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ sort: 'completed_desc' });
    await t.go({ sort: 'completed_desc' });
    expect(t.text(sortBtn('completed'))).toBe('Bàn giao ↓');
    expect(t.el.querySelector('tbody td:nth-child(3) .handover-active')).toBeTruthy();

    // Switching tab resets sort in tab link queryParams.
    const keepTab = t.c.tabs.find((tab) => tab.group === 'KEEPING')!;
    expect(t.c.tabQuery(keepTab)).toEqual({ nhom: 'dang-keep' });

    // Non-handover tabs only allow sorting by created date while keeping the combined column label.
    await t.go({ nhom: 'dang-keep' });
    expect(sortBtn('created')).toBeTruthy();
    expect(sortBtn('completed')).toBeNull();
    expect(t.text(t.el.querySelector('th.date-sort-th'))).toBe('Ngày tạo ↕ / Thêm sách ↕ / Bàn giao');
  });
  it('filters by the book-added day from the quick-day menu and the filter row', async () => {
    const t = await setup();
    const today = shopDay();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const preset = () => t.el.querySelector<HTMLElement>('.quick-days .day-preset')!;
    preset().dispatchEvent(new MouseEvent('mouseenter'));
    t.f.detectChanges();
    const items = Array.from(preset().querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
    expect(items.map((b) => t.text(b))).toEqual(['Tạo đơn', 'Thêm sách', 'Bàn giao']);
    items[1].click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ soldFrom: today, soldTo: today });

    await t.go({ soldFrom: today, soldTo: today });
    expect(t.text(t.el.querySelector('.quick-days .day-trigger'))).toBe('Hôm nay · Thêm sách');
    expect(t.c.soldRange()).toEqual({ from: today, to: today });
    expect((t.api.list.mock.lastCall as unknown[] | undefined)?.[0]).toMatchObject({ soldFrom: today, soldTo: today, createdFrom: '', completedFrom: '' });

    t.button('Bộ lọc').click();
    t.f.detectChanges();
    const select = t.el.querySelector('#order-filters select') as HTMLSelectElement;
    expect(Array.from(select.options, (o) => [o.value, o.text])).toEqual([
      ['CREATED', 'Ngày tạo'],
      ['SOLD', 'Ngày thêm sách'],
      ['COMPLETED', 'Ngày bàn giao'],
    ]);
    expect(select.value).toBe('SOLD');
    select.value = 'CREATED';
    select.dispatchEvent(new Event('change'));
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ createdFrom: today, createdTo: today });

    await t.go({ createdFrom: today, createdTo: today });
    expect(t.c.soldRange()).toBeNull();
    select.value = 'SOLD';
    select.dispatchEvent(new Event('change'));
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ soldFrom: today, soldTo: today });
  });
  it('sorts by the latest book-added day on every tab', async () => {
    const t = await setup('OWNER', { nhom: 'cho-xu-ly' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const sold = () => t.el.querySelector('button[data-sort="sold"]') as HTMLButtonElement | null;
    expect(t.text(t.el.querySelector('th.date-sort-th'))).toBe('Ngày tạo ↕ / Thêm sách ↕ / Bàn giao');
    sold()!.click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ nhom: 'cho-xu-ly', sort: 'sold_desc' });
    await t.go({ nhom: 'cho-xu-ly', sort: 'sold_desc' });
    expect(t.text(sold())).toBe('Thêm sách ↓');
    expect(sold()!.getAttribute('aria-label')).toBe('Ngày thêm sách: đang xếp mới đến cũ, bấm để xếp cũ đến mới');
    sold()!.click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ nhom: 'cho-xu-ly', sort: 'sold_asc' });
    await t.go({ nhom: 'cho-xu-ly', sort: 'sold_asc' });
    sold()!.click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ nhom: 'cho-xu-ly' });
  });
  it('shows the latest book-added day under the created day when it differs', async () => {
    const t = await setup();
    const base = page('DH-000001').items[0];
    const dateCell = () => t.el.querySelector('tbody td:nth-child(3)')!;
    const showRow = async (patch: object) => {
      t.api.list.mockReturnValue(of({ ...page('DH-000001'), items: [{ ...base, ...patch }] }));
      t.c.refresh();
      await t.settle();
    };
    await showRow({ createdAt: '2026-11-28T05:00:00Z', lastSoldOn: '2026-12-09', completedAt: null });
    expect(t.text(dateCell())).toBe('28/11/2026 Thêm sách 09/12/2026');
    expect(dateCell().querySelector('.sold-active')).toBeNull();
    await showRow({ createdAt: '2026-12-08T18:00:00Z', lastSoldOn: '2026-12-09', completedAt: null });
    expect(t.text(dateCell())).toBe('09/12/2026');
    await showRow({ createdAt: '2026-11-28T05:00:00Z', lastSoldOn: null, completedAt: null });
    expect(t.text(dateCell())).toBe('28/11/2026');
    await t.go({ sort: 'sold_desc' });
    await showRow({ createdAt: '2026-11-28T05:00:00Z', lastSoldOn: '2026-12-09', completedAt: null });
    expect(dateCell().querySelector('.sold-active')).toBeTruthy();
  });
  it('puts the day sales cards above the search and counts the open tab and its dates', async () => {
    const t = await setup();
    const cards = t.el.querySelector('app-order-day-sales')!;
    expect(cards).toBeTruthy();
    expect(cards.compareDocumentPosition(t.el.querySelector('.toolbar .search')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(t.api.salesSummary).toHaveBeenCalledTimes(1);
    expect(t.api.salesSummary).toHaveBeenLastCalledWith({});
    await t.go({ q: 'Lan', page: '2', sort: 'created_asc' });
    expect(t.api.salesSummary).toHaveBeenCalledTimes(1);
    await t.go({ nhom: 'dang-keep' });
    expect(t.api.salesSummary).toHaveBeenLastCalledWith({ group: 'KEEPING', all: 'true' });
    await t.go({ nhom: 'dang-keep', q: 'Lan' });
    expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    await t.go({ nhom: 'dang-keep', keepWarning: 'OVERDUE' });
    expect(t.api.salesSummary).toHaveBeenLastCalledWith({ group: 'KEEPING', keepWarning: 'OVERDUE', all: 'true' });
    const yesterday = presetRange(DATE_PRESETS[1]).from;
    await t.go({ createdFrom: yesterday, createdTo: yesterday });
    expect(t.api.salesSummary).toHaveBeenLastCalledWith({ createdFrom: yesterday, createdTo: yesterday, all: 'true' });
    await t.go({ soldFrom: yesterday, soldTo: yesterday });
    expect(t.api.salesSummary).toHaveBeenLastCalledWith({ soldFrom: yesterday, soldTo: yesterday });
    await t.go({});
    expect(t.api.salesSummary).toHaveBeenLastCalledWith({});
  });
  it('filters the whole list by the days of the cards and clears on a second click', async () => {
    const t = await setup('OWNER', { q: 'Lan', sort: 'created_asc' });
    const today = shopDay();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const card = (i: number) => t.el.querySelectorAll<HTMLButtonElement>('app-order-day-sales button.day-card')[i];
    expect(card(0).getAttribute('aria-pressed')).toBe('false');
    card(1).click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Lan', soldFrom: today, soldTo: today });
    expect(t.c.dateField()).toBe('SOLD');

    await t.go({ q: 'Lan', soldFrom: today, soldTo: today });
    expect(card(2).getAttribute('aria-pressed')).toBe('true');
    card(0).click();
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Lan' });
  });
  describe('lot filter', () => {
    const lotSelect = (t: Awaited<ReturnType<typeof setup>>) => t.el.querySelector<HTMLSelectElement>('select[name=lot]')!;
    const chosen = (t: Awaited<ReturnType<typeof setup>>) => t.text(lotSelect(t).selectedOptions[0]);
    const choose = (t: Awaited<ReturnType<typeof setup>>, label: string) => {
      const s = lotSelect(t);
      s.value = Array.from(s.options).find((o) => t.text(o) === label)!.value;
      s.dispatchEvent(new Event('change'));
    };
    const spy = () => vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    it('filters by a lot clicked on a card', async () => {
      const t = await setup('OWNER', { q: 'Lan', sort: 'created_asc' });
      const navigate = spy();
      const range = { from: '2026-12-01', to: '2026-12-02' };
      t.c.pickCardLot({ range, lot: { lot: 'Lô A' } });
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Lan', lot: 'Lô A', soldFrom: range.from, soldTo: range.to });
      await t.go({ lot: 'Lô B' });
      t.c.pickCardLot({ range, lot: { noLot: true } });
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ noLot: 'true', soldFrom: range.from, soldTo: range.to });
    });
    it.each<Record<string, string>>([{ nhom: 'dang-keep', keepWarning: 'OVERDUE', q: 'Lan' }, { createdFrom: '2026-12-01', createdTo: '2026-12-05' }])(
      'only adds the lot where the cards count whole orders %j',
      async (query) => {
        const t = await setup('OWNER', query);
        const navigate = spy();
        t.c.pickCardLot({ range: { from: '2026-12-09', to: '2026-12-09' }, lot: { lot: 'Lô A' } });
        expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ ...query, lot: 'Lô A' });
      },
    );
    it('adds a lot from the filter row without touching tab, dates or search', async () => {
      const query = { nhom: 'dang-keep', q: 'Lan', createdFrom: '2026-12-01', createdTo: '2026-12-05' };
      const t = await setup('OWNER', query);
      const navigate = spy();
      await t.settle();
      expect(t.api.lots).toHaveBeenCalledWith(true);
      expect(Array.from(lotSelect(t).options, (o) => t.text(o))).toEqual(['Tất cả lô', 'Chưa có lô', 'Lô B', 'Lô A']);
      expect(chosen(t)).toBe('Tất cả lô');
      choose(t, 'Lô A');
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ ...query, lot: 'Lô A' });
      choose(t, 'Chưa có lô');
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ ...query, noLot: 'true' });
      await t.go({ ...query, lot: 'Lô A' });
      choose(t, 'Tất cả lô');
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual(query);
    });
    it('offers every lot and keeps one from the URL that differs in spelling', async () => {
      const t = await setup('OWNER', { lot: 'lô  a' });
      expect(t.api.lots).not.toHaveBeenCalled();
      expect(lotSelect(t)).toBeNull();
      t.button('Bộ lọc').click();
      await t.settle();
      expect(chosen(t)).toBe('Lô A');
      await t.go({ lot: 'Lô cũ' });
      expect(chosen(t)).toBe('Lô cũ');
      await t.go({ noLot: 'true' });
      expect(chosen(t)).toBe('Chưa có lô');
    });
    it('clears lot and book-added days from the card and from Xóa lọc', async () => {
      const t = await setup('OWNER', { q: 'Lan', lot: 'Lô A' });
      const navigate = spy();
      const card = () => t.el.querySelector<HTMLButtonElement>('app-order-day-sales button.day-card')!;
      expect(card().getAttribute('aria-pressed')).toBe('true');
      card().click();
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Lan' });
      await t.go({ q: 'Lan', noLot: 'true', soldFrom: '2026-12-01', soldTo: '2026-12-02' });
      card().click();
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Lan' });
      t.button('Xóa lọc').click();
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'Lan' });
    });
    it('keeps the order dates when the card only drops the lot', async () => {
      const t = await setup('OWNER', { lot: 'Lô A', createdFrom: '2026-12-01', createdTo: '2026-12-05' });
      const navigate = spy();
      t.el.querySelector<HTMLButtonElement>('app-order-day-sales button.day-card')!.click();
      expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ createdFrom: '2026-12-01', createdTo: '2026-12-05' });
    });
    it('counts all dates for a lot without a book-added range', async () => {
      const t = await setup('OWNER', { lot: 'Lô A', createdFrom: '2026-12-01', createdTo: '2026-12-05' });
      expect(t.api.salesSummary).toHaveBeenLastCalledWith({ lot: 'Lô A', createdFrom: '2026-12-01', createdTo: '2026-12-05', all: 'true' });
      expect(t.api.list).toHaveBeenLastCalledWith(expect.objectContaining({ lot: 'Lô A' }));
    });
    it('marks the filter button while a lot is active', async () => {
      const t = await setup('OWNER', { lot: 'Lô A' });
      expect(t.el.querySelector('.filter-dot')).not.toBeNull();
      expect(t.text(t.button('Bộ lọc'))).toBe('Bộ lọc (đang lọc lô)');
      await t.go({ lot: 'Lô A', createdFrom: '2026-12-01', createdTo: '2026-12-05' });
      expect(t.text(t.button('Bộ lọc'))).toBe('Bộ lọc (đang lọc ngày, lô)');
    });
  });
  it('keeps the list usable when the day sales cards fail', async () => {
    const t = await setup();
    t.api.salesSummary.mockReturnValue(throwError(() => new Error('500')));
    await t.go({ soldFrom: '2026-12-01', soldTo: '2026-12-02' });
    expect(t.el.textContent).toContain('Không tải được');
    expect(t.el.querySelectorAll('tbody tr').length).toBeGreaterThan(0);
  });
  it('shows no day sales cards to staff', async () => {
    const t = await setup('STAFF');
    expect(t.el.querySelector('app-order-day-sales')).toBeNull();
    expect(t.api.salesSummary).not.toHaveBeenCalled();
  });
  it('colours packing orders whose books are all checked and says how long the others wait', async () => {
    const { f, api, c } = await show({});
    const base = page('DH-000001').items[0];
    const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
    const order = (id: string, over: object) => ({ ...base, id, keepWarning: '', status: 'READY_TO_SHIP', itemLines: 5, ...over });
    api.list.mockReturnValue(
      of({
        ...page('DH-000001'),
        items: [
          order('1', { checkedLines: 5, packingSince: ago(2) }),
          order('2', { checkedLines: 3, packingSince: ago(2) }),
          order('3', { checkedLines: 0, packingSince: ago(0) }),
          order('4', { status: 'COMPLETED', checkedLines: 5, packingSince: null }),
        ],
      }),
    );
    c.refresh();
    await f.whenStable();
    f.detectChanges();
    const rows = Array.from(f.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLElement>);
    expect(rows.map((r) => r.classList.contains('books-checked'))).toEqual([true, false, false, false]);
    expect(rows.map((r) => r.querySelector('.check-line')?.textContent?.trim() ?? null)).toEqual([
      'Đã đối chiếu',
      'Đối chiếu 3/5 · Chờ 2 ngày',
      'Đối chiếu 0/5',
      null,
    ]);
    document.body.appendChild(f.nativeElement);
    expect(getComputedStyle(rows[0]).backgroundColor).toBe('rgb(255, 237, 213)');
    expect(getComputedStyle(rows[0].querySelector('.badge')!).backgroundColor).toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(rows[0].querySelector('.check-line')!).color).toBe('rgb(154, 52, 18)');
  });
  it('switches between checked and unchecked packing orders', async () => {
    const { f, api, params } = await setup('OWNER', { nhom: 'dang-dong-goi', packing: 'UNCHECKED' });
    expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ group: 'PACKING', packing: 'UNCHECKED' }));
    const pressed = Array.from(f.nativeElement.querySelectorAll('.order-subs [aria-pressed="true"]') as NodeListOf<HTMLElement>);
    expect(pressed.map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Chưa đối chiếu 3']);
    const tab = Array.from(f.nativeElement.querySelectorAll('.order-tabs a') as NodeListOf<HTMLAnchorElement>).find((a) => a.textContent!.includes('Đang keep'))!;
    expect(tab.getAttribute('href')).not.toContain('packing');
    expect(params).toBeTruthy();
  });
  it('highlights completed overpaid orders with excess deposit note and clears when paid matches total', async () => {
    const t = await setup();
    const base = page('DH-000001').items[0];
    t.api.list.mockReturnValue(
      of({
        ...page('DH-000001'),
        items: [
          {
            ...base,
            id: '10',
            orderCode: 'DH-000060',
            status: 'COMPLETED',
            totals: { ...base.totals, orderTotal: 115000, paidAmount: 205000, balance: -90000, provisional: false, paymentStatus: 'OVERPAID' },
          },
          {
            ...base,
            id: '11',
            orderCode: 'DH-000052',
            status: 'COMPLETED',
            totals: { ...base.totals, orderTotal: 175000, paidAmount: 175000, balance: 0, provisional: false, paymentStatus: 'PAID' },
          },
          {
            ...base,
            id: '12',
            orderCode: 'DH-000058',
            status: 'COMPLETED',
            totals: { ...base.totals, orderTotal: 250000, paidAmount: 50000, balance: 200000, provisional: false, paymentStatus: 'PARTIALLY_PAID' },
          },
          {
            ...base,
            id: '13',
            orderCode: 'DH-000099',
            status: 'KEEPING',
            totals: { ...base.totals, orderTotal: 100000, paidAmount: 150000, balance: -50000, provisional: false, paymentStatus: 'OVERPAID' },
          },
        ],
      }),
    );
    await t.go({ nhom: 'hoan-tat' });
    const rows = Array.from(t.el.querySelectorAll('tbody tr'));
    expect(rows[0].classList.contains('overpaid')).toBe(true);
    expect(t.text(rows[0].querySelector('td:nth-child(6) .overpaid-note'))).toMatch(/^Dư 90\.000\s?đ$/);
    expect(rows[1].classList.contains('overpaid')).toBe(false);
    expect(rows[1].querySelector('.overpaid-note')).toBeNull();
    expect(rows[2].classList.contains('overpaid')).toBe(false);
    expect(rows[3].classList.contains('overpaid')).toBe(false);

    await t.go({});
    expect(t.el.querySelectorAll('tbody tr.overpaid')).toHaveLength(1);
  });
  it('mentions book search in placeholder and shows matched books summary up to two titles', async () => {
    const t = await setup();
    const input = t.el.querySelector('input[type="search"]') as HTMLInputElement;
    expect(input.placeholder).toContain('tên/mã sách');

    const base = page('DH-000001').items[0];
    expect(t.el.querySelector('.matched-books')).toBeNull();

    t.api.list.mockReturnValue(
      of({
        ...page('DH-000001'),
        items: [
          {
            ...base,
            id: '21',
            orderCode: 'DH-000021',
            matchedItems: [
              { title: 'Fun to learn french', quantity: 1, bookCode: null, lotLabel: 'T7 - 2026' },
            ],
          },
          {
            ...base,
            id: '22',
            orderCode: 'DH-000022',
            matchedItems: [
              { title: 'Book 1', quantity: 1, bookCode: 'MM-000001', lotLabel: null },
              { title: 'Book 2', quantity: 2, bookCode: null, lotLabel: null },
              { title: 'Book 3', quantity: 1, bookCode: null, lotLabel: null },
              { title: 'Book 4', quantity: 1, bookCode: null, lotLabel: null },
            ],
          },
          {
            ...base,
            id: '23',
            orderCode: 'DH-000023',
            matchedItems: [],
          },
        ],
      }),
    );
    t.c.refresh();
    await t.settle();

    const rows = Array.from(t.el.querySelectorAll('tbody tr'));
    const seen = (e: Element | null) => t.text(e?.querySelector('.matched-list') ?? null);
    expect(seen(rows[0].querySelector('.matched-books'))).toBe('Fun to learn french ×1');
    expect(seen(rows[1].querySelector('.matched-books'))).toBe('Book 1 ×1, Book 2 ×2 (+2 cuốn khác)');
    expect(t.el.textContent).not.toContain('Khớp sách');
    expect(t.text(rows[0].querySelector('.matched-books .sr-only'))).toBe('Sách khớp:');
    expect(rows[2].querySelector('.matched-books')).toBeNull();
  });
});
describe('OrderList sold-books Excel export', () => {
  const today = shopDay();
  const open = async (t: Awaited<ReturnType<typeof setup>>) => {
    await t.header('Xuất Excel');
  };
  const input = (t: Awaited<ReturnType<typeof setup>>, label: string) =>
    Array.from(t.el.querySelectorAll('.sales-export label'))
      .find((l) => (l.textContent ?? '').includes(label))!
      .querySelector('input') as HTMLInputElement;
  const set = async (t: Awaited<ReturnType<typeof setup>>, label: string, v: string) => {
    const i = input(t, label);
    i.value = v;
    i.dispatchEvent(new Event('input'));
    await t.settle();
  };
  const fail = (status: number, error: unknown = null) =>
    throwError(() => new HttpErrorResponse({ status, error }));

  it('stays open after the menu click that opened it, closes on a click elsewhere', async () => {
    const t = await setup();
    document.body.appendChild(t.el);
    await open(t);
    expect(t.el.querySelector('.sales-export')).not.toBeNull();
    input(t, 'Từ ngày').click();
    await t.settle();
    expect(t.el.querySelector('.sales-export')).not.toBeNull();
    document.body.click();
    await t.settle();
    expect(t.el.querySelector('.sales-export')).toBeNull();
    t.el.remove();
  });

  it('hides the button from STAFF', async () => {
    const t = await setup('STAFF');
    expect(t.more()).toBeNull();
  });

  it('opens a popover with both dates defaulting to the shop day', async () => {
    const t = await setup();
    await open(t);
    const from = input(t, 'Từ ngày'), to = input(t, 'Đến ngày');
    expect(from.type).toBe('date');
    expect(to.type).toBe('date');
    expect(from.value).toBe(today);
    expect(to.value).toBe(today);
  });

  it('closes on Cancel and Escape, returning focus to the button', async () => {
    const t = await setup();
    document.body.appendChild(t.el);
    await open(t);
    t.button('Hủy').click();
    await t.settle();
    expect(t.el.querySelector('.sales-export')).toBeNull();
    expect(document.activeElement).toBe(t.more());
    await open(t);
    input(t, 'Từ ngày').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await t.settle();
    expect(t.el.querySelector('.sales-export')).toBeNull();
    expect(document.activeElement).toBe(t.more());
    t.el.remove();
  });

  it('focuses Từ ngày on open and Escape on the toggle closes and keeps focus there', async () => {
    const t = await setup();
    document.body.appendChild(t.el);
    await open(t);
    await t.settle();
    expect(document.activeElement).toBe(input(t, 'Từ ngày'));
    t.more().focus();
    t.more().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await t.settle();
    expect(t.el.querySelector('.sales-export')).toBeNull();
    expect(document.activeElement).toBe(t.more());
    t.el.remove();
  });

  it('asks for both dates when one is empty, without calling the API', async () => {
    const t = await setup();
    await open(t);
    await set(t, 'Từ ngày', '');
    t.button('Tải file').click();
    await t.settle();
    expect(t.api.excelExport).not.toHaveBeenCalled();
    expect(t.text(t.el.querySelector('.sales-export [role="alert"]'))).toBe('Chọn đủ Từ ngày và Đến ngày');
    await set(t, 'Từ ngày', '2026-11-01');
    await set(t, 'Đến ngày', '');
    t.button('Tải file').click();
    await t.settle();
    expect(t.api.excelExport).not.toHaveBeenCalled();
    expect(t.text(t.el.querySelector('.sales-export [role="alert"]'))).toBe('Chọn đủ Từ ngày và Đến ngày');
  });

  it.each([
    ['attachment; filename="me-may-sach-da-ban-20261101-20261130.xlsx"', 'me-may-sach-da-ban-20261101-20261130.xlsx'],
    [null, 'me-may-don-hang.xlsx'],
  ])('downloads the file using Content-Disposition %s', async (header, name) => {
    const t = await setup();
    t.api.excelExport.mockReturnValue(
      of(new HttpResponse({ body: new Blob(['x']), headers: new HttpHeaders(header ? { 'Content-Disposition': header } : {}) })),
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe(name);
    });
    document.body.appendChild(t.el);
    try {
      await open(t);
      await set(t, 'Từ ngày', '2026-11-01');
      await set(t, 'Đến ngày', '2026-11-30');
      t.button('Tải file').click();
      await t.settle();
      expect(t.api.excelExport).toHaveBeenCalledWith({ from: '2026-11-01', to: '2026-11-30', statuses: ['DRAFT', 'KEEPING', 'READY_TO_SHIP', 'COMPLETED'] });
      expect(click).toHaveBeenCalledOnce();
      expect(t.el.querySelector('.sales-export')).toBeNull();
      expect(document.activeElement).toBe(t.more());
    } finally {
      t.el.remove();
      click.mockRestore();
    }
  });

  it('refuses a reversed range without calling the API', async () => {
    const t = await setup();
    await open(t);
    await set(t, 'Từ ngày', '2026-11-30');
    await set(t, 'Đến ngày', '2026-11-01');
    t.button('Tải file').click();
    await t.settle();
    expect(t.api.excelExport).not.toHaveBeenCalled();
    expect(t.text(t.el.querySelector('.sales-export [role="alert"]'))).toBe('Từ ngày phải trước hoặc bằng Đến ngày');
  });

  it.each([
    ['400 server message', 400, new Blob([JSON.stringify({ fieldErrors: { range: ['Khoảng ngày tối đa 366 ngày.'] } })]), 'Khoảng ngày tối đa 366 ngày.'],
    ['400 plain object', 400, { fieldErrors: { range: ['Sai khoảng ngày.'] } }, 'Sai khoảng ngày.'],
    ['400 without message', 400, null, 'Không xuất được file. Vui lòng thử lại.'],
    ['403', 403, null, 'Chỉ chủ tiệm được xuất Excel.'],
    ['500', 500, null, 'Không xuất được file. Vui lòng thử lại.'],
  ])('shows the right alert for %s', async (_n, status, body, message) => {
    const t = await setup();
    t.api.excelExport.mockReturnValue(fail(status, body));
    await open(t);
    t.button('Tải file').click();
    await t.settle();
    await t.settle();
    expect(t.text(t.el.querySelector('.sales-export [role="alert"]'))).toBe(message);
  });

  it('locks the button while downloading', async () => {
    const t = await setup();
    await open(t);
    t.button('Tải file').click();
    await t.settle();
    expect(t.api.excelExport).toHaveBeenCalledOnce();
    expect(t.button('Đang tải').disabled).toBe(true);
    t.button('Đang tải').click();
    expect(t.api.excelExport).toHaveBeenCalledOnce();
  });

  it('closes on Escape during a download and returns focus to the button', async () => {
    const t = await setup();
    document.body.appendChild(t.el);
    await open(t);
    t.button('Tải file').click();
    await t.settle();
    input(t, 'Từ ngày').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await t.settle();
    expect(t.el.querySelector('.sales-export')).toBeNull();
    expect(document.activeElement).toBe(t.more());
    t.el.remove();
  });
  describe('closed during the download', () => {
    async function closedEarly() {
      const reply = new Subject<HttpResponse<Blob>>();
      const t = await setup();
      t.api.excelExport.mockReturnValue(reply);
      document.body.appendChild(t.el);
      await open(t);
      t.button('Tải file').click();
      await t.settle();
      t.button('Hủy').click();
      await t.settle();
      return { ...t, reply };
    }
    it('says so in the menu', async () => {
      const t = await closedEarly();
      t.more().click();
      await t.settle();
      expect(t.button('Đang tải file Excel…').disabled).toBe(true);
      t.reply.error(new HttpErrorResponse({ status: 0 }));
      await t.settle();
      expect(t.button('Xuất Excel').disabled).toBe(false);
      t.el.remove();
    });
    it('comes back with the reason when it failed', async () => {
      const t = await closedEarly();
      t.reply.error(new HttpErrorResponse({ status: 0 }));
      await t.settle();
      expect(t.text(t.el.querySelector('.sales-export [role="alert"]'))).toBe('Không xuất được file. Vui lòng thử lại.');
      t.el.remove();
    });
    it('leaves the focus where the owner went meanwhile', async () => {
      const t = await closedEarly();
      vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }));
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      const search = t.el.querySelector<HTMLInputElement>('.search input')!;
      search.focus();
      t.reply.next(new HttpResponse({ body: new Blob(['x']) }));
      await t.settle();
      expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(search);
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      t.el.remove();
    });
  });
  it('renders Facebook and Instagram customer channel labels', async () => {
    const t = await setup();
    const base = page('DH-000001').items[0];
    t.api.list.mockReturnValue(
      of({
        ...page('DH-000001'),
        items: [
          { ...base, id: '1', customerChannel: { type: 'FACEBOOK', value: 'Hương Thi' } },
          { ...base, id: '2', customerChannel: { type: 'INSTAGRAM', value: '@huong.ig' } },
        ],
      }),
    );
    t.c.refresh();
    await t.settle();
    const rows = Array.from(t.el.querySelectorAll('tbody tr')) as HTMLElement[];
    expect(rows[0].textContent).toContain('Facebook: Hương Thi');
    expect(rows[1].textContent).toContain('Instagram: @huong.ig');
  });
});
describe('OrderList Excel export choices', () => {
  const today = shopDay();
  const open = async (t: Awaited<ReturnType<typeof setup>>) => {
    await t.header('Xuất Excel');
  };
  const form = (t: Awaited<ReturnType<typeof setup>>) => t.el.querySelector('.sales-export') as HTMLElement;
  const field = (t: Awaited<ReturnType<typeof setup>>, label: string) =>
    Array.from(form(t).querySelectorAll('label'))
      .find((l) => (l.textContent ?? '').includes(label))
      ?.querySelector('input') as HTMLInputElement | undefined;
  const chip = (t: Awaited<ReturnType<typeof setup>>, label: string) =>
    Array.from(form(t).querySelectorAll<HTMLButtonElement>('.export-presets button')).find((b) => t.text(b) === label)!;
  const days = (n: number) => {
    const d = new Date(today + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  };
  const submit = async (t: Awaited<ReturnType<typeof setup>>) => {
    t.api.excelExport.mockReturnValue(of(new HttpResponse({ body: new Blob(['x']) })));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    t.button('Tải file').click();
    await t.settle();
    click.mockRestore();
  };

  it('explains the date and the re-import, defaults to today and all four statuses', async () => {
    const t = await setup();
    await open(t);
    expect(t.text(form(t))).toContain('Lọc theo Ngày bán (mặc định là ngày thêm sách vào đơn)');
    expect(t.text(form(t))).toContain('Sách của đơn Nháp và Đang keep sửa được trong file rồi Nhập lại.');
    expect(chip(t, 'Hôm nay').getAttribute('aria-pressed')).toBe('true');
    for (const s of ['Nháp', 'Đang keep', 'Đóng gói', 'Hoàn tất']) expect(field(t, s)!.checked).toBe(true);
    expect(field(t, 'Đang lọc')).toBeUndefined();
    await submit(t);
    expect(t.api.excelExport).toHaveBeenCalledWith({ from: today, to: today, statuses: ['DRAFT', 'KEEPING', 'READY_TO_SHIP', 'COMPLETED'] });
  });

  it('fills the range from Hôm qua and 7 ngày; typing a date clears the chip', async () => {
    const t = await setup();
    await open(t);
    chip(t, 'Hôm qua').click();
    await t.settle();
    expect([field(t, 'Từ ngày')!.value, field(t, 'Đến ngày')!.value]).toEqual([days(1), days(1)]);
    chip(t, '7 ngày').click();
    await t.settle();
    expect([field(t, 'Từ ngày')!.value, field(t, 'Đến ngày')!.value]).toEqual([days(6), today]);
    expect(chip(t, '7 ngày').getAttribute('aria-pressed')).toBe('true');
    const from = field(t, 'Từ ngày')!;
    from.value = '2026-11-02';
    from.dispatchEvent(new Event('input'));
    await t.settle();
    expect(form(t).querySelector('.export-presets [aria-pressed="true"]')).toBeNull();
  });

  it('Tất cả hides the dates and sends all', async () => {
    const t = await setup();
    await open(t);
    chip(t, 'Tất cả').click();
    await t.settle();
    expect(field(t, 'Từ ngày')).toBeUndefined();
    await submit(t);
    expect(t.api.excelExport).toHaveBeenCalledWith({ all: true, statuses: ['DRAFT', 'KEEPING', 'READY_TO_SHIP', 'COMPLETED'] });
  });

  it('offers the searched customer, chosen by default, and can export everyone', async () => {
    const t = await setup('OWNER', { q: 'synthetic' });
    await open(t);
    expect(t.text(form(t))).toContain('Đang lọc: Synthetic reader');
    expect(field(t, 'Đang lọc')!.checked).toBe(true);
    await submit(t);
    expect(t.api.excelExport).toHaveBeenLastCalledWith(expect.objectContaining({ customerId: '3' }));
    await open(t);
    field(t, 'Tất cả khách')!.click();
    await t.settle();
    await submit(t);
    expect(t.api.excelExport.mock.lastCall![0]).not.toHaveProperty('customerId');
  });

  it('offers no customer when the search finds several customers', async () => {
    const t = await setup('OWNER', { q: 'reader' });
    const item = page('DH-000001').items[0];
    t.api.list.mockReturnValue(of({ ...page('DH-000001'), items: [item, { ...item, id: '2', customerId: '4' }], totalElements: 2 }));
    await t.go({ q: 'readers' });
    await open(t);
    expect(field(t, 'Đang lọc')).toBeUndefined();
  });

  it('sends only the ticked statuses and blocks download with none', async () => {
    const t = await setup();
    await open(t);
    field(t, 'Đóng gói')!.click();
    field(t, 'Hoàn tất')!.click();
    await t.settle();
    await submit(t);
    expect(t.api.excelExport).toHaveBeenCalledWith(expect.objectContaining({ statuses: ['DRAFT', 'KEEPING'] }));
    await open(t);
    field(t, 'Nháp')!.click();
    field(t, 'Đang keep')!.click();
    await t.settle();
    expect(t.button('Tải file').disabled).toBe(true);
  });

  it('links to the re-import page', async () => {
    const t = await setup();
    t.more().click();
    t.f.detectChanges();
    expect(t.el.querySelector('[href="/admin/orders/nhap-doi-chieu"]')?.textContent).toContain('Nhập lại');
  });
});
function f(t: { f: { detectChanges(): void } }) {
  t.f.detectChanges();
}
