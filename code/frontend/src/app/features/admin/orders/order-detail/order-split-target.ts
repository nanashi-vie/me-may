import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, Subscription } from 'rxjs';
import { OrderApi } from '../order-api';
import { defaultOrderFilter, OrderDetail, OrderSummary, statusLabel } from '../order-models';
import { splitTargets, targetBlock } from '../order-split';
import { keepEnd, vnd } from '../order-values';

/** Where the books go: a new order, or the full detail of an open one; null until that is known. */
export type SplitChoice = 'NEW' | OrderDetail | null;
const OPEN = ['DRAFT', 'KEEPING', 'READY_TO_SHIP'] as const;

/** Owner 23/12/2026: the customer's other open orders beside "Đơn mới"; with none there is nothing to ask. */
@Component({
  selector: 'app-order-split-target',
  imports: [DatePipe],
  templateUrl: './order-split-target.html',
  styleUrls: ['../orders.scss', './order-split-target.scss'],
})
export class OrderSplitTarget implements OnInit {
  private readonly api = inject(OrderApi);
  private readonly destroy = inject(DestroyRef);
  readonly order = input.required<OrderDetail>();
  /** A chosen book is short, so no kept order can take it. */
  readonly short = input(false);
  readonly busy = input(false);
  readonly choice = output<SplitChoice>();
  /** Null until the list was read once. */
  readonly targets = signal<OrderSummary[] | null>(null);
  /** 'NEW' or the id of an order. */
  readonly picked = signal<string | null>(null);
  readonly loading = signal(false);
  readonly failed = signal('');
  /** The customer has no other open order: a new one is the only way. */
  readonly alone = signal(false);
  readonly money = vnd;
  readonly statusLabel = statusLabel;
  readonly keepEnd = keepEnd;
  readonly block = (o: OrderSummary) => targetBlock(o, this.short());
  private list?: Subscription;
  private detail?: Subscription;
  ngOnInit() {
    this.reload();
  }
  /** Also after a refusal: an order that can still take the books stays chosen, with its new version. */
  reload() {
    this.list?.unsubscribe();
    this.detail?.unsubscribe();
    this.failed.set('');
    this.loading.set(true);
    if (this.picked() !== 'NEW') this.choice.emit(null);
    const { id, customerId } = this.order();
    this.list = forkJoin(OPEN.map((status) => this.api.list({ ...defaultOrderFilter(), customerId, status, size: 50 })))
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (pages) => {
          this.loading.set(false);
          const targets = splitTargets(pages.flatMap((p) => p.items), id);
          this.targets.set(targets);
          const picked = this.picked();
          if (picked && picked !== 'NEW') {
            const still = targets.find((o) => o.id === picked);
            if (still && !this.block(still)) this.read(picked);
            else this.picked.set(null);
          } else if (!targets.length) {
            this.alone.set(true);
            this.choose('NEW');
          }
        },
        error: () => {
          this.loading.set(false);
          this.failed.set('Không tải được đơn của khách.');
        },
      });
  }
  choose(value: string) {
    this.detail?.unsubscribe();
    this.picked.set(value);
    if (this.targets()) this.failed.set('');
    if (value === 'NEW') this.choice.emit('NEW');
    else this.read(value);
  }
  private read(id: string) {
    this.choice.emit(null);
    this.detail = this.api
      .detail(id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (d) => this.choice.emit(d),
        error: () => this.failed.set(`Không tải được ${this.targets()?.find((o) => o.id === id)?.orderCode ?? 'đơn này'}.`),
      });
  }
}
