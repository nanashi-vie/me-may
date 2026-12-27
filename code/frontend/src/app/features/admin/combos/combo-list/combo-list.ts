import { SlicePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, of, switchMap } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { Pagination } from '../../../../shared/pagination/pagination';
import { Toast } from '../../../../shared/toast/toast';
import { Page } from '../../orders/order-models';
import { ComboApi, ComboFilter } from '../combo-api';
import { ComboStatus, ComboSummary, STATUS_LABELS, vnd } from '../combo-model';
import { ActionMenu, ActionMenuItem } from '../../../../shared/action-menu/action-menu';
import { Confirm } from '../../../../shared/confirm/confirm';

const STATUSES = ['PUBLISHED', 'HIDDEN', 'RETIRED'];
const STOCKS = ['IN', 'OUT'];
/** Filters as the URL keeps them, so a reload or Back shows the same list; anything unknown falls back to the default. */
function readFilter(p: ParamMap): ComboFilter {
  const status = p.get('status') ?? '', stock = p.get('stock') ?? '', page = Number(p.get('page') ?? 0);
  return {
    // Kept as typed, so a pause after a space does not take the space out of the box.
    q: p.get('q') ?? '',
    status: STATUSES.includes(status) ? status : '',
    stock: STOCKS.includes(stock) ? stock : '',
    page: Number.isSafeInteger(page) && page >= 0 ? page : 0,
    size: 20,
  };
}

@Component({
  selector: 'app-combo-list',
  imports: [ActionMenu, Pagination, RouterLink, SlicePipe],
  templateUrl: './combo-list.html',
  styleUrl: './combo-list.scss',
})
export class ComboList implements OnInit {
  private readonly api = inject(ComboApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  private readonly destroy = inject(DestroyRef);
  readonly owner = computed(() => this.auth.user()?.role === 'OWNER');
  readonly page = signal<Page<ComboSummary> | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly filter = signal<ComboFilter>({ q: '', status: '', stock: '', page: 0, size: 20 });
  readonly statusLabels = STATUS_LABELS;
  readonly vnd = vnd;
  private readonly requests = new Subject<void>();
  private readonly searches = new Subject<void>();
  /** Search text typed but not in the URL yet; the next navigation of any filter carries it. */
  private typed: string | null = null;

  blockerCodes(c: ComboSummary) { return c.blockers.map((b) => b.bookCode).join(', '); }

  ngOnInit() {
    // switchMap: the answer of an older filter never replaces a newer list.
    this.requests
      .pipe(
        switchMap(() => this.api.list(this.filter()).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((p) => {
        this.loading.set(false);
        if (p) this.page.set(p);
        else this.error.set('Chưa tải được danh sách combo. Thử lại sau.');
      });
    // While another page is opening, a late search must not pull the owner back here.
    this.searches.pipe(debounceTime(300), takeUntilDestroyed(this.destroy)).subscribe(() => {
      if (this.typed === this.filter().q) this.typed = null;
      if (this.typed !== null && !this.router.currentNavigation()) this.navigate({ page: 0 });
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe((p) => {
      this.filter.set(readFilter(p));
      this.load();
    });
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.requests.next();
  }
  search(value: string) {
    this.typed = value;
    this.searches.next();
  }
  change(patch: Partial<ComboFilter>) { this.navigate({ ...patch, page: 0 }); }
  goto(page: number) { this.navigate({ page }); }
  /** The list loads from the URL; empty filters and page 0 stay out of it. */
  private navigate(patch: Partial<ComboFilter>) {
    const f = { ...this.filter(), ...patch };
    if (this.typed !== null && this.typed !== f.q) {
      f.q = this.typed;
      f.page = 0;
    }
    this.typed = null;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: f.q.trim() ? f.q : null, status: f.status || null, stock: f.stock || null, page: f.page || null },
    });
  }
  rowMenu(c: ComboSummary): ActionMenuItem[] {
    const disabled = this.busy();
    const copy = { key: 'duplicate', label: 'Nhân bản' };
    if (c.status === 'RETIRED') return [copy, { key: 'unretire', label: 'Chuyển về Ẩn', disabled }];
    return [
      copy,
      { key: 'toggle', label: c.status === 'PUBLISHED' ? 'Ẩn' : 'Xuất bản', disabled },
      { key: 'retire', label: 'Lưu trữ', disabled },
    ];
  }
  runRow(key: string, c: ComboSummary) {
    if (key === 'duplicate') this.duplicate(c);
    if (key === 'unretire') this.unretire(c);
    if (key === 'toggle') this.toggle(c);
    if (key === 'retire') this.retire(c);
  }
  duplicate(c: ComboSummary) {
    void this.router.navigate(['/admin/combo/moi'], { queryParams: { nguon: c.id } });
  }
  toggle(c: ComboSummary) { this.setStatus(c, c.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED'); }
  unretire(c: ComboSummary) { this.setStatus(c, 'HIDDEN'); }
  async retire(c: ComboSummary) {
    const text = 'Combo sẽ ngừng hiện với khách; đơn cũ không đổi.';
    if (await this.confirm.ask({ title: `Lưu trữ ${c.code}?`, text, yes: 'Lưu trữ' })) this.setStatus(c, 'RETIRED');
  }
  private setStatus(c: ComboSummary, status: ComboStatus) {
    if (this.busy()) return;
    this.busy.set(true);
    this.api.setStatus(c.id, c.version, status).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.show(`Đã chuyển ${c.code} sang ${STATUS_LABELS[status]}.`);
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        const fields = e.error?.fieldErrors ? (Object.values(e.error.fieldErrors) as string[][]).flat() : [];
        // load() clears the message, so it runs before the reason is shown.
        if (e.status === 409) this.load();
        this.error.set(e.status === 409 && !fields.length
          ? 'Combo đã đổi ở phiên khác. Danh sách đã được tải lại.'
          : fields[0] || 'Chưa đổi được trạng thái combo.');
      },
    });
  }
}
