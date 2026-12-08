import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { FileUpload } from '../../../../shared/file-upload/file-upload';
import { OrderApi } from '../order-api';
import { ReconcileChange, ReconcileIssue, ReconcileOrderPlan, ReconcilePreview, ReconcileResult } from '../order-models';
import { vnd } from '../order-values';

const STAMP = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
/** dd/MM HH:mm on the shop clock. */
const stamp = (iso: string) => {
  const p = Object.fromEntries(STAMP.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p['day']}/${p['month']} ${p['hour']}:${p['minute']}`;
};

/** Re-import of an edited order Excel file: check (read-only), review every change, then confirm the same file. */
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
  readonly askRemove = signal(false);
  readonly money = vnd;
  readonly statusLabels: Partial<Record<string, string>> = { DRAFT: 'Nháp', KEEPING: 'Đang keep' };
  private token = 0;
  private sub?: Subscription;
  readonly counts = computed(() => {
    const p = this.preview();
    const all = p?.orders.flatMap((o) => o.changes) ?? [];
    const n = (k: ReconcileChange['kind']) => all.filter((c) => c.kind === k).length;
    return {
      orders: p?.orders.length ?? 0,
      remove: n('REMOVE'),
      update: n('UPDATE'),
      add: n('ADD'),
      removedBooks: all.filter((c) => c.kind === 'REMOVE').reduce((s, c) => s + c.quantity, 0),
      removedOrders: p?.orders.filter((o) => o.changes.some((c) => c.kind === 'REMOVE')).length ?? 0,
    };
  });
  readonly exportedAt = computed(() => {
    const p = this.preview();
    return p ? stamp(p.exportedAt) : '';
  });
  readonly noChange = computed(() => {
    const p = this.preview();
    return !!p && !p.alreadyImported && !p.issues.length && !p.orders.length;
  });
  readonly canConfirm = computed(() => {
    const p = this.preview();
    return !!p?.fingerprint && p.orders.length > 0 && !this.busy();
  });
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
    this.issues.set([]);
    this.askRemove.set(false);
    this.busy.set(false);
  }
  check() {
    const file = this.file();
    if (!file || this.busy()) return;
    const token = ++this.token;
    this.busy.set(true);
    this.error.set('');
    this.issues.set([]);
    this.preview.set(null);
    this.result.set(null);
    this.askRemove.set(false);
    this.sub = this.api.reconcilePreview(file).subscribe({
      next: (p) => {
        if (token !== this.token) return;
        this.busy.set(false);
        this.preview.set(p);
        this.issues.set(p.issues);
      },
      error: (e: HttpErrorResponse) => {
        if (token !== this.token) return;
        this.busy.set(false);
        this.failed(e);
      },
    });
  }
  confirm() {
    if (!this.canConfirm()) return;
    if (this.counts().remove > 0 && !this.askRemove()) {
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
    this.sub = this.api.reconcileConfirm(file, fingerprint).subscribe({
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
    const name = c.sourceType === 'MANUAL' ? `Sách ngoài "${c.title ?? ''}"${c.lot ? ' · Lô ' + c.lot : ''}` : `${c.title ?? ''}${c.bookCode ? ' · ' + c.bookCode : ''}`;
    if (c.kind === 'UPDATE') {
      const parts = [];
      if (c.beforeQuantity !== c.quantity) parts.push(`SL ${c.beforeQuantity} → ${c.quantity}`);
      if (c.beforePrice !== c.unitPrice) parts.push(`Giá ${vnd(c.beforePrice)} → ${vnd(c.unitPrice)}`);
      return `${c.sourceType === 'MANUAL' ? c.title : name} ${parts.join(' · ')}`;
    }
    return `${c.kind === 'REMOVE' ? (c.title ?? '') + (c.bookCode ? ' · ' + c.bookCode : '') : name} ×${c.quantity} ${vnd(c.unitPrice)}`;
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
    else if (body?.issues?.length === 1 && body.issues[0].row == null) this.error.set(body.issues[0].message);
    else if (body?.issues?.length) {
      this.error.set('File có lỗi. Sửa trong Excel rồi kiểm tra lại.');
      this.issues.set(body.issues);
    } else this.error.set('Không xử lý được file. Vui lòng thử lại.');
  }
}
