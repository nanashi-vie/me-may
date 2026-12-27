import { CoverThumb } from '../../../shared/cover-thumb/cover-thumb';
import { Component, computed, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, debounceTime, of, Subject, switchMap } from 'rxjs';
import { VndInput } from '../books/vnd-input';
import { OrderApi } from '../orders/order-api';
import { CatalogCandidate } from '../orders/order-models';
import { BookInfo, CampaignDetail, CampaignSummary, CampaignWrite, FlashSaleApi } from './flash-sale-api';
import {
  CampaignState, defaultCampaignId, discountPercent, errorsWithoutRow, parseBookCodes, repriceRows, Row, rowError,
  sortCampaigns, suggestedPrice,
} from './flash-sale-model';
import { Toast } from '../../../shared/toast/toast';
import { Confirm, discard } from '../../../shared/confirm/confirm';

const MAX_BOOKS = 200;
/** Most codes the server looks up at once. */
const MAX_LOOKUP = 200;
const HOUR = 3600000;
const money = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

/** ISO instant → `yyyy-MM-ddTHH:mm` in Vietnam time (UTC+7) for datetime-local. */
export function vietnamLocal(iso: string) {
  return new Date(Date.parse(iso) + 7 * HOUR).toISOString().slice(0, 16);
}
/** datetime-local value typed in Vietnam time → ISO instant. */
export function vietnamIso(local: string) {
  return new Date(local + ':00+07:00').toISOString();
}
const dayMonth = (local: string) => `${local.slice(8, 10)}/${local.slice(5, 7)}`;
const shortTime = (iso: string) => {
  const local = vietnamLocal(iso);
  return `${dayMonth(local)} ${local.slice(11, 16)}`;
};
function span(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(minutes / 1440), hours = Math.floor((minutes % 1440) / 60), rest = minutes % 60;
  if (days) return `${days} ngày ${hours} giờ`;
  return hours ? `${hours} giờ ${rest} phút` : `${rest} phút`;
}

@Component({
  selector: 'app-flash-sale-editor',
  imports: [CoverThumb, FormsModule, VndInput],
  templateUrl: './flash-sale.html',
  styleUrl: './flash-sale.scss',
})
export class FlashSaleEditor {
  private readonly api = inject(FlashSaleApi);
  private readonly orders = inject(OrderApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly queries = new Subject<string>();

  readonly campaigns = signal<CampaignSummary[]>([]);
  readonly cards = computed(() => sortCampaigns(this.campaigns()));
  readonly selectedId = signal<number | null>(null);
  readonly detail = signal<CampaignDetail | null>(null);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  readonly fieldErrors = signal<Record<string, string[]>>({});
  readonly dirty = signal(false);

  readonly name = signal('');
  readonly startsAt = signal('');
  readonly endsAt = signal('');
  readonly pricePerKg = signal<number | null>(null);
  readonly rows = signal<Row[]>([]);
  readonly codes = signal('');
  readonly addReport = signal('');
  readonly query = signal('');
  readonly suggestions = signal<CatalogCandidate[]>([]);
  readonly now = signal(Date.now());
  private autoName = '';
  /** The campaign last asked for, shown or not; null is the new form. */
  private target: number | null = null;

  readonly state = computed<CampaignState>(() => this.detail()?.summary.state ?? 'UPCOMING');
  readonly readOnly = computed(() => this.state() === 'ENDED');
  readonly running = computed(() => this.state() === 'RUNNING');
  readonly isNew = computed(() => this.detail() === null);
  private readonly savedCodes = computed(() => new Set(this.detail()?.items.map(i => i.book.bookCode) ?? []));
  readonly rowErrors = computed(() => this.rows().map((row, i) => {
    const fields = this.fieldErrors();
    const local = rowError(row, this.state(), this.savedCodes().has(row.book.bookCode));
    const server = [...(fields[`items[${i}].bookCode`] ?? []), ...(fields[`items[${i}].salePriceVnd`] ?? [])];
    return [...new Set([local, ...server].filter((e): e is string => !!e))];
  }));
  readonly timeStatus = computed(() => {
    const start = this.startsAt(), end = this.endsAt();
    if (!start || !end) return '';
    const startMs = Date.parse(vietnamIso(start)), endMs = Date.parse(vietnamIso(end)), now = this.now();
    if (!(startMs < endMs)) return '';
    if (now < startMs) return `Bắt đầu sau ${span(startMs - now)}`;
    if (now < endMs) return `Còn ${span(endMs - now)}`;
    return `Đã kết thúc ${shortTime(vietnamIso(end))}`;
  });

  constructor() {
    const destroy = inject(DestroyRef);
    if (typeof window !== 'undefined') {
      const timer = setInterval(() => this.now.set(Date.now()), 30000);
      destroy.onDestroy(() => clearInterval(timer));
    }
    this.queries.pipe(
      debounceTime(300),
      switchMap(q => q ? this.orders.catalog(q, 0, 10).pipe(catchError(() => of(null))) : of(null)),
      takeUntilDestroyed(destroy),
    ).subscribe(page => this.suggestions.set(page?.items.slice(0, 10) ?? []));
  }

  ngOnInit() {
    this.load(Number(this.route.snapshot.queryParamMap.get('dot')) || null);
  }

  money(value: number | null) {
    return value === null ? '—' : money.format(value) + 'đ';
  }
  range(c: CampaignSummary) {
    return `${shortTime(c.startsAt)} – ${shortTime(c.endsAt)}`;
  }
  stateLabel(state: CampaignState) {
    return { RUNNING: 'Đang chạy', UPCOMING: 'Sắp diễn ra', ENDED: 'Đã kết thúc' }[state];
  }
  priceRange(row: Row) {
    const { priceMinVnd: min, priceMaxVnd: max } = row.book;
    return min === null ? '—' : max === null || max === min ? this.money(min) : `${this.money(min)}–${this.money(max)}`;
  }
  discount(row: Row) {
    const { salePriceVnd: sale } = row, min = row.book.priceMinVnd;
    return sale !== null && min !== null && sale < min ? `-${discountPercent(sale, min)}%` : '';
  }
  fieldError(key: string) {
    return this.fieldErrors()[key]?.join(' ') ?? '';
  }
  nameSuggestion() {
    return this.startsAt() ? `Flash Sale ${dayMonth(this.startsAt())}` : 'Flash Sale dd/MM';
  }

  private async load(wanted: number | null) {
    this.target = wanted;
    const list = await this.loadCards();
    if (list) await this.open(list.some(c => c.id === wanted) ? wanted : defaultCampaignId(list));
  }

  private async loadCards() {
    this.error.set('');
    this.busy.set(true);
    try {
      const list = await this.api.list();
      this.campaigns.set(list);
      this.loaded.set(true);
      return list;
    } catch {
      this.error.set('Chưa tải được danh sách đợt. Kiểm tra phiên đăng nhập rồi thử lại.');
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  async reload() {
    if (this.busy()) return;
    // The server knows nothing of a new form: only the cards are read again, what was typed stays.
    if (this.loaded() && this.target === null) {
      this.loadCards();
      return;
    }
    if (this.dirty() && (!(await this.canLeave()) || this.busy())) return;
    this.dirty.set(false);
    this.load(this.target);
  }

  async select(id: number | null) {
    if (this.busy() || (id === this.selectedId() && !this.isNew())) return;
    if (id === null && this.isNew() && !this.dirty()) return;
    if (this.dirty() && (!(await this.canLeave()) || this.busy())) return;
    this.dirty.set(false);
    this.open(id);
  }

  private async open(id: number | null) {
    this.target = id;
    this.notice.set('');
    this.error.set('');
    this.setUrl(id);
    if (id === null) {
      this.fill(null, { name: '', startsAt: '', endsAt: '', pricePerKg: null, rows: [] });
      return;
    }
    this.busy.set(true);
    try {
      this.accept(await this.api.get(id));
    } catch {
      this.error.set('Chưa tải được đợt này. Thử tải lại.');
    } finally {
      this.busy.set(false);
    }
  }

  private setUrl(id: number | null) {
    this.router.navigate([], {
      relativeTo: this.route, queryParams: { dot: id }, queryParamsHandling: 'merge', replaceUrl: true,
    });
  }

  private fill(detail: CampaignDetail | null, v: {
    name: string; startsAt: string; endsAt: string; pricePerKg: number | null; rows: Row[];
  }) {
    this.detail.set(detail);
    this.target = detail?.summary.id ?? null;
    this.selectedId.set(detail?.summary.id ?? null);
    this.name.set(v.name);
    this.startsAt.set(v.startsAt);
    this.endsAt.set(v.endsAt);
    this.pricePerKg.set(v.pricePerKg);
    this.rows.set(v.rows);
    this.autoName = '';
    this.codes.set('');
    this.addReport.set('');
    this.query.set('');
    this.suggestions.set([]);
    this.fieldErrors.set({});
    this.dirty.set(false);
  }

  private accept(detail: CampaignDetail) {
    const s = detail.summary;
    this.fill(detail, {
      name: s.name, startsAt: vietnamLocal(s.startsAt), endsAt: vietnamLocal(s.endsAt),
      pricePerKg: s.pricePerKgVnd, rows: detail.items.map(i => ({ ...i, book: { ...i.book } })),
    });
    this.campaigns.update(list => [...list.filter(c => c.id !== s.id), s]);
  }

  private touch() {
    this.dirty.set(true);
    this.notice.set('');
  }

  setName(value: string) {
    this.name.set(value);
    this.touch();
  }

  setStart(value: string) {
    this.startsAt.set(value);
    if (value && (!this.name().trim() || this.name() === this.autoName)) {
      this.autoName = this.nameSuggestion();
      this.name.set(this.autoName);
    }
    this.touch();
  }

  setEnd(value: string) {
    this.endsAt.set(value);
    this.touch();
  }

  /** While typing, an empty field keeps the override flags so the next value still reprices. */
  setPerKg(value: number | null) {
    this.pricePerKg.set(value);
    if (value !== null) this.rows.update(rows => repriceRows(rows, value));
    this.touch();
  }

  /** Field left empty (blur): every price becomes a manual price, values kept. */
  commitPerKg() {
    if (this.pricePerKg() !== null || this.readOnly()) return;
    const rows = this.rows();
    if (rows.every(r => r.priceOverridden)) return;
    this.rows.set(repriceRows(rows, null));
    this.touch();
  }

  setPrice(index: number, value: number | null) {
    this.rows.update(rows => rows.map((row, i) => i !== index ? row : {
      ...row, salePriceVnd: value,
      priceOverridden: value !== suggestedPrice(this.pricePerKg(), row.book.weightG),
    }));
    this.touch();
  }

  recalculate(index: number) {
    this.rows.update(rows => rows.map((row, i) => i !== index ? row : {
      ...row, salePriceVnd: suggestedPrice(this.pricePerKg(), row.book.weightG), priceOverridden: false,
    }));
    this.touch();
  }

  removeRow(index: number) {
    this.rows.update(rows => rows.filter((_, i) => i !== index));
    this.fieldErrors.update(({ items: _, ...errors }) => errorsWithoutRow(errors, index));
    this.touch();
  }

  setQuery(value: string) {
    this.query.set(value);
    if (!value.trim()) this.suggestions.set([]);
    this.queries.next(value.trim());
  }

  async pick(candidate: CatalogCandidate) {
    this.query.set('');
    this.suggestions.set([]);
    await this.addCodes([candidate.bookCode]);
  }

  async addPasted() {
    const codes = parseBookCodes(this.codes());
    if (!codes.length || this.busy()) return;
    if (await this.addCodes(codes)) this.codes.set('');
  }

  private async addCodes(codes: string[]) {
    const have = new Set(this.rows().map(r => r.book.bookCode.toUpperCase()));
    const existing = codes.filter(code => have.has(code.toUpperCase()));
    const wanted = codes.filter(code => !have.has(code.toUpperCase()));
    const room = Math.max(MAX_BOOKS - this.rows().length, 0);
    const books: BookInfo[] = [], notFound: string[] = [];
    let full = wanted, added = 0;
    if (wanted.length && room) {
      this.busy.set(true);
      try {
        // Only books that exist take a place, so a long list goes on until the campaign is full.
        while (full.length && books.length < room) {
          const found = await this.api.books(full.slice(0, MAX_LOOKUP));
          full = full.slice(MAX_LOOKUP);
          books.push(...found.books.filter(b => !have.has(b.bookCode.toUpperCase())));
          notFound.push(...found.notFound);
        }
        full = [...books.splice(room).map(b => b.bookCode), ...full];
        const fresh = books.map(book => ({
          book, salePriceVnd: suggestedPrice(this.pricePerKg(), book.weightG), priceOverridden: false,
        }));
        added = fresh.length;
        if (added) {
          this.rows.update(rows => [...rows, ...fresh]);
          this.fieldErrors.update(({ items: _, ...errors }) => errors);
          this.touch();
        }
      } catch {
        this.addReport.set('Chưa tra được mã sách. Thử lại.');
        return false;
      } finally {
        this.busy.set(false);
      }
    }
    const parts = [`Đã thêm ${added} cuốn`];
    if (notFound.length) parts.push(`không tìm thấy: ${notFound.join(', ')}`);
    if (existing.length) parts.push(`đã có trong đợt: ${existing.join(', ')}`);
    if (full.length) parts.push(`vượt quá ${MAX_BOOKS} cuốn: ${full.join(', ')}`);
    this.addReport.set(parts.join('; '));
    return true;
  }

  private validate(): Record<string, string[]> {
    const errors: Record<string, string[]> = {};
    const name = this.name().trim();
    if (!name) errors['name'] = ['Nhập tên đợt.'];
    else if (name.length > 100) errors['name'] = ['Tên đợt tối đa 100 ký tự.'];
    if (!this.startsAt()) errors['startsAt'] = ['Nhập giờ bắt đầu.'];
    if (!this.endsAt()) errors['endsAt'] = ['Nhập giờ kết thúc.'];
    else if (this.startsAt() && this.startsAt() >= this.endsAt())
      errors['endsAt'] = ['Giờ kết thúc phải sau giờ bắt đầu.'];
    if (!this.rows().length) errors['items'] = ['Thêm ít nhất một cuốn sách.'];
    return errors;
  }

  async save() {
    if (this.busy() || this.readOnly()) return;
    this.error.set('');
    this.notice.set('');
    const errors = this.validate();
    this.fieldErrors.set(errors);
    const rowsBad = this.rowErrors().some(e => e.length);
    if (Object.keys(errors).length || rowsBad) {
      this.error.set(rowsBad ? 'Sửa lỗi ở các dòng sách trước khi lưu.' : 'Kiểm tra các ô báo lỗi.');
      return;
    }
    const current = this.detail();
    const write: CampaignWrite = {
      version: current?.summary.version ?? null,
      name: this.name().trim(),
      startsAt: this.running() ? current!.summary.startsAt : vietnamIso(this.startsAt()),
      endsAt: vietnamIso(this.endsAt()),
      pricePerKgVnd: this.pricePerKg(),
      items: this.rows().map(r => ({
        bookCode: r.book.bookCode, salePriceVnd: r.salePriceVnd, priceOverridden: r.priceOverridden,
      })),
    };
    this.busy.set(true);
    try {
      const saved = current ? await this.api.update(current.summary.id, write) : await this.api.create(write);
      this.accept(saved);
      this.setUrl(saved.summary.id);
      this.toast.show('Đã lưu đợt.');
    } catch (e) {
      this.fail(e, 'Chưa lưu được. Kiểm tra dữ liệu và thử lại.');
    } finally {
      this.busy.set(false);
    }
  }

  async end() {
    const current = this.detail();
    if (!current || !this.running() || this.busy()) return;
    const lost = this.dirty() ? ' Thay đổi chưa lưu sẽ bị bỏ.' : '';
    const sure = await this.confirm.ask({
      title: `Kết thúc ngay đợt "${current.summary.name}"?`,
      text: `Khách sẽ không còn thấy giá sale.${lost}`,
      yes: 'Kết thúc đợt',
      danger: true,
    });
    if (!sure || this.busy()) return;
    this.busy.set(true);
    try {
      this.accept(await this.api.end(current.summary.id, current.summary.version));
      this.toast.show('Đã kết thúc đợt.');
    } catch (e) {
      this.fail(e, 'Chưa kết thúc được đợt. Thử lại.');
    } finally {
      this.busy.set(false);
    }
  }

  async remove() {
    const current = this.detail();
    if (!current || this.state() !== 'UPCOMING' || this.busy()) return;
    const sure = await this.confirm.ask({
      title: `Xóa đợt "${current.summary.name}"?`,
      text: 'Không thể hoàn tác.',
      yes: 'Xóa đợt',
      danger: true,
    });
    if (!sure || this.busy()) return;
    this.busy.set(true);
    try {
      await this.api.remove(current.summary.id, current.summary.version);
      const list = this.campaigns().filter(c => c.id !== current.summary.id);
      this.campaigns.set(list);
      this.dirty.set(false);
      this.busy.set(false);
      await this.open(defaultCampaignId(list));
      this.toast.show('Đã xóa đợt.');
    } catch (e) {
      this.fail(e, 'Chưa xóa được đợt. Thử lại.');
    } finally {
      this.busy.set(false);
    }
  }

  /** Copies the saved campaign (unsaved edits are dropped after asking) into an unsaved new form. */
  async copy() {
    const source = this.detail();
    if (!source || this.busy()) return;
    if (this.dirty() && (!(await this.canLeave()) || this.busy())) return;
    this.setUrl(null);
    this.fill(null, {
      name: `${source.summary.name} (bản sao)`, startsAt: '', endsAt: '', pricePerKg: source.summary.pricePerKgVnd,
      rows: source.items.map(i => ({ ...i, book: { ...i.book } })),
    });
    this.dirty.set(true);
    this.notice.set('Đã sao chép thành đợt mới. Chọn thời gian rồi lưu.');
  }

  private fail(e: unknown, fallback: string) {
    const res = e instanceof HttpErrorResponse ? e : null;
    const code = res?.error?.error;
    const fields = res?.error?.fieldErrors as Record<string, string[]> | undefined;
    if (fields && Object.keys(fields).length) this.fieldErrors.set(fields);
    this.error.set(
      res?.status === 409 && code === 'campaign_state'
        ? 'Trạng thái đợt đã đổi (đã bắt đầu hoặc đã kết thúc). Tải lại để xem; nội dung đang sửa được giữ nguyên.'
        : res?.status === 409
          ? 'Dữ liệu đã thay đổi. Tải lại trước khi lưu.'
          : res?.status === 401
            ? 'Phiên hết hạn. Đăng nhập lại ở tab khác rồi lưu; nội dung đang sửa được giữ nguyên.'
            : fields && Object.keys(fields).length
              ? 'Chưa lưu được. Xem các ô báo lỗi.'
              : fallback,
    );
  }

  canLeave(): boolean | Promise<boolean> {
    return !this.dirty() || typeof window === 'undefined' || this.confirm.ask(discard('Đợt sale đang sửa chưa được lưu.'));
  }

  @HostListener('window:beforeunload', ['$event']) beforeUnload(e: BeforeUnloadEvent) {
    if (this.dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  }
}
