import { Component, DestroyRef, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OrderApi } from '../order-api';
import { listedLot } from '../order-values';
import { fold } from './category-match';
import { reveal } from './title-suggest';

const words = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Lot box: only a listed lot can be used, and a new one is made on purpose. */
@Component({
  selector: 'app-lot-picker',
  templateUrl: './lot-picker.html',
  styleUrls: ['../orders.scss', '../order-picker.scss', './order-item-form.scss', './lot-picker.scss'],
})
export class LotPicker {
  private readonly api = inject(OrderApi);
  private readonly destroy = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly value = input.required<string>();
  /** null when the list could not be read; the server then checks the name. */
  readonly lots = input.required<string[] | null>();
  /** The lot was filled in by the form and not touched yet. */
  readonly prefilled = input(false);
  readonly valueChange = output<string>();
  /** A lot that is on the list now, although this page's list may not have it yet. */
  readonly created = output<string>();
  readonly open = signal(false);
  /** Nothing is highlighted until an arrow key is used, so Enter keeps what was typed. */
  readonly active = signal(-1);
  readonly busy = signal(false);
  readonly error = signal('');
  /** The listed lot the new name looks like, until the owner decides. */
  readonly similar = signal<string | null>(null);
  private readonly typing = signal(false);
  /** True until something is typed: a prefilled lot merged away meanwhile must say so at once. */
  private readonly left = signal(true);
  /** Opening shows every lot; typing narrows them. */
  readonly rows = computed(() => {
    const lots = this.lots() ?? [];
    const typed = this.typing() ? words(this.value()) : [];
    return typed.length ? lots.filter((l) => typed.every((w) => fold(l).includes(w))) : lots;
  });
  readonly unlisted = computed(() => {
    const name = this.value().trim();
    const lots = this.lots();
    return lots && name && !listedLot(lots, name) ? name : null;
  });
  readonly count = computed(() => this.rows().length + (this.unlisted() ? 1 : 0));
  readonly shown = computed(() => this.open() && this.count() > 0);
  readonly invalid = computed(() => this.left() && !!this.unlisted() && !this.similar() && !this.busy());
  show() {
    if (this.open()) return;
    this.typing.set(false);
    this.active.set(-1);
    this.open.set(true);
  }
  typed(text: string) {
    this.similar.set(null);
    this.error.set('');
    this.left.set(false);
    this.typing.set(true);
    this.active.set(-1);
    this.open.set(true);
    this.valueChange.emit(text);
  }
  blurred() {
    this.left.set(true);
    this.close();
  }
  private close() {
    this.open.set(false);
    this.active.set(-1);
  }
  pick(name: string) {
    this.similar.set(null);
    this.error.set('');
    this.valueChange.emit(name);
    this.close();
  }
  useSimilar() {
    const name = this.similar()!;
    this.created.emit(name);
    this.pick(name);
  }
  create(confirmSimilar = false) {
    const name = this.unlisted();
    if (!name || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.similar.set(null);
    this.api
      .createLot(name, confirmSimilar)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (lot) => {
          this.busy.set(false);
          this.created.emit(lot.name);
          // Typed on meanwhile: the lot exists, but it is no longer the one wanted here.
          if (this.value().trim() === name) this.pick(lot.name);
        },
        error: (e: HttpErrorResponse) => {
          this.busy.set(false);
          if (e.error?.error === 'lot_similar') {
            this.close();
            this.similar.set(e.error.similar);
          } else this.error.set(e.error?.fieldErrors?.name?.[0] ?? 'Chưa tạo được lô. Thử lại.');
        },
      });
  }
  key(event: KeyboardEvent) {
    // Enter that only finishes a Vietnamese or other composed word is not a choice.
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) this.show();
      else {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.active.update((i) => Math.min(this.count() - 1, Math.max(-1, i + step)));
        reveal(this.host.nativeElement, 'item-lot-' + this.active());
      }
    } else if (event.key === 'Enter') {
      const i = this.active();
      if (this.shown() && i >= 0) {
        event.preventDefault();
        if (i < this.rows().length) this.pick(this.rows()[i]);
        else this.create();
      } else this.close();
    } else if (event.key === 'Escape' && this.shown()) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  }
}
