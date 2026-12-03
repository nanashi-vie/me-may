import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { shopDay } from '../../../shared/date-presets/date-presets';
import { vnd } from '../orders/order-values';
import { Overview } from '../overview';
import { RevenueChart } from './revenue-chart';
import { VisitSparkline } from './visit-sparkline';
import { WeekdayChart } from './weekday-chart';
import { DashboardApi } from './dashboard-api';
import { Dashboard, Metric } from './dashboard-models';
import { PERIOD_OPTIONS, PeriodKey, periodFromQuery } from './dashboard-period';

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Dashboard };
const number = new Intl.NumberFormat('vi-VN');

/** Ruling R1: whole-percent change; no base to compare with gives null (shown as "—"). */
export function percentChange(m: Metric): number | null {
  return m.previous === 0 ? null : Math.round(((m.value - m.previous) / m.previous) * 100);
}

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, Overview, NgTemplateOutlet, RevenueChart, VisitSparkline, WeekdayChart],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
})
export class DashboardPage {
  private readonly api = inject(DashboardApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly owner = inject(AuthService).user()?.role === 'OWNER';
  readonly options = PERIOD_OPTIONS;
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

  money = vnd;
  count = (n: number) => number.format(n);
  change(m: Metric) {
    const pct = percentChange(m);
    if (pct === null) return { text: '—', tone: 'flat' };
    return pct >= 0 ? { text: '▲ ' + pct + '%', tone: 'up' } : { text: '▼ ' + Math.abs(pct) + '%', tone: 'down' };
  }
}
