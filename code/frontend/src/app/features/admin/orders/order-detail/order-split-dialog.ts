import { DatePipe } from '@angular/common';
import { afterNextRender, Component, computed, effect, ElementRef, input, output, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VndInput } from '../../books/vnd-input';
import { OrderDetail, SplitWrite, statusLabel } from '../order-models';
import { sameRecipient, SplitLine, splitPreview, suggestedTransfer } from '../order-split';
import { integer, keepEnd, vnd } from '../order-values';
import { OrderSplitTarget, SplitChoice } from './order-split-target';

/** target is the open order that takes the books, as it was on screen; without one they start a new order. */
export type SplitDraft = Pick<SplitWrite, 'items' | 'transferAmount'> & { target?: { id: string; orderCode: string; version: number } };

/** Owner 16/12/2026: how many copies leave, how much received money goes along, and both orders afterwards. Owner 23/12/2026: and which order takes them. */
@Component({
  selector: 'app-order-split-dialog',
  imports: [DatePipe, FormsModule, OrderSplitTarget, VndInput],
  templateUrl: './order-split-dialog.html',
  styleUrls: ['../orders.scss', './order-split-dialog.scss'],
})
export class OrderSplitDialog {
  readonly order = input.required<OrderDetail>();
  readonly lines = input.required<SplitLine[]>();
  readonly busy = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Record<string, string[]>>({});
  readonly save = output<SplitDraft>();
  readonly cancel = output<void>();
  readonly money = vnd;
  readonly statusLabel = statusLabel;
  readonly keepEnd = keepEnd;
  readonly choice = signal<SplitChoice>(null);
  readonly target = computed(() => {
    const choice = this.choice();
    return choice === 'NEW' ? null : choice;
  });
  readonly short = computed(() => this.lines().some((l) => l.short));
  /** The books follow the parcel of the order that takes them. */
  readonly elsewhere = computed(() => {
    const t = this.target();
    return t && !sameRecipient(this.order(), t) ? [t.recipientName, t.recipientPhone, t.shippingAddress].filter(Boolean).join(' · ') : '';
  });
  /** Copies typed per line; null while the box is empty or not a number. */
  readonly typed = signal<Record<string, number | null>>({});
  /** The amount the owner typed; undefined follows the suggestion. */
  readonly typedTransfer = signal<number | null | undefined>(undefined);
  readonly quantityOf = (l: SplitLine) => (l.itemId in this.typed() ? this.typed()[l.itemId] : l.quantity);
  readonly validQuantity = (l: SplitLine) => integer(this.quantityOf(l), 1, l.max);
  /** A line without a usable number counts as staying until it is fixed. */
  readonly chosen = computed(() =>
    this.lines().map((l) => ({ ...l, quantity: this.validQuantity(l) ? this.quantityOf(l)! : 0 })),
  );
  readonly holdsMoney = computed(() => this.order().totals.paidAmount > 0);
  readonly transfer = computed(() => {
    const typed = this.typedTransfer();
    return typed === undefined ? suggestedTransfer(this.order(), this.chosen()) : typed;
  });
  readonly preview = computed(() => splitPreview(this.order(), this.chosen(), this.transfer() ?? 0, this.target()));
  readonly ready = computed(
    () =>
      !!this.choice() &&
      this.lines().every(this.validQuantity) &&
      this.preview().booksLeft > 0 &&
      integer(this.transfer(), 0, this.order().totals.paidAmount),
  );
  readonly messages = computed(() => Object.values(this.fieldErrors()).flat());
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  readonly picker = viewChild(OrderSplitTarget);
  constructor() {
    afterNextRender(() => this.show());
    // The chosen order has moved on: read it again, so the next press is about what is on screen.
    effect(() => {
      if (this.fieldErrors()['targetOrderId']) untracked(() => this.picker()?.reload());
    });
  }
  /** Also after a second Escape, which Chrome does not let a page refuse: only the order page removes this dialog. */
  show() {
    this.dialog()?.nativeElement.showModal?.();
  }
  setQuantity(line: SplitLine, value: string) {
    this.typed.update((all) => ({ ...all, [line.itemId]: value.trim() ? Number(value) : null }));
  }
  due(value: number) {
    return value < 0 ? 'Cần hoàn ' + vnd(-value) : vnd(value);
  }
  submit() {
    if (!this.ready() || this.busy()) return;
    const t = this.target();
    this.save.emit({
      items: this.chosen().map(({ itemId, quantity }) => ({ itemId, quantity })),
      transferAmount: this.transfer()!,
      ...(t && { target: { id: t.id, orderCode: t.orderCode, version: t.version } }),
    });
  }
  escape(event: Event) {
    event.preventDefault();
    if (!this.busy()) this.cancel.emit();
  }
}
