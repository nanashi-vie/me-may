import { Component, DestroyRef, ElementRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, of, switchMap, timer } from 'rxjs';
import { OrderApi } from '../order-api';
import { ManualTitle } from '../order-models';
import { lotName, vnd } from '../order-values';
/** Scrolls a highlighted option of a long list into view; the option is already rendered. */
export function reveal(host: HTMLElement, id: string) {
  host.querySelector<HTMLElement>(`[id="${id}"]`)?.scrollIntoView?.({ block: 'nearest' });
}
/** Title box of an outside book, with the outside books entered before. A new title can always be typed. */
@Component({
  selector: 'app-title-suggest',
  templateUrl: './title-suggest.html',
  styleUrls: ['../orders.scss', '../order-picker.scss', './order-item-form.scss', './title-suggest.scss'],
})
export class TitleSuggest {
  private readonly api = inject(OrderApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly value = input.required<string>();
  readonly suggest = input(true);
  readonly busy = input(false);
  readonly valueChange = output<string>();
  readonly picked = output<ManualTitle>();
  readonly rows = signal<ManualTitle[]>([]);
  readonly open = signal(false);
  /** Nothing is highlighted until an arrow key is used, so Enter keeps what was typed. */
  readonly active = signal(-1);
  /** null drops the answer still on its way. */
  private readonly asks = new Subject<{ q: string; wait: number } | null>();
  constructor() {
    this.asks
      .pipe(
        switchMap((ask) => {
          if (!ask) return of(null);
          const read = () => this.api.manualTitles(ask.q).pipe(catchError(() => of([] as ManualTitle[])));
          return ask.wait ? timer(ask.wait).pipe(switchMap(read)) : read();
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((rows) => {
        if (!rows) return;
        // An arrow pressed while the answer was on its way keeps its book highlighted.
        // The whole row is compared: two books can share a title and differ in price or lot.
        const kept = JSON.stringify(this.rows()[this.active()]);
        this.rows.set(rows);
        this.active.set(rows.findIndex((r) => JSON.stringify(r) === kept));
      });
  }
  shown() {
    return this.open() && this.rows().length > 0;
  }
  details(t: ManualTitle) {
    return [
      vnd(t.unitPriceVnd),
      t.unitWeightGrams === null ? null : t.unitWeightGrams + ' g',
      t.lotLabel ? lotName(t.lotLabel) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  show() {
    if (!this.open()) this.ask(this.value(), 0);
  }
  typed(text: string) {
    this.valueChange.emit(text);
    this.ask(text, 200);
  }
  private ask(text: string, wait: number) {
    if (!this.suggest()) return;
    this.active.set(-1);
    this.open.set(true);
    this.asks.next({ q: text.trim(), wait });
  }
  close() {
    this.open.set(false);
    this.active.set(-1);
    this.rows.set([]);
    this.asks.next(null);
  }
  pick(t: ManualTitle) {
    this.close();
    this.picked.emit(t);
  }
  key(event: KeyboardEvent) {
    // Enter that only finishes a Vietnamese or other composed word is not a choice.
    if (!this.suggest() || event.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) this.show();
      else {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.active.update((i) => Math.min(this.rows().length - 1, Math.max(-1, i + step)));
        reveal(this.host.nativeElement, 'item-title-' + this.active());
      }
    } else if (event.key === 'Enter') {
      const t = this.shown() ? this.rows()[this.active()] : undefined;
      if (t) {
        event.preventDefault();
        this.pick(t);
      } else this.close();
    } else if (event.key === 'Escape' && this.shown()) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  }
}
