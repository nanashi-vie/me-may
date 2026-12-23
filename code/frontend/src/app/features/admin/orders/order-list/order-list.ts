import { Pagination } from '../../../../shared/pagination/pagination';
import { DATE_PRESETS, DatePreset, matchingPreset, presetRange, shopDay } from '../../../../shared/date-presets/date-presets';
import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  ElementRef,
  computed,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe, DOCUMENT } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  Subject,
  catchError,
  combineLatest,
  debounceTime,
  finalize,
  merge,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { TrashDialog } from '../../trash/trash-dialog/trash-dialog';
import { OrderApi } from '../order-api';
import {
  defaultOrderFilter,
  ExcelExportQuery,
  LotChange,
  LotPick,
  OrderDateField,
  OrderFilter,
  OrderGroup,
  OrderSort,
  OrderStats,
  OrderSummary,
  Page,
  statusLabel,
  statusTone,
  CHANNEL_LABELS,
  WARNING_LABELS,
} from '../order-models';
import { keepEnd, lotKey, vnd } from '../order-values';
import {
  ORDER_TABS,
  OrderSub,
  OrderTab,
  dateKindOf,
  dateRange,
  datesReversed,
  lotOf,
  lotQuery,
  orderQuery,
  parseOrderQuery,
  rangeOf,
  tabOf,
} from './order-groups';
import { LotManager } from '../lot-manager/lot-manager';
import { OrderDayPreset } from './order-day-preset';
import { OrderRowMenu } from './order-row-menu';
import { ActionMenu } from '../../../../shared/action-menu/action-menu';
import { DayRange, OrderDaySales } from '../order-day-sales/order-day-sales';
import { Toast } from '../../../../shared/toast/toast';
const normalize = (q: string) => q.trim().replace(/\s+/g, ' ');
@Component({
  selector: 'app-order-list',
  imports: [ActionMenu, Pagination, RouterLink, DatePipe, TrashDialog, OrderDayPreset, OrderRowMenu, OrderDaySales, LotManager],
  templateUrl: './order-list.html',
  styleUrls: ['../orders.scss', './order-list.scss', './order-export.scss'],
})
export class OrderList {
  private readonly api = inject(OrderApi);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly view = this.document.defaultView;
  private readonly trash = viewChild.required(TrashDialog);
  private readonly daySales = viewChild(OrderDaySales);
  readonly lotManager = viewChild(LotManager);
  private readonly lotReloads = new Subject<void>();
  private readonly filterToggle = viewChild<ElementRef<HTMLButtonElement>>('filterToggle');
  private readonly headerActions = viewChild(ActionMenu);
  private readonly exportFromInput = viewChild<ElementRef<HTMLInputElement>>('exportFromInput');
  private readonly injector = inject(Injector);
  private readonly reloads = new Subject<void>();
  private readonly searches = new Subject<string>();
  private typing = false;
  readonly owner = computed(() => this.auth.user()?.role === 'OWNER');
  readonly page = signal<Page<OrderSummary> | null>(null);
  readonly stats = signal<OrderStats | null>(null);
  readonly filter = signal<OrderFilter>(defaultOrderFilter());
  readonly tabs = ORDER_TABS;
  /** Each tab takes the colour of its status badge; "Tất cả" keeps the brand red. */
  readonly tones: Record<OrderGroup, string> = {
    ALL: 'all',
    ACTION: 'draft',
    KEEPING: 'keeping',
    PACKING: 'packing',
    COMPLETED: 'completed',
    CLOSED: 'closed',
  };
  readonly tab = computed(() => tabOf(this.filter().group));
  readonly query = computed(() => orderQuery(this.filter()));
  readonly subActive = computed(() => this.tab().subs.some((s) => this.filter()[s.key] === s.value));
  readonly dateField = signal<OrderDateField>('CREATED');
  readonly dated = computed(() => !!dateKindOf(this.filter()));
  readonly presets = DATE_PRESETS;
  /** Quick day button lit when the active date range is exactly that day. */
  readonly activePreset = computed<{ key: DatePreset['key']; field: OrderDateField } | null>(() => {
    const f = this.filter();
    const field = dateKindOf(f);
    const r = field && rangeOf(f, field);
    const preset = r && matchingPreset(r.from, r.to);
    return field && preset ? { key: preset.key, field } : null;
  });
  /** Dates typed in the filter row; a quick day only lights its own button, so nothing moves. */
  readonly manualDated = computed(() => this.dated() && !this.activePreset());
  readonly activeFrom = computed(() => rangeOf(this.filter(), this.dateField()).from);
  readonly activeTo = computed(() => rangeOf(this.filter(), this.dateField()).to);
  /** The book-added filter, or null. */
  readonly soldRange = computed(() => {
    const { soldFrom, soldTo } = this.filter();
    return soldFrom || soldTo ? { from: soldFrom, to: soldTo } : null;
  });
  readonly lot = computed(() => lotOf(this.filter()));
  /** Every lot name, newest first; read when the filter row opens. */
  private readonly lots = signal<string[]>([]);
  /** The chosen lot stays selectable when the link spells it differently or it is no longer used. */
  readonly lotOptions = computed(() => {
    const current = this.filter().lot;
    const key = current && lotKey(current);
    const options = this.lots().map((label) => ({ label, selected: !!key && lotKey(label) === key }));
    return current && !options.some((o) => o.selected) ? [...options, { label: current, selected: true }] : options;
  });
  readonly highlightSold = computed(
    () => !!this.soldRange() || (this.filter().sort || '').startsWith('sold_'),
  );
  readonly filteringByHandover = computed(
    () => !!(this.filter().completedFrom || this.filter().completedTo),
  );
  readonly canSortHandover = computed(() =>
    ['ALL', 'COMPLETED', 'CLOSED'].includes(this.tab().group),
  );
  readonly highlightHandover = computed(
    () =>
      this.filteringByHandover() ||
      this.filter().sort === 'completed_desc' ||
      this.filter().sort === 'completed_asc',
  );
  readonly customerName = computed(
    () => this.page()?.items[0]?.customerNameSnapshot || 'một khách',
  );
  /** Customer the export can narrow to: a search whose every result is one customer. */
  readonly exportCustomerId = computed(() => {
    const p = this.page();
    if (!this.filter().q || !p?.items.length || p.totalElements !== p.items.length) return undefined;
    const ids = new Set(p.items.map((o) => o.customerId));
    return ids.size === 1 ? p.items[0].customerId : undefined;
  });
  /** What the box shows; kept apart from the query so typing is never trimmed under the cursor. */
  readonly searchText = signal('');
  readonly datesReversed = computed(() => datesReversed(this.filter()));
  readonly filterOpen = signal(false);
  readonly loading = signal(true);
  readonly error = signal('');
  private readonly toast = inject(Toast);
  readonly statusLabel = statusLabel;
  readonly warningLabels = WARNING_LABELS;
  readonly money = vnd;
  readonly keepEnd = keepEnd;
  readonly exportOpen = signal(false);
  readonly exportFrom = signal(shopDay());
  readonly exportTo = signal(shopDay());
  readonly exportBusy = signal(false);
  readonly exportError = signal('');
  /** Quick ranges of the export box; null once a date is typed. */
  readonly exportPresets = [
    { key: 'today', label: 'Hôm nay' },
    { key: 'yesterday', label: 'Hôm qua' },
    { key: 'week', label: '7 ngày' },
    { key: 'all', label: 'Tất cả' },
  ] as const;
  readonly exportPreset = signal<(typeof this.exportPresets)[number]['key'] | null>('today');
  readonly exportStatusOptions = [
    { value: 'DRAFT', label: 'Nháp' },
    { value: 'KEEPING', label: 'Đang keep' },
    { value: 'READY_TO_SHIP', label: 'Đóng gói' },
    { value: 'COMPLETED', label: 'Hoàn tất' },
  ] as const;
  readonly exportStatuses = signal<ExcelExportQuery['statuses']>(['DRAFT', 'KEEPING', 'READY_TO_SHIP', 'COMPLETED']);
  readonly exportOnlyCustomer = signal(true);
  constructor() {
    let seenEpoch = this.auth.epoch();
    combineLatest([
      this.route.queryParamMap,
      this.reloads.pipe(startWith(undefined)),
      toObservable(this.auth.epoch),
    ])
      .pipe(
        switchMap(([params, , epoch]) => {
          this.page.set(null);
          this.loading.set(true);
          this.error.set('');
          // Counts stay up while the next ones load, but never across sessions.
          if (epoch !== seenEpoch || !this.owner()) this.stats.set(null);
          seenEpoch = epoch;
          const before = this.filter(),
            f = parseOrderQuery(params);
          this.filter.set(f);
          if (f.q !== before.q && !this.typing && normalize(this.searchText()) !== f.q)
            this.searchText.set(f.q);
          const kind = dateKindOf(f);
          if (kind) this.dateField.set(kind);
          const now = kind ? rangeOf(f, kind) : null,
            was = kind ? rangeOf(before, kind) : null;
          const dateChanged =
            !!now && !!was && ((!!now.from && now.from !== was.from) || (!!now.to && now.to !== was.to));
          if (dateChanged && !matchingPreset(now!.from, now!.to)) this.filterOpen.set(true);
          if (!this.owner()) {
            this.loading.set(false);
            return of(null);
          }
          if (this.datesReversed()) {
            this.stats.set(null);
            this.loading.set(false);
            return of(null);
          }
          return merge(
            this.api.list(f).pipe(
              catchError(() => {
                this.error.set('Chưa tải được đơn hàng. Vui lòng thử lại.');
                return of(null);
              }),
              tap((page) => this.showPage(page)),
            ),
            this.api.stats(f).pipe(
              catchError(() => of(null)),
              tap((stats) => this.stats.set(stats)),
            ),
          );
        }),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe();
    combineLatest([toObservable(this.filterOpen), toObservable(this.auth.epoch), this.lotReloads.pipe(startWith(undefined))])
      .pipe(
        switchMap(([open]) =>
          open && this.owner() ? this.api.lots(true).pipe(catchError(() => of(this.lots()))) : of([]),
        ),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((lots) => this.lots.set(lots));
    this.searches
      .pipe(debounceTime(300), takeUntilDestroyed(this.destroy))
      .subscribe((q) => {
        this.typing = false;
        this.navigate({ q: normalize(q), page: 0 });
      });
  }
  search(q: string) {
    this.typing = true;
    this.searchText.set(q);
    this.searches.next(q);
  }
  presetField(p: DatePreset): OrderDateField | null {
    const active = this.activePreset();
    return active?.key === p.key ? active.field : null;
  }
  pickPreset(p: DatePreset, field: OrderDateField) {
    this.dateField.set(field);
    const r = presetRange(p);
    this.navigate({ ...dateRange(field, r.from, r.to), page: 0 });
  }
  clearPreset() {
    this.dateField.set('CREATED');
    this.navigate({ ...dateRange('CREATED', '', ''), page: 0 });
  }
  changeDateField(field: OrderDateField) {
    this.dateField.set(field);
    if (!this.dated()) return;
    const f = this.filter();
    const r = rangeOf(f, dateKindOf(f)!);
    this.navigate({ ...dateRange(field, r.from, r.to), page: 0 });
  }
  changeDate(edge: 'from' | 'to', value: string) {
    const field = this.dateField();
    const from = edge === 'from' ? value : this.activeFrom();
    const to = edge === 'to' ? value : this.activeTo();
    this.navigate({ ...dateRange(field, from, to), page: 0 });
  }
  tabQuery(t: OrderTab) {
    return orderQuery({
      ...this.filter(),
      group: t.group,
      status: 'ALL',
      keepWarning: 'ALL',
      packing: 'ALL',
      sort: '',
      page: 0,
    });
  }
  toggleSort(field: 'created' | 'sold' | 'completed') {
    if (field === 'completed' && !this.canSortHandover()) return;
    const cur = this.filter().sort || '';
    const desc = `${field}_desc` as OrderSort;
    const asc = `${field}_asc` as OrderSort;
    const next: OrderSort | '' = cur === desc ? asc : cur === asc ? '' : desc;
    this.navigate({ sort: next, page: 0 });
  }
  /** Latest book-added day as dd/MM/yyyy, only when it is not the day the order was made. */
  soldLine(o: OrderSummary): string | null {
    if (!o.lastSoldOn || o.lastSoldOn === shopDay(new Date(o.createdAt))) return null;
    const [y, m, d] = o.lastSoldOn.split('-');
    return `${d}/${m}/${y}`;
  }
  sortDirection(field: 'created' | 'sold' | 'completed'): 'desc' | 'asc' | '' {
    const s = this.filter().sort || '';
    if (s === field + '_desc') return 'desc';
    if (s === field + '_asc') return 'asc';
    return '';
  }
  sortAriaLabel(field: 'created' | 'sold' | 'completed'): string {
    const label = { created: 'Ngày tạo', sold: 'Ngày thêm sách', completed: 'Ngày bàn giao' }[field];
    const dir = this.sortDirection(field);
    if (dir === 'desc') return `${label}: đang xếp mới đến cũ, bấm để xếp cũ đến mới`;
    if (dir === 'asc') return `${label}: đang xếp cũ đến mới, bấm để bỏ sắp xếp`;
    return `Sắp xếp theo ${label} mới đến cũ`;
  }
  selectSub(s: OrderSub | null) {
    this.navigate({
      status: 'ALL',
      keepWarning: 'ALL',
      packing: 'ALL',
      page: 0,
      ...(s ? { [s.key]: s.value } : {}),
    });
  }
  /** Day sales card: show every order with books added on the cards' days, or drop the day and lot filters. */
  toggleDaySales(r: DayRange) {
    if (this.soldRange() || this.lot()) {
      const days = this.soldRange() ? dateRange('SOLD', '', '') : {};
      if (this.soldRange()) this.dateField.set('CREATED');
      this.navigate({ ...days, ...lotQuery(null), page: 0 });
      return;
    }
    this.showSold(r, null);
  }
  /** A lot on a card: on "Tất cả" the orders with books of that lot added on the cards' days; in a tab or with
   *  order dates the cards count whole orders, so only the lot is added. */
  pickCardLot({ range, lot }: { range: DayRange; lot: LotPick }) {
    const kind = dateKindOf(this.filter());
    if (this.tab().group === 'ALL' && (!kind || kind === 'SOLD')) this.showSold(range, lot);
    else this.navigate({ ...lotQuery(lot), page: 0 });
  }
  /** Value of the lot box: '', 'none' or 'lot:' and the name. */
  changeLot(value: string) {
    const lot: LotPick | null = !value ? null : value === 'none' ? { noLot: true } : { lot: value.slice(4) };
    this.navigate({ ...lotQuery(lot), page: 0 });
  }
  private showSold(r: DayRange, lot: LotPick | null) {
    this.dateField.set('SOLD');
    this.navigate({
      ...lotQuery(lot),
      ...dateRange('SOLD', r.from, r.to),
      group: 'ALL',
      status: 'ALL',
      keepWarning: 'ALL',
      packing: 'ALL',
      sort: '',
      page: 0,
    });
  }
  clearFilters() {
    this.focusFilters();
    this.dateField.set('CREATED');
    this.navigate({ ...dateRange('CREATED', '', ''), ...lotQuery(null), page: 0 });
  }
  /** The clear buttons remove themselves, which would drop keyboard focus to the page. */
  private focusFilters() {
    this.filterToggle()?.nativeElement.focus();
  }
  navigate(patch: Partial<OrderFilter>, replaceUrl = false) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: orderQuery({ ...this.filter(), ...patch }),
      replaceUrl,
    });
  }
  /** Orders leave a tab as they progress, so a remembered page can be past the end. */
  private showPage(page: Page<OrderSummary> | null) {
    if (page && !page.items.length && page.totalPages > 0 && this.filter().page >= page.totalPages) {
      this.navigate({ page: page.totalPages - 1 }, true);
      return;
    }
    this.page.set(page);
    this.loading.set(false);
  }
  refresh() {
    this.reloads.next();
    this.daySales()?.reload();
  }
  /** A lot was created, renamed or merged: the filter follows its books to the new name. */
  lotsChanged(change: LotChange | null) {
    const { lot } = this.filter();
    if (change && lot && lotKey(lot) === lotKey(change.from))
      this.navigate({ ...lotQuery(change.to ? { lot: change.to } : null), page: 0 });
    this.lotReloads.next();
    this.refresh();
  }
  /** The line under the name: one contact channel, else the phone on the order. */
  channelLine(o: OrderSummary) {
    const c = o.customerChannel;
    return c ? CHANNEL_LABELS[c.type] + ': ' + c.value : o.customerPhoneSnapshot || 'Chưa có SĐT';
  }
  matchedBooksLine(o: OrderSummary): string {
    const items = o.matchedItems;
    if (!items?.length) return '';
    const shown = items
      .slice(0, 2)
      .map((i) => `${i.title} ×${i.quantity}`)
      .join(', ');
    const more = items.length - 2;
    return more > 0 ? `${shown} (+${more} cuốn khác)` : shown;
  }
  /** The shipping note under the order total. */
  shippingLine(o: OrderSummary): string {
    if (o.totals.provisional) return 'Tạm tính · chưa có phí ship';
    if (o.shippingProvider === 'PICKUP') return 'Khách tự lấy';
    const fee =
      o.shippingFee ??
      (o.totals.orderTotal !== null ? o.totals.orderTotal - o.totals.goodsTotal : null);
    if (fee === null) return 'Tạm tính · chưa có phí ship';
    return fee === 0 ? 'Miễn phí ship' : 'Phí ship ' + vnd(fee);
  }
  readonly badgeClass = statusTone;
  booksChecked(o: OrderSummary): boolean {
    return o.status === 'READY_TO_SHIP' && !!o.itemLines && o.checkedLines === o.itemLines;
  }
  /** How far a packing order is, and for how many shop days it has waited while books are unchecked. */
  checkLine(o: OrderSummary): string | null {
    if (o.status !== 'READY_TO_SHIP' || !o.itemLines) return null;
    if (this.booksChecked(o)) return 'Đã đối chiếu';
    const day = (at: Date) => Date.parse(shopDay(at));
    const days = o.packingSince ? Math.round((day(new Date()) - day(new Date(o.packingSince))) / 86400000) : 0;
    return `Đối chiếu ${o.checkedLines ?? 0}/${o.itemLines}${days > 0 ? ` · Chờ ${days} ngày` : ''}`;
  }
  overpaidAmount(o: OrderSummary): number {
    if (
      o.status !== 'COMPLETED' ||
      o.totals.paymentStatus !== 'OVERPAID' ||
      o.totals.orderTotal === null
    )
      return 0;
    return Math.max(0, o.totals.paidAmount - o.totals.orderTotal);
  }
  /** Enter on the row itself opens it; Enter on the ⋮ menu stays with the menu. */
  openRowKey(event: Event, id: string) {
    if (event.target !== event.currentTarget) return;
    void this.router.navigate(['/admin/orders', id], { queryParams: this.query() });
  }
  openRow(event: MouseEvent, id: string) {
    if ((event.target as Element).closest('a, button, [role="menu"]') || this.view?.getSelection()?.toString()) return;
    const queryParams = this.query();
    if (event.ctrlKey || event.metaKey) {
      const url = this.router.serializeUrl(this.router.createUrlTree(['/admin/orders', id], { queryParams }));
      this.view?.open(url, '_blank', 'noopener');
    } else void this.router.navigate(['/admin/orders', id], { queryParams });
  }
  askTrash({ id, version, orderCode, customerNameSnapshot, trashable, totals }: OrderSummary) {
    const blocked = trashable
      ? undefined
      : `Đơn còn giữ ${vnd(totals.paidAmount)} của khách. Ghi nhận hoàn tiền trước khi xóa.`;
    this.trash().open({ id, version, code: orderCode, name: customerNameSnapshot, blocked });
  }
  onTrashed(code: string) {
    this.toast.show('Đã chuyển ' + code + ' vào Thùng rác.');
    this.refresh();
  }
  pickExportPreset(key: (typeof this.exportPresets)[number]['key']) {
    this.exportPreset.set(key);
    if (key === 'all') return;
    const today = shopDay();
    const range =
      key === 'week'
        ? { from: presetRange({ key: 'today', label: '', daysAgo: 6 }).from, to: today }
        : presetRange(DATE_PRESETS.find((p) => p.key === key)!);
    this.exportFrom.set(range.from);
    this.exportTo.set(range.to);
  }
  typeExportDate(which: 'from' | 'to', value: string) {
    (which === 'from' ? this.exportFrom : this.exportTo).set(value);
    this.exportPreset.set(null);
  }
  toggleExportStatus(value: ExcelExportQuery['statuses'][number], on: boolean) {
    const order = this.exportStatusOptions.map((o) => o.value);
    this.exportStatuses.update((list) =>
      order.filter((s) => (s === value ? on : list.includes(s))),
    );
  }
  readonly headerMenu = computed(() => [
    { key: 'lots', label: 'Quản lý lô' },
    { key: 'export', label: this.exportBusy() ? 'Đang tải file Excel…' : 'Xuất Excel', disabled: this.exportBusy() },
    { key: 'reimport', label: 'Nhập lại', link: '/admin/orders/nhap-doi-chieu' },
  ]);
  runHeaderAction(key: string) {
    if (key === 'lots') this.lotManager()?.open();
    if (key === 'export') this.openExport();
  }
  private openExport() {
    this.exportError.set('');
    this.exportOnlyCustomer.set(true);
    this.exportOpen.set(true);
    afterNextRender(() => this.exportFromInput()?.nativeElement.focus(), { injector: this.injector });
  }
  closeExport(refocus = true) {
    this.exportOpen.set(false);
    if (refocus) this.headerActions()?.focus();
  }
  @HostListener('document:click', ['$event'])
  outsideExport(event: MouseEvent) {
    // The path, not contains(): the menu item that opened the box is already gone from the page.
    const inside = event.composedPath().some((n) => (n as Element).matches?.('.sales-export, [role="menuitem"]'));
    if (this.exportOpen() && !this.exportBusy() && !inside)
      this.closeExport(false);
  }
  downloadSalesExport() {
    if (this.exportBusy() || !this.owner()) return;
    const all = this.exportPreset() === 'all';
    const from = this.exportFrom(),
      to = this.exportTo();
    if (!all && (!from || !to)) {
      this.exportError.set('Chọn đủ Từ ngày và Đến ngày');
      return;
    }
    if (!all && from > to) {
      this.exportError.set('Từ ngày phải trước hoặc bằng Đến ngày');
      return;
    }
    if (!this.exportStatuses().length) return;
    const query: ExcelExportQuery = all ? { all: true, statuses: this.exportStatuses() } : { from, to, statuses: this.exportStatuses() };
    const customerId = this.exportCustomerId();
    if (customerId && this.exportOnlyCustomer()) query.customerId = customerId;
    const epoch = this.auth.epoch();
    this.exportBusy.set(true);
    this.exportError.set('');
    this.api
      .excelExport(query)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.exportBusy.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (epoch !== this.auth.epoch()) return;
          if (!response.body?.size) return this.exportRefused('Không xuất được file. Vui lòng thử lại.');
          const name = /filename="?([^";]+)"?/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1];
          const url = URL.createObjectURL(response.body);
          const link = this.document.createElement('a');
          link.href = url;
          link.download = name ?? 'me-may-don-hang.xlsx';
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 0);
          if (this.exportOpen()) this.closeExport();
        },
        error: (e: HttpErrorResponse) => void this.exportFailed(e, epoch),
      });
  }
  private async exportFailed(e: HttpErrorResponse, epoch: number) {
    let message = 'Không xuất được file. Vui lòng thử lại.';
    if (e.status === 403) message = 'Chỉ chủ tiệm được xuất Excel.';
    else if (e.status === 400) {
      // The file request asks for a blob, so a JSON error body arrives as a Blob.
      try {
        const body = e.error instanceof Blob ? JSON.parse(await e.error.text()) : e.error;
        message = body?.fieldErrors?.range?.[0] || message;
      } catch {
        /* keep the generic message */
      }
    }
    if (epoch === this.auth.epoch()) this.exportRefused(message);
  }
  /** The box may be closed by now: without it, a missing file would have no reason. */
  private exportRefused(message: string) {
    this.exportError.set(message);
    this.exportOpen.set(true);
  }
  canLeave() {
    return true;
  }
}
