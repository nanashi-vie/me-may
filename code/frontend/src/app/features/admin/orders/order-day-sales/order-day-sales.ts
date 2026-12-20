import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, combineLatest, distinctUntilChanged, filter, startWith, switchMap, tap } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { matchingPreset, shopDay } from '../../../../shared/date-presets/date-presets';
import { OrderApi } from '../order-api';
import { LotPick, LotSales, OrderFilter, SalesSummary } from '../order-models';
import { dateKindOf, datesReversed, lotOf, rangeOf, salesQuery, tabOf } from '../order-list/order-groups';
import { lotName, vnd } from '../order-values';

export type DayRange = { from: string; to: string };
/** Lots listed on a card before "Xem thêm". */
const SHOWN_LOTS = 3;

const day = (iso: string) => iso.split('-').reverse().join('/');
const grams = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const kilos = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
/** To the gram, so the lots on the card add up to its weight. */
const exactKilos = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });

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

/** Three cards over the order search: books, book money and weight of the open tab and its filters. */
@Component({
  selector: 'app-order-day-sales',
  imports: [NgTemplateOutlet],
  templateUrl: './order-day-sales.html',
  styleUrl: './order-day-sales.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDaySales {
  readonly filter = input.required<OrderFilter>();
  /** The list is filtered by book-added day or lot, so the cards show as pressed. */
  readonly active = computed(() => dateKindOf(this.filter()) === 'SOLD' || !!lotOf(this.filter()));
  /** Clicking can drop those filters, or narrow the unfiltered "Tất cả" to today; elsewhere it would change nothing. */
  readonly clickable = computed(
    () => this.active() || (tabOf(this.filter().group).group === 'ALL' && !dateKindOf(this.filter())),
  );
  /** A card was clicked: the days of the numbers shown (today before anything loads). */
  readonly pick = output<DayRange>();
  /** A lot on a card was clicked, with the days of the numbers shown. */
  readonly pickLot = output<{ range: DayRange; lot: LotPick }>();
  private readonly api = inject(OrderApi);
  private readonly auth = inject(AuthService);
  private readonly retries = new Subject<void>();
  /** The numbers on screen together with the filter they were asked for. */
  private readonly shown = signal<{ summary: SalesSummary; filter: OrderFilter } | null>(null);
  readonly summary = computed(() => this.shown()?.summary ?? null);
  readonly failed = signal(false);
  private readonly shownFilter = computed(() => this.shown()?.filter ?? this.filter());
  /** Cancelled and returned orders: not sales, so other names and no green. */
  readonly closed = computed(() => this.shownFilter().group === 'CLOSED');
  /** Card names with the tab, lot and days of the numbers on screen (today is the server's echo), so a slow or
   *  failed load never puts old numbers under a new filter, and a page left open overnight says "hôm qua". */
  readonly titles = computed(() => {
    const f = this.shownFilter();
    const s = this.summary();
    const tab = tabOf(f.group);
    const sub = tab.subs.find((x) => f[x.key] === x.value);
    const lot = lotOf(f);
    const kind = dateKindOf(f);
    const days =
      kind === 'CREATED' || kind === 'COMPLETED'
        ? (kind === 'CREATED' ? 'đơn tạo ' : 'đơn bàn giao ') + rangeWords(rangeOf(f, kind))
        : (s ? s.allDates : salesQuery(f)['all'])
          ? 'tất cả các ngày'
          : rangeWords(s ? { from: s.soldFrom ?? '', to: s.soldTo ?? '' } : rangeOf(f, 'SOLD'));
    const words = [
      ...(tab.group === 'ALL' || this.closed() ? [] : [tab.label, ...(sub ? [sub.label] : [])]),
      ...(lot ? ['lot' in lot ? lotName(lot.lot) : 'chưa có lô'] : []),
      days,
    ].join(' · ');
    if (!this.closed()) return ['Sách bán ' + words, 'Tổng tiền sách bán ' + words, 'Khối lượng ' + words];
    const what = sub?.label.toLowerCase() ?? 'hủy/hoàn';
    return [`Sách ${what} · ${words}`, `Tiền sách ${what} · ${words}`, `Khối lượng ${what} · ${words}`];
  });
  /** Opened on one card, opened on all three. */
  readonly allLots = signal(false);
  private readonly namedLots = computed(() => (this.summary()?.lots ?? []).filter((l) => l.label !== null));
  readonly lots = computed(() => (this.allLots() ? this.namedLots() : this.namedLots().slice(0, SHOWN_LOTS)));
  readonly moreLots = computed(() => Math.max(0, this.namedLots().length - SHOWN_LOTS));
  /** Books without a lot, only worth a line next to books that have one. */
  readonly noLot = computed(() =>
    this.namedLots().length ? ((this.summary()?.lots ?? []).find((l) => l.label === null) ?? null) : null,
  );
  readonly figures: readonly ((l: LotSales) => string)[] = [
    (l) => String(l.books),
    (l) => vnd(l.bookAmountVnd),
    (l) => (l.weightGrams < 1000 ? weightText(l.weightGrams) : exactKilos.format(l.weightGrams / 1000) + ' kg'),
  ];
  readonly lotName = lotName;
  readonly money = vnd;
  readonly weight = weightText;

  constructor() {
    let seenEpoch: number | null = null;
    combineLatest([
      toObservable(this.filter).pipe(
        filter((f) => !datesReversed(f)),
        distinctUntilChanged((a, b) => JSON.stringify(salesQuery(a)) === JSON.stringify(salesQuery(b))),
      ),
      toObservable(this.auth.epoch),
      this.retries.pipe(startWith(undefined)),
    ])
      .pipe(
        switchMap(([f, epoch]) => {
          if (epoch !== seenEpoch) this.shown.set(null);
          seenEpoch = epoch;
          this.failed.set(false);
          return this.api.salesSummary(salesQuery(f)).pipe(
            tap((summary) => this.shown.set({ summary, filter: f })),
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
    this.pick.emit(this.days());
  }
  chooseLot(label: string | null) {
    this.pickLot.emit({ range: this.days(), lot: label === null ? { noLot: true } : { lot: label } });
  }
  private days(): DayRange {
    const s = this.summary();
    const r = s ? { from: s.soldFrom ?? '', to: s.soldTo ?? '' } : rangeOf(this.filter(), 'SOLD');
    return r.from || r.to ? r : { from: shopDay(), to: shopDay() };
  }

  retry() {
    this.retries.next();
  }
  /** The list changed an order (trash, restore): count the same days again. */
  reload() {
    this.retries.next();
  }
}
