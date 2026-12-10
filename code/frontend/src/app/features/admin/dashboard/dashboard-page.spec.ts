import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { CREATE_CHART } from './chart-options';
import { DashboardApi } from './dashboard-api';
import { Dashboard } from './dashboard-models';
import { DashboardPage, percentChange } from './dashboard-page';

const metric = (value: number, previous: number, today: number) => ({ value, previous, today });
const dashboard = (patch: Partial<Dashboard> = {}): Dashboard => ({
  from: '2026-12-01', to: '2026-12-03', previousFrom: '2026-11-01', previousTo: '2026-11-03', weekly: false,
  revenue: metric(42_600_000, 38_000_000, 2_100_000),
  customers: metric(1284, 1234, 6),
  orders: metric(318, 328, 14),
  visits: metric(900, 0, 40),
  books: { selling: 0, added: 0, addedPrevious: 0 },
  revenueSeries: [], trafficSeries: [], weekdayBooks: [0, 0, 0, 0, 0, 0, 0],
  topSelling: [
    { bookCode: 'MM001', bookCopyId: '77', title: 'Dế Mèn', outside: false, coverUrl: null, quantity: 3, revenue: 150000 },
    { bookCode: null, bookCopyId: null, title: 'Sách lạ', outside: true, coverUrl: null, quantity: 1, revenue: 50000 },
  ],
  topViewed: [{ bookCode: 'MM002', bookCopyId: '78', title: 'Tấm Cám', coverUrl: null, views: 12 }],
  todo: { keepAttention: 5, keepOverdue: 2, readyToShip: 8, readyUnchecked: 5 },
  countingSince: '2026-12-01',
  ...patch,
});

async function setup(
  role: 'OWNER' | 'STAFF' = 'OWNER',
  load: () => Observable<Dashboard> = () => of(dashboard()),
  url = '/',
) {
  const query = Object.fromEntries(new URL(url, 'http://x').searchParams);
  const params = new BehaviorSubject(convertToParamMap(query));
  const api = { load: vi.fn((..._args: string[]) => load()) };
  TestBed.configureTestingModule({
    imports: [DashboardPage],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { queryParamMap: params } },
      { provide: AuthService, useValue: { user: signal({ id: 1, email: 'o@test', role }), epoch: signal(0) } },
      { provide: DashboardApi, useValue: api },
      { provide: CREATE_CHART, useValue: () => ({ destroy: vi.fn(), update: vi.fn(), data: {} }) },
    ],
  });
  if (url !== '/') await TestBed.inject(Router).navigateByUrl(url);
  const f = TestBed.createComponent(DashboardPage);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const text = (sel: string) => (el.querySelector(sel)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return { f, el, api, params, text };
}

describe('DashboardPage', () => {
  it('shows the welcome card to STAFF without calling the API', async () => {
    const { el, api } = await setup('STAFF');
    expect(el.textContent).toContain('Quản trị sách');
    expect(api.load).not.toHaveBeenCalled();
  });

  it('shows four cards in order', async () => {
    const { el, text } = await setup('OWNER', () => of(dashboard({ books: { selling: 1234, added: 6, addedPrevious: 4 } })));
    const ids = Array.from(el.querySelectorAll('.cards > [data-tile]')).map((c) => c.getAttribute('data-tile'));
    expect(ids).toEqual(['visits', 'books', 'customers', 'orders']);
    expect(text('[data-tile=books] .big')).toBe('1.234');
    expect(text('[data-tile=books] .delta')).toBe('▲ 50%');
    expect(text('[data-tile=books]')).toContain('+6 mã mới trong kỳ');
    expect(text('[data-tile=customers]')).toContain('+6 hôm nay');
    expect(text('[data-tile=orders]')).toContain('▼ 3%');
    expect(text('[data-tile=visits]')).toContain('+40 hôm nay');
    expect(el.querySelector('[data-tile=visits]')!.getAttribute('aria-label')).toBe('Lượt truy cập 900, chưa có kỳ trước để so, +40 hôm nay — xem biểu đồ');
    expect(el.querySelectorAll('.cards svg[aria-hidden=true]').length).toBe(4);
  });

  it('cards link to their pages', async () => {
    const { el } = await setup();
    const href = (id: string) => el.querySelector(`a[data-tile=${id}]`)!.getAttribute('href');
    expect(href('books')).toBe('/admin/sach');
    expect(href('customers')).toBe('/admin/customers');
    expect(href('orders')).toBe('/admin/orders');
  });

  it('visits card scrolls to the traffic chart and keeps the period', async () => {
    const query = { ky: 'tuy-chon', tu: '2026-11-01', den: '2026-11-15' };
    const { el } = await setup('OWNER', undefined, '/?ky=tuy-chon&tu=2026-11-01&den=2026-11-15');
    const link = el.querySelector<HTMLAnchorElement>('a[data-tile=visits]')!;
    const url = new URL(link.getAttribute('href')!, 'http://x');
    expect(url.hash).toBe('#truy-cap');
    expect(Object.fromEntries(url.searchParams)).toEqual(query);
    const target = el.querySelector<HTMLElement>('#truy-cap')!;
    expect(target.getAttribute('data-tile')).toBe('traffic');
    target.scrollIntoView = vi.fn();
    link.dispatchEvent(new MouseEvent('click', { ctrlKey: true, bubbles: true, cancelable: true }));
    expect(target.scrollIntoView).not.toHaveBeenCalled();
    link.click();
    expect(target.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(target);
  });

  it('revenue card shows the compact total with the full amount for assistive tech', async () => {
    const { el, text } = await setup('OWNER', () => of(dashboard({ revenue: metric(8_410_000, 6_200_000, 0) })));
    const total = el.querySelector<HTMLAnchorElement>('[data-tile=revenue-chart] a.total')!;
    expect(total.getAttribute('href')).toBe('/admin/orders');
    expect(text('[data-tile=revenue-chart] .big')).toBe('8tr4');
    expect(el.querySelector('[data-tile=revenue-chart] .big')!.getAttribute('title')).toBe('8.410.000đ');
    expect(total.getAttribute('aria-label')).toContain('8.410.000đ');
    expect(text('[data-tile=revenue-chart] .total')).toContain('▲ 36%');
    expect(text('[data-tile=revenue-chart] .total')).toContain('so với 6tr2 kỳ trước');
    expect(text('[data-tile=revenue-chart] .total')).toContain('Hôm nay 0đ');
    expect(total.querySelector('app-revenue-chart')).toBeNull();
    expect(el.querySelector('[data-tile=revenue-chart] app-revenue-chart')).not.toBeNull();
  });

  it('hides the comparison line when the previous revenue is zero', async () => {
    const { text } = await setup('OWNER', () => of(dashboard({ revenue: metric(100, 0, 0) })));
    expect(text('[data-tile=revenue-chart] .delta')).toBe('—');
    expect(text('[data-tile=revenue-chart] .total')).not.toContain('so với');
    expect(text('[data-tile=revenue-chart] .total')).not.toContain('%');
  });

  it('lays out the chart rows in order without the old sparkline tile', async () => {
    const { el } = await setup();
    const ids = Array.from(el.querySelectorAll('.grid > [data-tile]')).map((c) => c.getAttribute('data-tile'));
    expect(ids).toEqual(['revenue-chart', 'weekday', 'traffic', 'top-viewed', 'top-selling']);
    expect(el.querySelector('[data-tile=revenue]')).toBeNull();
  });

  it('rounds the change per ruling R1', () => {
    expect(percentChange(metric(1, 3, 0))).toBe(-67);
    expect(percentChange(metric(5, 4, 0))).toBe(25);
    expect(percentChange(metric(4, 4, 0))).toBe(0);
  });

  it('links the todo strip to the order tabs', async () => {
    const { el } = await setup();
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('.todo a'));
    expect(links[0].textContent!.replace(/\s+/g, ' ')).toContain('5 đơn keep cần chú ý (2 quá hạn)');
    expect(links[0].getAttribute('href')).toBe('/admin/orders?nhom=dang-keep');
    expect(links[1].textContent!.replace(/\s+/g, ' ')).toContain('8 đơn đang đóng gói (5 chưa đối chiếu)');
    expect(links[1].getAttribute('href')).toBe('/admin/orders?nhom=dang-dong-goi');
  });

  it('writes the chosen period to the query string', async () => {
    const { f, el } = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const select = el.querySelector('select')!;
    select.value = '7-ngay';
    select.dispatchEvent(new Event('change'));
    f.detectChanges();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { ky: '7-ngay' } }));
  });

  it('reloads when the period in the URL changes', async () => {
    const { f, api, params } = await setup();
    params.next(convertToParamMap({ ky: 'thang-truoc' }));
    f.detectChanges();
    await f.whenStable();
    expect(api.load).toHaveBeenCalledTimes(2);
    expect(api.load.mock.calls[1][0]).toMatch(/-01$/);
  });

  it('shows an error with retry in every tile and retries', async () => {
    let fail = true;
    const { f, el, api } = await setup('OWNER', () => (fail ? throwError(() => new Error('x')) : of(dashboard())));
    const tiles = ['visits', 'books', 'customers', 'orders', 'revenue-chart', 'weekday', 'traffic', 'top-selling', 'top-viewed'];
    for (const t of tiles) expect(el.querySelector(`[data-tile=${t}]`)!.textContent).toContain('Không tải được — Thử lại');
    fail = false;
    el.querySelector<HTMLButtonElement>('[data-tile=revenue-chart] button')!.click();
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(api.load).toHaveBeenCalledTimes(2);
    expect(el.querySelector('[data-tile=revenue-chart] .big')!.textContent).toContain('42tr6');
    expect(el.querySelector('a[data-tile=orders]')).not.toBeNull();
  });

  it('shows skeletons while loading', async () => {
    const { el } = await setup('OWNER', () => NEVER);
    for (const t of ['visits', 'books', 'revenue-chart', 'traffic']) {
      expect(el.querySelector(`[data-tile=${t}] .skeleton`)).not.toBeNull();
    }
    expect(el.querySelector('a[data-tile]')).toBeNull();
  });

  it('explains visits when counting has not started', async () => {
    const { text } = await setup('OWNER', () => of(dashboard({ countingSince: null })));
    expect(text('[data-tile=visits]')).toContain('Bắt đầu đếm từ khi triển khai');
    expect(text('[data-tile=traffic]')).toContain('Bắt đầu đếm từ khi triển khai');
  });

  it('shows the counting start date when the period begins before it', async () => {
    const { el, text } = await setup('OWNER', () => of(dashboard({ countingSince: '2026-12-02' })));
    expect(text('[data-tile=visits]')).toContain('Đếm từ 02/12/2026');
    expect(el.querySelector('[data-tile=visits]')!.getAttribute('aria-label')).toContain('+40 hôm nay, đếm từ 02/12/2026 — xem biểu đồ');
    expect(text('[data-tile=traffic]')).toContain('Đếm từ 02/12/2026');
    expect(text('[data-tile=top-viewed]')).toContain('Đếm từ 02/12/2026');
  });

  it('hides the counting start date when the period starts on or after it', async () => {
    const { text } = await setup();
    expect(text('[data-tile=visits]')).not.toContain('Đếm từ');
    expect(text('[data-tile=top-viewed]')).not.toContain('Đếm từ');
  });

  it('links website sellers to the book editor and tags outside books', async () => {
    const { el } = await setup();
    const rows = el.querySelectorAll('[data-tile=top-selling] li');
    expect(rows[0].querySelector('a')!.getAttribute('href')).toBe('/admin/sach/77');
    expect(rows[1].querySelector('a')).toBeNull();
    expect(rows[1].textContent).toContain('Sách ngoài');
    expect(rows[0].querySelector('.code')!.textContent).toBe('MM001');
    expect(rows[0].querySelector('.qty')!.textContent).toBe('3 cuốn');
    expect(rows[0].querySelector('.rev')!.textContent).toBe('150.000đ');
    expect(el.querySelector('[data-tile=top-viewed] a')!.getAttribute('href')).toBe('/admin/sach/78');
  });

  it('renders the three charts once data is ready', async () => {
    const { el } = await setup();
    for (const tag of ['app-revenue-chart', 'app-traffic-chart', 'app-weekday-chart']) {
      expect(el.querySelectorAll(tag).length).toBe(1);
    }
  });
});
