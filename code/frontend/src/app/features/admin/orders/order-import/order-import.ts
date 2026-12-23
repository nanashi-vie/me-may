import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { FileUpload } from '../../../../shared/file-upload/file-upload';
import { OrderApi } from '../order-api';
import { ReconcileChange, ReconcileDiff, ReconcileExtra, ReconcileIssue, ReconcileOrderPlan, ReconcilePreview, ReconcileResult } from '../order-models';
import { lotName, vnd } from '../order-values';

/** dd/MM/yyyy from yyyy-MM-dd. */
const day = (iso: string) => iso.split('-').reverse().join('/');

const DIFFS: Record<ReconcileDiff['field'], [string, (value: string) => string]> = {
  soldOn: ['Ngày bán', day],
  quantity: ['SL', (v) => v],
  unitPrice: ['Giá', (v) => vnd(Number(v))],
  weight: ['Trọng lượng', (v) => v + 'g'],
  title: ['Tên', (v) => `"${v}"`],
  lot: ['Lô hàng', (v) => v],
  category: ['Thể loại', (v) => v],
};

/** Re-import of an order Excel file by order code: check (read-only), review and tick, then confirm the same file. */
@Component({ selector: 'app-order-import', imports: [RouterLink, FileUpload], templateUrl: './order-import.html', styleUrl: './order-import.scss' })
export class OrderImport {
  private readonly api = inject(OrderApi);
  private readonly auth = inject(AuthService);
  readonly owner = computed(() => this.auth.user()?.role === 'OWNER');
  readonly file = signal<File | null>(null);
  readonly preview = signal<ReconcilePreview | null>(null);
  readonly result = signal<ReconcileResult | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly issues = signal<ReconcileIssue[]>([]);
  /** Reasons past the first 1000 the server sends. */
  readonly moreIssues = signal(0);
  readonly skipped = signal(0);
  /** Order lines to remove and file rows to add that the owner ticked. */
  readonly removeIds = signal<ReadonlySet<number>>(new Set());
  readonly addRows = signal<ReadonlySet<number>>(new Set());
  readonly askRemove = signal(false);
  readonly statusLabels: Partial<Record<string, string>> = { DRAFT: 'Nháp', KEEPING: 'Đang keep', COMPLETED: 'Hoàn tất' };
  private token = 0;
  private sub?: Subscription;
  readonly counts = computed(() => {
    const total = { orders: 0, update: 0, add: 0, remove: 0, removedBooks: 0, removedOrders: 0 };
    for (const o of this.preview()?.orders ?? []) {
      const update = o.changes.filter((c) => c.kind === 'UPDATE').length;
      const add = o.changes.filter((c) => c.kind === 'ADD' && (!c.optional || this.addRows().has(c.row))).length;
      const removed = o.extras.filter((e) => this.removeIds().has(e.itemId));
      total.update += update;
      total.add += add;
      total.remove += removed.length;
      total.removedBooks += removed.reduce((n, e) => n + e.quantity, 0);
      if (removed.length) total.removedOrders++;
      if (update + add + removed.length) total.orders++;
    }
    return total;
  });
  readonly total = computed(() => this.counts().update + this.counts().add + this.counts().remove);
  readonly noChange = computed(() => {
    const p = this.preview();
    return !!p && p.orders.every((o) => !o.changes.length);
  });
  readonly canConfirm = computed(() => !!this.preview() && this.total() > 0 && !this.busy());
  constructor() {
    let seen = this.auth.epoch();
    effect(() => {
      const now = this.auth.epoch();
      if (now !== seen) {
        seen = now;
        this.select(null);
      }
    });
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
  }
  filesSelected(files: File[]) {
    this.select(files[0] ?? null);
  }
  /** A new file drops every earlier result, including one still on its way. */
  select(file: File | null) {
    this.token++;
    this.sub?.unsubscribe();
    this.file.set(file);
    this.preview.set(null);
    this.result.set(null);
    this.error.set('');
    this.reset();
    this.busy.set(false);
  }
  private reset() {
    this.issues.set([]);
    this.moreIssues.set(0);
    this.skipped.set(0);
    this.removeIds.set(new Set());
    this.addRows.set(new Set());
    this.askRemove.set(false);
  }
  check() {
    const file = this.file();
    if (!file || this.busy()) return;
    const token = ++this.token;
    this.busy.set(true);
    this.error.set('');
    this.preview.set(null);
    this.result.set(null);
    this.reset();
    this.sub = this.api.reconcilePreview(file).subscribe({
      next: (p) => {
        if (token !== this.token) return;
        this.busy.set(false);
        this.preview.set(p);
        this.issues.set(p.issues);
        this.skipped.set(p.skippedRows);
        this.moreIssues.set(p.totalIssues - p.issues.length);
      },
      error: (e: HttpErrorResponse) => {
        if (token !== this.token) return;
        this.busy.set(false);
        this.failed(e);
      },
    });
  }
  tickRemove(e: ReconcileExtra) {
    this.toggle(this.removeIds, e.itemId);
  }
  tickAdd(c: ReconcileChange) {
    this.toggle(this.addRows, c.row);
  }
  private toggle(ticks: typeof this.addRows, value: number) {
    this.askRemove.set(false);
    ticks.update((old) => {
      const next = new Set(old);
      if (!next.delete(value)) next.add(value);
      return next;
    });
  }
  confirm() {
    if (!this.canConfirm()) return;
    if (this.counts().remove > 0) {
      this.askRemove.set(true);
      return;
    }
    this.send();
  }
  send() {
    const file = this.file(),
      fingerprint = this.preview()?.fingerprint;
    if (!file || !fingerprint || this.busy()) return;
    const token = ++this.token;
    this.askRemove.set(false);
    this.busy.set(true);
    this.sub = this.api.reconcileConfirm(file, fingerprint, [...this.removeIds()], [...this.addRows()]).subscribe({
      next: (r) => {
        if (token !== this.token) return;
        this.busy.set(false);
        this.preview.set(null);
        this.result.set(r);
      },
      error: (e: HttpErrorResponse) => {
        if (token !== this.token) return;
        this.busy.set(false);
        this.preview.set(null);
        this.failed(e);
      },
    });
  }
  heading(o: ReconcileOrderPlan) {
    return [o.customerName, o.customerChannel, o.customerCode].filter(Boolean).join(' · ');
  }
  describe(c: ReconcileChange) {
    if (c.kind === 'UPDATE') {
      const renamed = c.diffs.find((d) => d.field === 'title');
      return `${renamed ? renamed.before : c.title}${c.bookCode ? ' · ' + c.bookCode : ''}`;
    }
    const name = c.sourceType === 'MANUAL' ? `Sách ngoài "${c.title ?? ''}"` : `${c.title ?? ''}${c.bookCode ? ' · ' + c.bookCode : ''}`;
    return `${name}${c.lot ? ' · ' + lotName(c.lot) : ''} ${this.line(c)}`;
  }
  describeExtra(e: ReconcileExtra) {
    return `${e.title}${e.bookCode ? ' · ' + e.bookCode : ''} ${this.line(e)}`;
  }
  private line(b: { quantity: number; unitPrice: number; soldOn: string }) {
    return `×${b.quantity} ${vnd(b.unitPrice)} · Ngày bán ${day(b.soldOn)}`;
  }
  diff(d: ReconcileDiff) {
    const [label, show] = DIFFS[d.field];
    const text = (v: string | null) => (v === null ? '(trống)' : show(v));
    return `${label} ${text(d.before)} → ${text(d.after)}`;
  }
  issueText(i: ReconcileIssue) {
    const where = [i.row != null ? 'Dòng ' + i.row : '', i.column && i.column !== 'file' ? i.column : ''].filter(Boolean).join(' · ');
    return where ? `${where}: ${i.message}` : i.message;
  }
  private failed(e: HttpErrorResponse) {
    const body = e.error as { issues?: ReconcileIssue[] } | null;
    if (e.status === 401) this.error.set('Phiên đăng nhập đã hết. Đăng nhập lại rồi kiểm tra lại file.');
    else if (e.status === 403) this.error.set('Chỉ chủ tiệm được nhập lại đơn hàng.');
    else if (e.status === 429) this.error.set('Đang có lần nhập khác. Giữ file và thử lại sau ít phút.');
    else if (body?.issues?.length === 1 && body.issues[0].row == null) {
      // The orders or the file changed: the rows skipped before are not what to fix now.
      this.error.set(body.issues[0].message);
      this.issues.set([]);
      this.moreIssues.set(0);
    }
    else if (body?.issues?.length) {
      this.error.set('Chưa nhập dòng nào. Sửa dòng lỗi rồi kiểm tra lại.');
      this.issues.set(body.issues);
      this.skipped.set(new Set(body.issues.map((i) => i.row).filter((r) => r != null)).size);
      this.moreIssues.set(0);
    } else this.error.set('Không xử lý được file. Vui lòng thử lại.');
  }
}
