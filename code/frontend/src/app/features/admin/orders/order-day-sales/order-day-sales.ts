import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, combineLatest, distinctUntilChanged, startWith, switchMap, tap } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { matchingPreset, shopDay } from '../../../../shared/date-presets/date-presets';
import { OrderApi } from '../order-api';
import { SalesSummary } from '../order-models';
import { vnd } from '../order-values';

export type DayRange = { from: string; to: string };

const day = (iso: string) => iso.split('-').reverse().join('/');
const grams = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const kilos = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

/** Words after the card name: "hôm nay", "hôm qua", "ngày 05/12/2026", "01/12 – 05/12/2026", "từ …", "đến …". */
export function rangeWords(r: DayRange | null): string {
  if (!r || (!r.from && !r.to)) return 'hôm nay';
  if (!r.to) return 'từ ' + day(r.from);
  if (!r.from) return 'đến ' + day(r.to);
  if (r.from === r.to) {
    const preset = matchingPreset(r.from, r.to);
    return preset ? preset.label.toLowerCase() : 'ngày ' + day(r.from);
  }
  const from = r.from.slice(0, 4) === r.to.slice(0, 4) ? day(r.from).slice(0, 5) : day(r.from);
  return `${from} – ${day(r.to)}`;
}

export function weightText(g: number): string {
  return g < 1000 ? grams.format(g) + ' g' : kilos.format(g / 1000) + ' kg';
}

/** Three cards over the order search: books, book money and weight sold on the chosen days. */
@Component({
  selector: 'app-order-day-sales',
  templateUrl: './order-day-sales.html',
  styleUrl: './order-day-sales.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDaySales {
  /** Book-added filter of the list; null means today. */
  readonly range = input<DayRange | null>(null);
  /** The list is filtered by book-added day, so the cards show as pressed. */
  readonly active = input(false);
  /** A card was clicked: the days of the numbers shown (today before anything loads). */
  readonly pick = output<DayRange>();
  private readonly api = inject(OrderApi);
  private readonly auth = inject(AuthService);
  private readonly retries = new Subject<void>();
  readonly summary = signal<SalesSummary | null>(null);
  readonly failed = signal(false);
  /** Names the days of the numbers on screen (the server's echo), so a slow or failed load never
   *  puts old numbers under new days, and a page left open overnight says "hôm qua". */
  readonly words = computed(() => {
    const s = this.summary();
    return rangeWords(s ? { from: s.soldFrom ?? '', to: s.soldTo ?? '' } : this.range());
  });
  readonly money = vnd;
  readonly weight = weightText;

  constructor() {
    let seenEpoch: number | null = null;
    combineLatest([
      toObservable(this.range).pipe(distinctUntilChanged((a, b) => a?.from === b?.from && a?.to === b?.to)),
      toObservable(this.auth.epoch),
      this.retries.pipe(startWith(undefined)),
    ])
      .pipe(
        switchMap(([r, epoch]) => {
          if (epoch !== seenEpoch) this.summary.set(null);
          seenEpoch = epoch;
          this.failed.set(false);
          return this.api.salesSummary(r?.from ?? '', r?.to ?? '').pipe(
            tap((s) => this.summary.set(s)),
            catchError(() => {
              this.failed.set(true);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  choose() {
    const s = this.summary();
    const r = s ? { from: s.soldFrom ?? '', to: s.soldTo ?? '' } : this.range();
    this.pick.emit(r && (r.from || r.to) ? r : { from: shopDay(), to: shopDay() });
  }

  retry() {
    this.retries.next();
  }
}
