import { CoverThumb } from '../../../shared/cover-thumb/cover-thumb';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { shopDay } from '../../../shared/date-presets/date-presets';
import { vnd } from '../orders/order-values';
import { Overview } from '../overview';
import { shortMoney } from './chart-options';
import { RevenueChart } from './revenue-chart';
import { TrafficChart } from './traffic-chart';
import { WeekdayChart } from './weekday-chart';
import { DashboardApi } from './dashboard-api';
import { Dashboard, Metric } from './dashboard-models';
import { PERIOD_OPTIONS, PeriodKey, periodFromQuery } from './dashboard-period';

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Dashboard };
type CardId = 'visits' | 'books' | 'customers' | 'orders';
const number = new Intl.NumberFormat('vi-VN');

/** Spec §3–4.5: top row order, link targets and the action named in each link. */
const CARDS: { id: CardId; title: string; link: string[]; action: string }[] = [
  { id: 'visits', title: 'Lượt truy cập', link: [], action: 'xem biểu đồ' },
  { id: 'books', title: 'Mã sách đang bán', link: ['/admin/sach'], action: 'xem danh sách sách' },
  { id: 'customers', title: 'Khách', link: ['/admin/customers'], action: 'xem khách' },
  { id: 'orders', title: 'Đơn hàng', link: ['/admin/orders'], action: 'xem đơn hàng' },
];

/** Ruling R1: whole-percent change; no base to compare with gives null (shown as "—"). */
export function percentChange(m: Metric): number | null {
  return m.previous === 0 ? null : Math.round(((m.value - m.previous) / m.previous) * 100);
}

@Component({
  selector: 'app-dashboard-page',
  imports: [CoverThumb, RouterLink, Overview, NgTemplateOutlet, RevenueChart, TrafficChart, WeekdayChart],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
})
export class DashboardPage {
  private readonly api = inject(DashboardApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly owner = inject(AuthService).user()?.role === 'OWNER';
  readonly options = PERIOD_OPTIONS;
  readonly cards = CARDS;
  readonly today = shopDay();
  readonly period = toSignal(
    this.route.queryParamMap.pipe(map((q) => periodFromQuery(q))),
    { initialValue: periodFromQuery({ get: () => null }) },
  );
  private readonly reloads = signal(0);
  readonly state = toSignal(
    toObservable(computed(() => ({ p: this.period(), n: this.reloads() }))).pipe(
      switchMap(({ p }) =>
        !this.owner
          ? of<State>({ status: 'loading' })
          : this.api.load(p.from, p.to).pipe(
              map((data): State => ({ status: 'ready', data })),
              catchError(() => of<State>({ status: 'error' })),
              startWith<State>({ status: 'loading' }),
            ),
      ),
      takeUntilDestroyed(),
    ),
    { initialValue: { status: 'loading' } as State },
  );
  readonly data = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.data : null;
  });

  retry() {
    this.reloads.update((n) => n + 1);
  }

  choose(key: string) {
    const p = this.period();
    this.go(key === 'tuy-chon' ? { ky: key, tu: p.from, den: p.to } : { ky: key as PeriodKey });
  }
  custom(from: string, to: string) {
    if (from && to) this.go({ ky: 'tuy-chon', tu: from, den: to });
  }
  private go(queryParams: Record<string, string>) {
    void this.router.navigate([], { relativeTo: this.route, queryParams });
  }

  /** dd/MM/yyyy when the period starts before counting did, so low early numbers are explained. */
  since(d: Dashboard) {
    if (!d.countingSince || d.from >= d.countingSince) return null;
    return d.countingSince.split('-').reverse().join('/');
  }

  /** Router anchor scrolling is off app-wide, so the visits card scrolls to the chart itself. */
  scrollTo(id: string, e?: MouseEvent) {
    if (e && (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
    const target = document.getElementById(id);
    if (!target) return;
    const calm = typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
  }

  /** Numbers, change and accessible name for one top-row card. */
  card(c: (typeof CARDS)[number], d: Dashboard) {
    const id = c.id;
    const m: Metric = id === 'books' ? { value: d.books.added, previous: d.books.addedPrevious, today: 0 } : d[id];
    const big = formatCount(id === 'books' ? d.books.selling : m.value);
    const sub = id === 'books' ? '+' + formatCount(d.books.added) + ' mã mới trong kỳ' : '+' + formatCount(m.today) + ' hôm nay';
    const delta = this.change(m);
    const pending = id === 'visits' && d.countingSince === null;
    const since = id === 'visits' ? this.since(d) : null;
    const label = pending
      ? `${c.title}: bắt đầu đếm từ khi triển khai — ${c.action}`
      : `${c.title} ${big}, ${delta.words}, ${sub}${since ? `, đếm từ ${since}` : ''} — ${c.action}`;
    return { big, sub, delta, pending, label };
  }

  /** Accessible name of the revenue total: full amounts, since the visible ones are shortened. */
  revenueLabel(m: Metric) {
    const delta = this.change(m);
    const before = m.previous ? ` so với ${vnd(m.previous)} kỳ trước` : '';
    return `Tổng doanh thu ${vnd(m.value)}, ${delta.words}${before}, hôm nay ${vnd(m.today)} — xem đơn hàng`;
  }

  money = vnd;
  short = shortMoney;
  count = formatCount;
  change(m: Metric) {
    const pct = percentChange(m);
    if (pct === null) return { text: '—', tone: 'flat', words: 'chưa có kỳ trước để so' };
    return pct >= 0
      ? { text: '▲ ' + pct + '%', tone: 'up', words: 'tăng ' + pct + '%' }
      : { text: '▼ ' + Math.abs(pct) + '%', tone: 'down', words: 'giảm ' + Math.abs(pct) + '%' };
  }
}

function formatCount(n: number) {
  return number.format(n);
}
