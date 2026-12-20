import { Component, DestroyRef, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { OrderApi } from '../order-api';
import { LotChange, LotRow } from '../order-models';
import { fold } from '../order-item-form/category-match';

type Task = { kind: 'create' } | { kind: 'rename' | 'delete'; id: string };
/** The official list of lots: create, rename, and remove one by moving its books to the right lot. */
@Component({
  selector: 'app-lot-manager',
  imports: [NgTemplateOutlet],
  templateUrl: './lot-manager.html',
  styleUrls: ['../orders.scss', './lot-manager.scss'],
})
export class LotManager {
  private readonly api = inject(OrderApi);
  private readonly destroy = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** The list changed; null when a lot was only created. */
  readonly changed = output<LotChange | null>();
  readonly visible = signal(false);
  readonly lots = signal<LotRow[] | null>(null);
  readonly failed = signal(false);
  readonly query = signal('');
  readonly shown = computed(() => {
    const q = fold(this.query().trim());
    return (this.lots() ?? []).filter((l) => fold(l.name).includes(q));
  });
  readonly task = signal<Task | null>(null);
  readonly name = signal('');
  readonly mergeInto = signal('');
  readonly target = computed(() => this.lots()?.find((l) => l.id === this.mergeInto()) ?? null);
  readonly similar = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  open() {
    this.query.set('');
    this.notice.set('');
    this.start(null);
    this.visible.set(true);
    this.load();
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) dialog.showModal();
  }
  close() {
    if (!this.busy()) this.dialog().nativeElement.close();
  }
  load() {
    this.failed.set(false);
    this.api
      .lotRows()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ next: (lots) => this.lots.set(lots), error: () => this.failed.set(true) });
  }
  start(task: Task | null, name = '') {
    this.task.set(task);
    this.name.set(name);
    this.mergeInto.set('');
    this.similar.set(null);
    this.error.set('');
  }
  begin(task: Task, name = '') {
    this.notice.set('');
    this.start(task, name);
  }
  doing(lot: LotRow, kind: Task['kind']) {
    const t = this.task();
    return !!t && t.kind === kind && t.kind !== 'create' && t.id === lot.id;
  }
  typed(name: string) {
    this.name.set(name);
    this.similar.set(null);
    this.error.set('');
  }
  saveName(confirmSimilar = false) {
    const t = this.task();
    const name = this.name().trim();
    if (this.busy() || !t || t.kind === 'delete' || !name) return;
    if (t.kind === 'create')
      this.send(this.api.createLot(name, confirmSimilar), (lot) => [null, `Đã tạo lô "${lot.name}".`]);
    else
      this.send(this.api.renameLot(t.id, name, confirmSimilar), (c) => [c, `Đã đổi "${c.from}" thành "${c.to}".`]);
  }
  remove(lot: LotRow) {
    if (this.busy() || (lot.books && !this.target())) return;
    this.send(this.api.deleteLot(lot.id, lot.books, lot.books ? this.mergeInto() : null), (c) => [
      c,
      c.to ? `Đã chuyển ${c.books} cuốn từ "${c.from}" sang "${c.to}".` : `Đã xóa lô "${c.from}".`,
    ]);
  }
  private send<T>(request: Observable<T>, done: (r: T) => [LotChange | null, string]) {
    this.busy.set(true);
    this.error.set('');
    this.similar.set(null);
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (r) => {
        this.busy.set(false);
        const [change, notice] = done(r);
        this.start(null);
        this.notice.set(notice);
        this.load();
        this.changed.emit(change);
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.refused(e);
      },
    });
  }
  private refused(e: HttpErrorResponse) {
    switch (e.error?.error) {
      case 'lot_similar':
        this.similar.set(e.error.similar);
        return;
      case 'lot_exists':
        this.error.set('Đã có lô này. Dùng Xóa để gộp hai lô.');
        return;
      case 'lot_changed':
      case 'lot_in_use':
        this.error.set('Số cuốn vừa thay đổi. Kiểm tra lại rồi xác nhận.');
        this.load();
        return;
      case 'lot_not_found':
        this.start(null);
        this.notice.set('Lô này không còn. Danh sách đã tải lại.');
        this.load();
        return;
    }
    this.error.set(
      e.status === 0 || e.status >= 500
        ? 'Chưa rõ đã lưu hay chưa. Thử lại để kiểm tra.'
        : e.error?.fieldErrors?.name
          ? 'Nhập tên lô từ 1 đến 60 ký tự.'
          : 'Không lưu được. Tải lại trang rồi thử lại.',
    );
  }
}
