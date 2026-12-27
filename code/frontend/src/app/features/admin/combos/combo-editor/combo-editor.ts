import { Component, DestroyRef, HostListener, computed, inject, OnInit, signal, viewChild, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../../core/auth/auth.service';
import { Toast } from '../../../../shared/toast/toast';
import { AGE_LABELS } from '../../books/book-copy';
import { VndInput } from '../../books/vnd-input';
import { OrderApi } from '../../orders/order-api';
import { CatalogCandidate } from '../../orders/order-models';
import { TopicApi, TopicDto } from '../../topics/topic-api';
import { ComboApi } from '../combo-api';
import {
  ComboBook, ComboDetail, ComboStatus, ComboWrite, MAX_BOOKS, STATUS_LABELS, comboTotals, descriptionWarning, vnd,
} from '../combo-model';
import { ComboImages } from '../combo-images/combo-images';
import { Confirm, discard } from '../../../../shared/confirm/confirm';

const bookNumber = (code: string) => /^mm-?0*(\d+)$/i.exec(code.trim())?.[1] ?? null;

@Component({
  selector: 'app-combo-editor',
  imports: [FormsModule, RouterLink, VndInput, ComboImages],
  templateUrl: './combo-editor.html',
  styleUrl: './combo-editor.scss',
})
export class ComboEditor implements OnInit {
  private readonly api = inject(ComboApi);
  private readonly orders = inject(OrderApi);
  private readonly topicApi = inject(TopicApi);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  private readonly destroy = inject(DestroyRef);
  readonly images = viewChild(ComboImages);

  readonly id = signal<string | null>(null);
  readonly loaded = signal<ComboDetail | null>(null);
  readonly source = signal<ComboDetail | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly dirty = signal(false);
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string[]>>({});
  readonly savedId = signal<string | null>(null);
  readonly name = signal('');
  readonly description = signal('');
  readonly price = signal<number | null>(null);
  readonly topicIds = signal<string[]>([]);
  readonly ageGroups = signal<string[]>([]);
  readonly books = signal<ComboBook[]>([]);
  readonly topics = signal<TopicDto[]>([]);
  readonly query = signal('');
  readonly results = signal<CatalogCandidate[]>([]);
  readonly notice = signal('');
  /** Result highlighted with the arrow keys; -1 keeps Enter for the typed code. */
  readonly active = signal(-1);
  readonly dragging = signal<ComboBook | null>(null);

  readonly owner = computed(() => this.auth.user()?.role === 'OWNER');
  readonly readOnly = computed(() => !this.owner());
  readonly status = computed<ComboStatus>(() => this.loaded()?.status ?? 'HIDDEN');
  readonly booksLocked = computed(() => !!this.loaded()?.sold || this.readOnly());
  readonly totals = computed(() => comboTotals(this.books(), this.price()));
  readonly warning = computed(() => descriptionWarning(this.description(), (this.source()?.books ?? []).map((b) => b.title)));
  readonly savedImages = computed(() => this.loaded()?.images ?? []);
  readonly ageOptions = Object.entries(AGE_LABELS);
  readonly statusLabels = STATUS_LABELS;
  readonly maxBooks = MAX_BOOKS;
  readonly vnd = vnd;
  readonly canSave = computed(() => this.owner() && !this.saving() && !this.loading() && !this.images()?.pending() && !this.images()?.hasFailed());
  /** Source books for a duplicate; the owner picks again from those still on sale. */
  readonly sourceBooks = computed(() => this.source()?.books ?? []);

  private requestId = crypto.randomUUID();
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private refreshSeq = 0;
  /** Enter was pressed on this text and its search result is still on its way. */
  private entered: string | null = null;

  ngOnInit() {
    this.topicApi.list().pipe(takeUntilDestroyed(this.destroy)).subscribe((t) => this.topics.set(t));
    const snap = this.route.snapshot;
    const id = snap.paramMap.get('id');
    const nguon = snap.queryParamMap.get('nguon');
    if (id) {
      this.id.set(id);
      this.fetch(id, (d) => this.accept(d));
    } else if (nguon) {
      this.fetch(nguon, (d) => {
        this.source.set(d);
        this.name.set(d.name);
        this.description.set(d.description ?? '');
        this.topicIds.set([...d.topicIds]);
        this.ageGroups.set([...d.ageGroups]);
      });
    }
  }

  private fetch(id: string, done: (d: ComboDetail) => void) {
    this.loading.set(true);
    this.api.detail(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (d) => { done(d); this.loading.set(false); },
      error: () => {
        this.loading.set(false);
        this.error.set('Chưa tải được combo. Kiểm tra mã combo hoặc thử lại.');
      },
    });
  }

  private accept(d: ComboDetail) {
    this.loaded.set(d);
    this.name.set(d.name);
    this.description.set(d.description ?? '');
    this.price.set(d.priceVnd);
    this.topicIds.set([...d.topicIds]);
    this.ageGroups.set([...d.ageGroups]);
    this.books.set(d.books);
    this.dirty.set(false);
  }

  /** keys: the fields just changed, whose errors from the last refused save no longer apply. */
  touch(...keys: string[]) {
    this.dirty.set(true);
    if (keys.some((k) => k in this.fieldErrors()))
      this.fieldErrors.update((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !keys.includes(k))));
  }
  fe(...keys: string[]) { return keys.flatMap((k) => this.fieldErrors()[k] ?? []); }
  percent(p: number | null) {
    return p === null ? '' : new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(p) + '%';
  }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.images()?.pending()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  canLeave(): boolean | Promise<boolean> { return !this.dirty() || this.confirm.ask(discard('Combo đang sửa chưa được lưu.')); }

  setPrice(v: number | null) { this.price.set(v); this.touch('priceVnd'); }
  toggle(list: WritableSignal<string[]>, value: string) {
    list.update((l) => (l.includes(value) ? l.filter((x) => x !== value) : [...l, value]));
    this.touch(list === this.topicIds ? 'topicIds' : 'ageGroups');
  }

  // ---- books
  onQuery(value: string) {
    this.query.set(value);
    this.entered = null;
    this.active.set(-1);
    clearTimeout(this.searchTimer);
    if (!value.trim()) return this.results.set([]);
    this.searchTimer = setTimeout(() => this.search(value), 250);
  }
  private search(q: string) {
    this.orders.catalog(q.trim()).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (p) => {
        if (q.trim() !== this.query().trim()) return;
        this.results.set(p.items);
        this.active.set(-1);
        if (this.entered === q.trim()) {
          this.entered = null;
          this.pickEntered(q.trim(), p.items);
        }
      },
      error: () => {
        if (this.entered === q.trim()) this.entered = null;
        this.notice.set('Chưa tìm được sách. Thử lại sau.');
      },
    });
  }
  /** Arrows move through the results, Enter takes the highlighted one or the typed code, Escape closes the list. */
  key(event: KeyboardEvent) {
    // Enter that only finishes a Vietnamese or other composed word is not a choice.
    if (event.isComposing) return;
    const n = this.results().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!n) return;
      event.preventDefault();
      this.active.update((i) => Math.min(n - 1, Math.max(-1, i + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const hit = this.results()[this.active()];
      if (hit) this.add(hit);
      else this.enter((event.target as HTMLInputElement).value);
    } else if (event.key === 'Escape' && n) {
      event.preventDefault();
      this.results.set([]);
      this.active.set(-1);
    }
  }
  /**
   * A full code plus Enter picks the book; otherwise a single hit is picked. The text is read from the box, which
   * may be ahead of the model while a word is being composed, and the choice waits for the search of that text.
   */
  enter(value = this.query()) {
    const q = value.trim();
    if (!q || this.booksLocked()) return;
    if (value !== this.query()) this.query.set(value);
    clearTimeout(this.searchTimer);
    this.entered = q;
    this.search(q);
  }
  private pickEntered(q: string, items: CatalogCandidate[]) {
    const n = bookNumber(q);
    const hits = n ? items.filter((b) => bookNumber(b.bookCode) === n) : items.length === 1 ? items : [];
    if (hits.length === 1) this.add(hits[0]);
    else this.notice.set(hits.length || (!n && items.length) ? 'Chọn một sách trong danh sách.' : 'Không tìm thấy sách phù hợp.');
  }
  add(c: CatalogCandidate) {
    this.notice.set('');
    if (this.booksLocked()) return;
    if (this.books().some((b) => b.bookCopyId === c.id)) return this.notice.set(`${c.bookCode} đã có trong combo.`);
    if (this.books().length >= MAX_BOOKS) return this.notice.set(`Một combo có tối đa ${MAX_BOOKS} sách.`);
    this.books.update((l) => [...l, {
      bookCopyId: c.id, bookCode: c.bookCode, title: c.title, coverUrl: c.coverUrl, priceMinVnd: c.priceMinVnd,
      priceMaxVnd: c.priceMaxVnd, salePriceVnd: c.salePriceVnd, referenceVnd: c.salePriceVnd ?? c.priceMinVnd,
      weightG: c.weightG, stock: c.stock, publication: c.publication, trashed: false, sharedWith: [],
    }]);
    this.query.set('');
    this.results.set([]);
    this.active.set(-1);
    this.changedBooks();
  }
  remove(b: ComboBook) {
    if (this.booksLocked()) return;
    this.books.update((l) => l.filter((x) => x !== b));
    this.changedBooks();
  }
  move(i: number, delta: number) {
    const list = [...this.books()], to = i + delta;
    if (this.booksLocked() || to < 0 || to >= list.length) return;
    list.splice(to, 0, ...list.splice(i, 1));
    this.books.set(list);
    this.touch('bookCopyIds');
  }
  dragStart(b: ComboBook, e: DragEvent) {
    if (this.booksLocked()) return;
    this.dragging.set(b);
    e.dataTransfer?.setData('text/plain', b.bookCopyId);
  }
  dragOver(e: DragEvent) { if (this.dragging()) e.preventDefault(); }
  drop(target: ComboBook, e: DragEvent) {
    e.preventDefault();
    const src = this.dragging();
    this.dragging.set(null);
    if (src && src !== target) this.move(this.books().indexOf(src), this.books().indexOf(target) - this.books().indexOf(src));
  }
  repick() {
    const have = new Set(this.books().map((b) => b.bookCopyId));
    const pick = this.sourceBooks().filter((b) => b.stock >= 1 && !b.trashed && !have.has(b.bookCopyId));
    if (!pick.length) return;
    this.books.update((l) => [...l, ...pick].slice(0, MAX_BOOKS));
    this.changedBooks();
  }
  clearBooks() { this.books.set([]); this.touch('bookCopyIds'); }

  /** Live stock and sharing for the chosen books, fetched after every change to the list. */
  private changedBooks() {
    this.touch('bookCopyIds');
    const ids = this.books().map((b) => b.bookCopyId);
    if (!ids.length) return;
    const seq = ++this.refreshSeq;
    this.api.books(ids, this.id()).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (live) => {
        if (seq !== this.refreshSeq) return;
        const byId = new Map(live.map((b) => [b.bookCopyId, b]));
        this.books.update((l) => l.map((b) => byId.get(b.bookCopyId) ?? b));
      },
    });
  }
  warnings(b: ComboBook) {
    const out: string[] = [];
    if (b.trashed) out.push('Sách đang trong Thùng rác');
    else if (b.stock < 1) out.push('Hết hàng, còn bán 0');
    if (b.sharedWith.length) out.push(`Chỉ còn ${b.stock} cuốn, đang có trong ${b.sharedWith.join(', ')}`);
    return out;
  }

  // ---- save
  save(status: ComboStatus | null) {
    if (!this.canSave()) return;
    if (!this.name().trim()) return this.error.set('Nhập tên combo.');
    const id = this.id();
    const body: ComboWrite = {
      version: id ? this.loaded()?.version ?? null : null,
      requestId: id ? null : this.requestId,
      name: this.name().trim(),
      description: this.description().trim() || null,
      priceVnd: this.price(),
      topicIds: this.topicIds(),
      ageGroups: this.ageGroups(),
      bookCopyIds: this.books().map((b) => b.bookCopyId),
      mediaIds: this.images()?.ids() ?? [],
      status,
      sourceComboId: id ? null : this.source()?.id ?? null,
    };
    this.saving.set(true);
    this.error.set('');
    this.fieldErrors.set({});
    this.savedId.set(null);
    const call = id ? this.api.update(id, body) : this.api.create(body);
    call.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (d) => {
        this.saving.set(false);
        this.dirty.set(false);
        this.toast.show('Đã lưu combo ' + d.code + '.');
        if (id) this.accept(d);
        else void this.router.navigate(['/admin/combo', d.id], { replaceUrl: true });
      },
      error: (e) => {
        this.saving.set(false);
        this.fail(e);
      },
    });
  }

  private fail(e: { status?: number; error?: { error?: string; fieldErrors?: Record<string, string[]> } }) {
    const code = e.error?.error;
    const fields = e.error?.fieldErrors ? Object.values(e.error.fieldErrors).flat() : [];
    if (e.status === 409 && code === 'combo_already_saved') {
      this.savedId.set(e.error?.fieldErrors?.['id']?.[0] ?? null);
      this.dirty.set(false);
      return this.error.set('Combo đã được lưu ở lần trước.');
    }
    if (e.status === 409 && code === 'combo_items_locked')
      return this.error.set('Combo đã có trong đơn nên không đổi được sách. Muốn đổi sách thì Nhân bản.');
    if (e.status === 409)
      return this.error.set('Combo đã được sửa ở phiên khác. Tải lại trang để xem bản mới; phần đang nhập chưa bị mất.');
    if (e.status === 400 && fields.length) {
      this.fieldErrors.set(e.error?.fieldErrors ?? {});
      const shown = ['name', 'description', 'topicIds', 'ageGroups', 'priceVnd', 'bookCopyIds', 'mediaIds'];
      const rest = Object.entries(e.error?.fieldErrors ?? {}).filter(([k]) => !shown.includes(k)).flatMap(([, v]) => v);
      return this.error.set(rest.length ? rest.join(' ') : 'Kiểm tra các mục báo lỗi bên dưới rồi lưu lại.');
    }
    if (e.status === 403) return this.error.set('Chỉ chủ tiệm mới sửa được combo.');
    this.error.set(!e.status
      ? 'Chưa nhận được phản hồi nên chưa rõ combo đã lưu chưa. Bấm Lưu lại: hệ thống sẽ không tạo combo trùng.'
      : 'Chưa lưu được combo. Kiểm tra dữ liệu rồi thử lại.');
  }

  duplicate() {
    void this.router.navigate(['/admin/combo/moi'], { queryParams: { nguon: this.id() } });
  }
}
