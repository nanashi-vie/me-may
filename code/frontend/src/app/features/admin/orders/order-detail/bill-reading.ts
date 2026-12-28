import { signal } from '@angular/core';
import { Observable, Subscription, take, timeout } from 'rxjs';
import { BillAmount } from '../order-models';

/** The backend gives up after 10 seconds; the rest is for sending the image. */
const WAIT_MS = 15_000;

/** The amount field of the payment form, filled from the receipt. A number the owner typed is never replaced without a click. */
export class BillReading {
  readonly busy = signal(false);
  readonly failure = signal<'' | 'unread' | 'limit'>('');
  /** The number on the receipt, when the owner typed another one. */
  readonly offered = signal<number | null>(null);
  /** The number that came from the receipt and that the owner has not touched. */
  readonly filled = signal<number | null>(null);
  /** The same number, kept while the owner types: one digit too many has to bring the offer back. */
  private onBill: number | null = null;
  private reading: Subscription | null = null;

  constructor(
    private readonly read: (proof: File) => Observable<BillAmount>,
    /** blank is not the same as no number: "300,000" is no amount yet, but it was typed. */
    private readonly field: { blank(): boolean; get(): number | null; set(value: number | null): void },
  ) {}

  /** A receipt was chosen and is still being compressed; to the owner the reading has begun. */
  wait() {
    this.busy.set(true);
  }

  start(proof: File) {
    this.reset();
    this.busy.set(true);
    this.reading = this.read(proof)
      .pipe(take(1), timeout(WAIT_MS))
      .subscribe({ next: (bill) => this.done(bill), error: () => this.done({ status: 'UNAVAILABLE' }) });
  }

  private done(bill: BillAmount) {
    this.busy.set(false);
    if (bill.status === 'READ' && bill.amount) {
      if (this.field.blank()) this.fill(bill.amount);
      else {
        this.onBill = bill.amount;
        this.compare(this.field.get());
      }
    } else if (bill.status !== 'OFF') this.failure.set(bill.status === 'LIMIT' ? 'limit' : 'unread');
  }

  private compare(typed: number | null) {
    this.offered.set(typed === this.onBill ? null : this.onBill);
  }

  private fill(amount: number) {
    this.onBill = null;
    this.offered.set(null);
    this.field.set(amount);
    this.filled.set(amount);
  }

  /** Drops the answer still to come; the field stays as it is. */
  stop() {
    this.reading?.unsubscribe();
    this.reading = null;
    this.busy.set(false);
  }

  /** The receipt is gone: so is what came from it. */
  reset() {
    this.stop();
    this.failure.set('');
    this.onBill = null;
    this.offered.set(null);
    if (this.filled() === null) return;
    this.filled.set(null);
    this.field.set(null);
  }

  typed(value: number | null) {
    this.filled.set(null);
    if (this.onBill !== null) this.compare(value);
  }

  /** "Dùng số này". */
  use() {
    const amount = this.offered();
    if (amount !== null) this.fill(amount);
  }
}
