import { Component, DestroyRef, OnInit, inject, input, linkedSignal, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subject, catchError, debounceTime, of, switchMap } from 'rxjs';
import { CoverThumb } from '../../../../shared/cover-thumb/cover-thumb';
import { shopDay } from '../../../../shared/date-presets/date-presets';
import { VndInput } from '../../books/vnd-input';
import { OrderApi } from '../order-api';
import { ComboItemsWrite, ComboPick } from '../order-models';
import { integer, listedLot, vnd } from '../order-values';
import { LotPicker } from './lot-picker';

/** One book of the picked combo as the owner edits it. */
interface Line {
  book: ComboPick['books'][number]['book'];
  price: number | null;
  weight: number | null;
}
/** The Combo source of the Add books box: pick a combo, check each book's price and weight, add them all. */
@Component({
  selector: 'app-order-combo-form',
  imports: [CoverThumb, FormsModule, VndInput, LotPicker],
  templateUrl: './order-combo-form.html',
  styleUrls: ['../orders.scss', '../order-picker.scss', './order-item-form.scss', './order-combo-form.scss'],
})
export class OrderComboForm implements OnInit {
  private readonly api = inject(OrderApi);
  private readonly destroy = inject(DestroyRef);
  /** The official lots; null when they could not be read, the server then checks the name. */
  readonly lots = input.required<string[] | null>();
  readonly lotLabel = input('');
  readonly soldOn = input('');
  /** Still as the form filled them in. */
  readonly lotPrefilled = input(false);
  readonly datePrefilled = input(false);
  /** A keeping order needs a weight for every book. */
  readonly keeping = input(false);
  readonly locked = input(false);
  /** Field errors of the refused save, keyed like the server's: items[0].bookCopyId. */
  readonly errors = input<Record<string, string[]>>({});
  readonly saved = output<ComboItemsWrite>();
  readonly lotCreated = output<string>();
  readonly cancel = output<void>();
  /** Lot and date go back to the Add books form, so every source and the next opening see the same ones. */
  readonly lotLabelChange = output<string>();
  readonly soldOnChange = output<string>();
  /** A combo was picked by hand, so the refusal of the one before no longer applies. */
  readonly chose = output<void>();
  /** The picked combo is not offered any more, so it was taken away. */
  readonly gone = output<void>();
  readonly money = vnd;
  readonly today = shopDay();
  readonly combos = signal<ComboPick[]>([]);
  readonly picked = signal<ComboPick | null>(null);
  readonly searching = signal(false);
  readonly failed = signal(false);
  readonly lot = linkedSignal(() => this.lotLabel());
  readonly date = linkedSignal(() => this.soldOn());
  lines: Line[] = [];
  q = '';
  private readonly queries = new Subject<string>();
  constructor() {
    this.queries
      .pipe(
        debounceTime(300),
        switchMap((q) => this.load(q)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((r) => this.loaded(r));
  }
  ngOnInit() {
    this.load('').subscribe((r) => this.loaded(r));
  }
  private load(q: string) {
    this.searching.set(true);
    return this.api.comboPicker(q).pipe(catchError(() => of(null)));
  }
  private loaded(r: ComboPick[] | null) {
    this.searching.set(false);
    this.failed.set(!r);
    if (r) this.combos.set(r);
  }
  search() {
    this.queries.next(this.q);
  }
  choose(c: ComboPick) {
    this.picked.set(c);
    this.lines = c.books.map((b) => ({ book: b.book, price: b.unitPriceVnd, weight: b.book.weightG }));
    this.chose.emit();
  }
  setLot(value: string) {
    this.lot.set(value);
    this.lotLabelChange.emit(value);
  }
  setDate(value: string) {
    this.date.set(value);
    this.soldOnChange.emit(value);
  }
  /** Something to lose on closing: a picked combo with its prices and weights. Lot and date live in the form. */
  dirty() {
    return !!this.picked();
  }
  change() {
    this.picked.set(null);
    this.lines = [];
  }
  /** The combo was edited or retired after it was picked: the picked one is gone, lot and date stay. */
  reselect() {
    this.change();
    this.load(this.q).subscribe((r) => this.loaded(r));
  }
  /**
   * The stock moved under the picked combo: read the picker again and show each book's stock as it is now, keeping
   * the prices and weights typed. A combo no longer offered cannot be sold now, so it has to be picked again.
   */
  refreshStock() {
    this.load(this.q).subscribe((r) => {
      this.loaded(r);
      const picked = this.picked();
      if (!r || !picked) return;
      const fresh = r.find((c) => c.id === picked.id);
      if (!fresh) {
        this.change();
        this.gone.emit();
        return;
      }
      const books = new Map(fresh.books.map((b) => [b.book.bookCopyId, b.book]));
      this.picked.set(fresh);
      this.lines = this.lines.map((l) => ({ ...l, book: books.get(l.book.bookCopyId) ?? l.book }));
    });
  }
  total() {
    return this.lines.reduce((n, l) => n + (l.price ?? 0), 0);
  }
  differs() {
    const price = this.picked()?.priceVnd;
    return price != null && this.total() !== price;
  }
  /** Codes of the books with no copy left; the order takes one copy of each. */
  soldOut() {
    return this.lines.filter((l) => l.book.stock < 1).map((l) => l.book.bookCode);
  }
  lotUnknown() {
    const lots = this.lots();
    const name = this.lot().trim();
    return !!lots && !!name && !listedLot(lots, name);
  }
  rowError(i: number) {
    const e = this.errors();
    return e[`items[${i}].bookCopyId`]?.[0] ?? e[`items[${i}].unitWeightGrams`]?.[0] ?? e[`items[${i}].unitPriceVnd`]?.[0] ?? '';
  }
  weightMissing(l: Line) {
    return l.weight === null ? this.keeping() : !integer(l.weight, 1);
  }
  valid() {
    const day = this.date();
    const lot = this.lot().trim();
    return (
      !!this.picked() &&
      this.lines.length > 0 &&
      !this.locked() &&
      !this.soldOut().length &&
      this.lines.every((l) => integer(l.price, 0, 999999999999) && !this.weightMissing(l)) &&
      !!day && day <= this.today &&
      !!lot && lot.length <= 60 && !this.lotUnknown()
    );
  }
  submit() {
    const combo = this.picked();
    if (!combo || !this.valid()) return;
    this.saved.emit({
      comboId: combo.id,
      items: this.lines.map((l) => ({ bookCopyId: l.book.bookCopyId, unitPriceVnd: l.price!, unitWeightGrams: l.weight })),
      soldOn: this.date(),
      lotLabel: listedLot(this.lots() ?? [], this.lot()) ?? this.lot().trim(),
    });
  }
}
