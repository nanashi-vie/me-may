import { CoverThumb } from '../../../../shared/cover-thumb/cover-thumb';
import { shopDay } from '../../../../shared/date-presets/date-presets';
import { Pagination } from '../../../../shared/pagination/pagination';
import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, map, of, switchMap, timeout, timer } from 'rxjs';
import { VndInput } from '../../books/vnd-input';
import { BookApi } from '../../books/book-api';
import { TaxonomyOption } from '../../books/book.models';
import { OrderApi } from '../order-api';
import {
  CatalogCandidate,
  ComboItemsWrite,
  ItemWrite,
  ManualTitle,
  MatchResult,
  OrderDetail,
  OrderItem,
  Page,
} from '../order-models';
import { integer, listedLot, product, vnd } from '../order-values';
import { CorrectionRow, stockNeed } from '../order-correction';
import { TitleSuggest, reveal } from './title-suggest';
import { fold, matchCategories } from './category-match';
import { LotPicker } from './lot-picker';
import { OrderComboForm } from './order-combo-form';
import { Confirm, discard } from '../../../../shared/confirm/confirm';
/** Lot of the line added last that has one, website or outside book, so a run from one lot needs no retyping. */
function lastLot(order: OrderDetail, rows: CorrectionRow[] | null) {
  const staged = rows?.filter((r) => !r.original && r.line?.lotLabel).at(-1)?.line?.lotLabel;
  if (staged) return staged;
  const lots = order.items.filter((i) => i.lotLabel);
  const last = lots.reduce<OrderItem | null>((a, i) => (!a || i.addedAt >= a.addedAt ? i : a), null);
  return last?.lotLabel ?? '';
}
/** Source of the line added last, so a run of outside books needs no switching. */
function lastSource(order: OrderDetail, rows: CorrectionRow[] | null) {
  const staged = rows?.filter((r) => !r.original && r.line).at(-1)?.line?.sourceType;
  const last = order.items.reduce<OrderItem | null>((a, i) => (!a || i.addedAt >= a.addedAt ? i : a), null);
  return staged ?? last?.sourceType ?? 'CATALOG';
}
/** MM codes typed in any case, with or without the dash and leading zeros. */
const bookNumber = (code: string) => /^mm-?0*(\d+)$/i.exec(code.trim())?.[1] ?? null;
/** Outside book added last to this order, for its category. */
function lastManual(order: OrderDetail) {
  const manual = order.items.filter((i) => i.sourceType === 'MANUAL');
  return manual.reduce<OrderItem | null>((a, i) => (!a || i.addedAt >= a.addedAt ? i : a), null);
}
/** Fields a new line takes over from the one before, or from today; easy to leave wrong without noticing. */
type CarriedField = 'lotLabel' | 'categoryText' | 'soldOn';
type FormLine = Omit<ItemWrite, 'version' | 'requestId'>;
/** What was typed for one source, kept while the other one is shown. */
interface SourceDraft {
  title: string;
  bookCopyId: string | null;
  unitPriceVnd: number | null;
  unitWeightGrams: number | null;
  categoryCode: string | null;
  categoryText: string;
  chosen: CatalogCandidate | null;
  lastPrice: number | null;
}
@Component({
  selector: 'app-order-item-form',
  imports: [CoverThumb, NgTemplateOutlet, Pagination, FormsModule, VndInput, TitleSuggest, LotPicker, OrderComboForm],
  templateUrl: './order-item-form.html',
  styleUrls: ['../orders.scss', '../order-picker.scss', './order-item-form.scss'],
})
export class OrderItemForm {
  private readonly api = inject(OrderApi);
  private readonly books = inject(BookApi);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly confirm = inject(Confirm);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private opener: HTMLElement | null = null;
  readonly refreshRequested = output<void>();
  readonly conflict = signal(false);
  readonly refreshing = signal(false);
  readonly retry = output<void>();
  readonly saved = output<FormLine>();
  /** A whole combo to add; the Combo source never goes through the line form. */
  readonly comboSaved = output<ComboItemsWrite>();
  readonly visible = signal(false);
  readonly locked = signal(false);
  readonly error = signal('');
  readonly searching = signal(false);
  readonly money = vnd;
  private readonly titles = new Subject<string>();
  private readonly queries = new Subject<{ q: string; page: number }>();
  private order: OrderDetail | null = null;
  item: OrderItem | null = null;
  private rows: CorrectionRow[] | null = null;
  q = '';
  page = 0;
  catalog: Page<CatalogCandidate> | null = null;
  readonly match = signal<MatchResult | null>(null);
  readonly matchState = signal<'idle' | 'checking' | 'ready' | 'failed'>('idle');
  /** Catalogue book picked in this form; the search list collapses into it. */
  readonly chosen = signal<CatalogCandidate | null>(null);
  /** Extra copies the owner confirmed, for exactly this book and stock. */
  private readonly restock = signal<{ bookId: string; add: number; stock: number; reserved: number } | null>(null);
  /** Price of the outside book picked from earlier orders, only shown as a reminder. */
  readonly lastPrice = signal<number | null>(null);
  private drafts: Partial<Record<'CATALOG' | 'MANUAL', SourceDraft>> = {};
  /** Title just saved by "Thêm và nhập tiếp". */
  readonly added = signal('');
  private addNext = false;
  private readonly wantFocus = signal(false);
  /** Enter was pressed on a full MM code whose result is still on its way. */
  private enteredCode: string | null = null;
  private readonly ngForm = viewChild(NgForm);
  readonly comboForm = viewChild(OrderComboForm);
  /** The Combo side is made on its first use and then kept, hidden, until the dialog closes, so switching keeps it. */
  readonly comboOpened = signal(false);
  /** Field errors of the refused combo save, shown on the books they name. */
  readonly fieldErrors = signal<Record<string, string[]>>({});
  /** Source shown before the last change, to put its draft away. */
  private from: 'CATALOG' | 'MANUAL' | 'COMBO' = 'CATALOG';
  model = {
    sourceType: 'CATALOG' as 'CATALOG' | 'MANUAL' | 'COMBO',
    bookCopyId: null as string | null,
    title: '',
    unitPriceVnd: null as number | null,
    quantity: 1 as number | null,
    unitWeightGrams: null as number | null,
    reason: '',
    confirmed: false,
    soldOn: '',
    lotLabel: '',
    categoryCode: null as string | null,
    categoryText: '',
    saveToCatalogue: false,
  };
  /** The official lots; null until they load or when they failed to, the server then checks the name. */
  readonly lots = signal<string[] | null>(null);
  /** Categories for the type-to-filter box; empty until they load. */
  readonly categories = signal<TaxonomyOption[]>([]);
  /** The list did not load, so a category cannot be picked until it is asked for again. */
  readonly categoriesFailed = signal(false);
  readonly categoryOpen = signal(false);
  readonly categoryActive = signal(0);
  readonly categoryTouched = signal(false);
  /** Carried fields nobody has touched for this line yet. */
  private readonly untouched = signal<readonly CarriedField[]>([]);
  today = shopDay();
  private initial = '';
  constructor() {
    effect(() => {
      if (this.conflict() && this.visible()) this.focusAfterRender('.reload-order');
    });
    // The fields are disabled while the order reloads, so the cursor waits for that.
    effect(() => {
      if (!this.wantFocus() || !this.visible() || this.locked() || this.refreshing()) return;
      this.wantFocus.set(false);
      this.focusAfterRender(
        { MANUAL: 'input[name=title]', COMBO: 'input[name=comboQ]', CATALOG: 'input[name=q]' }[this.model.sourceType],
      );
    });
    this.titles
      .pipe(
        switchMap((title) =>
          !title
            ? of({ state: 'idle' as const, match: null })
            : timer(350).pipe(
                switchMap(() => this.api.matches(title).pipe(timeout(8000))),
                map((match) => ({ state: 'ready' as const, match })),
                catchError(() => of({ state: 'failed' as const, match: null })),
              ),
        ),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((r) => {
        this.match.set(r.match);
        this.matchState.set(r.state);
        this.dropSaveIfListed();
      });
    this.queries
      .pipe(
        debounceTime(300),
        switchMap((f) =>
          this.api.catalog(f.q, f.page).pipe(
            catchError(() => {
              this.error.set('Chưa tải được sách. Thử tìm lại.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((r) => {
        this.catalog = r;
        this.searching.set(false);
        // Editing a staged website line: its book is the chosen one, so a restock can be offered.
        const own = this.rows && this.item ? r?.items.find((b) => b.id === this.item!.bookCopyId) : undefined;
        if (own && !this.chosen()) this.chosen.set(own);
        this.pickEntered();
      });
  }
  /** staged: the rows of a completed-order correction; the form then returns the line instead of saving it. */
  open(order: OrderDetail, item: OrderItem | null = null, staged: CorrectionRow[] | null = null) {
    this.order = order;
    this.item = item;
    this.rows = staged;
    this.error.set('');
    this.conflict.set(false);
    this.refreshing.set(false);
    this.chosen.set(null);
    this.restock.set(null);
    this.lastPrice.set(null);
    this.drafts = {};
    this.fieldErrors.set({});
    this.added.set('');
    this.addNext = false;
    this.enteredCode = null;
    this.comboOpened.set(false);
    this.today = shopDay();
    const category = item ?? lastManual(order);
    this.model = {
      sourceType: item?.sourceType ?? lastSource(order, staged),
      bookCopyId: item?.bookCopyId ?? null,
      title: item?.titleSnapshot ?? '',
      unitPriceVnd: item?.unitPriceVnd ?? null,
      quantity: item?.quantity ?? 1,
      unitWeightGrams: item?.unitWeightGrams ?? null,
      reason: '',
      confirmed: false,
      soldOn: item?.soldOn ?? this.today,
      lotLabel: item ? (item.lotLabel ?? '') : lastLot(order, staged),
      // The name comes with the code, so what will be saved is on screen even without the list.
      categoryCode: category?.categoryCode ?? null,
      categoryText: category?.categoryName ?? '',
      saveToCatalogue: false,
    };
    this.markCarried();
    this.categoryOpen.set(false);
    this.categoryTouched.set(false);
    this.categories.set([]);
    this.from = this.model.sourceType;
    this.initial = JSON.stringify(this.model);
    this.reloadCategories();
    this.reloadLots();
    this.visible.set(true);
    this.opener = document.activeElement as HTMLElement;
    this.dialog()?.nativeElement.showModal?.();
    this.check('');
    this.q = (staged && item?.sourceType === 'CATALOG' && item.bookCodeSnapshot) || '';
    if (this.model.sourceType !== 'MANUAL') this.search();
    this.wantFocus.set(!item);
  }
  private markCarried() {
    this.untouched.set(this.item ? [] : ['lotLabel', 'categoryText', 'soldOn']);
  }
  touched(field: CarriedField) {
    this.untouched.update((all) => all.filter((f) => f !== field));
  }
  prefilled(field: CarriedField) {
    return this.untouched().includes(field) && !!this.model[field];
  }
  lotChanged(name: string) {
    this.model.lotLabel = name;
    this.touched('lotLabel');
  }
  soldOnChanged(day: string) {
    this.model.soldOn = day;
    this.touched('soldOn');
  }
  reloadCategories() {
    this.categoriesFailed.set(false);
    this.books
      .taxonomy()
      .pipe(catchError(() => of(null)))
      .subscribe((t) => {
        this.categories.set(t?.orderCategories ?? t?.categories ?? []);
        this.categoriesFailed.set(!t);
      });
  }
  reloadLots() {
    this.api
      .lots(true)
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((lots) => this.lots.set(lots));
  }
  lotCreated(name: string) {
    this.lots.update((lots) => (!lots || listedLot(lots, name) ? lots : [name, ...lots]));
  }
  /** A typed lot that is not on the list: it has to be created first, so a typing slip never becomes a lot. */
  lotUnknown() {
    const lots = this.lots();
    const name = this.model.lotLabel.trim();
    return !!lots && !!name && !listedLot(lots, name);
  }
  /** The other source was just picked: puts this side away and brings back what was typed on that one. */
  sourceChanged() {
    const to = this.model.sourceType;
    if (this.from !== 'COMBO') this.drafts[this.from] = this.draft();
    this.from = to;
    this.restock.set(null);
    this.model.saveToCatalogue = false;
    this.enteredCode = null;
    this.fieldErrors.set({});
    if (to === 'COMBO') {
      this.comboOpened.set(true);
      this.wantFocus.set(true);
      return;
    }
    const kept = this.drafts[to];
    const { chosen = null, lastPrice = null, ...fields } = kept ?? {
      title: '',
      bookCopyId: null,
      unitPriceVnd: null,
      unitWeightGrams: null,
    };
    Object.assign(this.model, fields);
    this.chosen.set(chosen);
    if (to === 'MANUAL') {
      this.categoryTouched.set(false);
      this.titleChanged(this.model.title);
    } else {
      this.check('');
      this.search();
    }
    this.lastPrice.set(lastPrice);
    this.wantFocus.set(true);
  }
  private draft(): SourceDraft {
    const { title, bookCopyId, unitPriceVnd, unitWeightGrams, categoryCode, categoryText } = this.model;
    return {
      title, bookCopyId, unitPriceVnd, unitWeightGrams, categoryCode, categoryText,
      chosen: this.chosen(),
      lastPrice: this.lastPrice(),
    };
  }
  searchTyped() {
    this.enteredCode = null;
    this.search();
  }
  /** Enter takes a book only by its full MM code; a title can fit several books. */
  enterCode(event: Event) {
    event.preventDefault();
    this.enteredCode = bookNumber(this.q);
    this.pickEntered();
  }
  private pickEntered() {
    if (!this.enteredCode || this.chosen() || this.model.sourceType !== 'CATALOG') return;
    const book = this.catalog?.items.find((b) => bookNumber(b.bookCode) === this.enteredCode);
    if (book) this.choose(book);
  }
  search(page = 0) {
    this.page = page;
    this.searching.set(true);
    this.queries.next({ q: this.q, page });
  }
  choose(book: CatalogCandidate) {
    this.model.bookCopyId = book.id;
    this.model.title = book.title;
    this.model.unitWeightGrams = book.weightG;
    this.model.unitPriceVnd = book.salePriceVnd;
    this.showChosen(book);
  }
  /** Moves a manual line to the suggested book, keeping what was agreed with the customer. */
  pickSuggestion(book: CatalogCandidate) {
    this.drafts.MANUAL = this.draft();
    this.model.categoryCode = null;
    this.model.categoryText = '';
    this.model.saveToCatalogue = false;
    this.categoryOpen.set(false);
    this.lastPrice.set(null);
    this.model.sourceType = 'CATALOG';
    this.from = 'CATALOG';
    this.model.bookCopyId = book.id;
    this.model.title = book.title;
    this.model.unitWeightGrams = book.weightG ?? this.model.unitWeightGrams;
    this.check('');
    this.showChosen(book);
  }
  changeBook() {
    this.restock.set(null);
    this.model.bookCopyId = null;
    this.chosen.set(null);
    this.focusAfterRender('input[name=q]');
  }
  private showChosen(book: CatalogCandidate) {
    this.restock.set(null);
    this.enteredCode = null;
    this.chosen.set(book);
    this.focusAfterRender('input[name=price]');
  }
  /** Copies missing to add this line; the order already took its other lines out of the stock, except the short ones. */
  shortage(): number {
    const book = this.chosen();
    const quantity = this.model.quantity;
    if (this.model.sourceType !== 'CATALOG' || !book || !integer(quantity, 1, 999999)) return 0;
    if (this.rows) return Math.max(0, stockNeed(this.rows, book.id, this.item?.id ?? null, quantity) - book.stock);
    if (this.item) return 0;
    const waiting = (this.order?.items ?? []).reduce((n, i) => (i.stockShort && i.bookCopyId === book.id ? n + i.quantity : n), 0);
    return Math.max(0, quantity + waiting - book.stock);
  }
  restocking(): boolean {
    const r = this.restock();
    const book = this.chosen();
    return !!r && !!book && r.bookId === book.id && r.stock === book.stock && r.reserved === book.reservedQuantity && r.add === this.shortage();
  }
  toggleRestock() {
    const book = this.chosen();
    const add = this.shortage();
    this.restock.set(
      this.restocking() || !book || !add
        ? null
        : { bookId: book.id, add, stock: book.stock, reserved: book.reservedQuantity },
    );
  }
  quantityChanged() {
    this.restock.set(null);
  }
  /** The stock this form shows may be old (refused save, reloaded order): read it again and let the owner confirm the new number. */
  stockChanged() {
    const book = this.chosen();
    if (!book) return;
    this.restock.set(null);
    this.api
      .catalog(book.bookCode)
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((page) => {
        const fresh = page?.items.find((b) => b.id === book.id);
        if (fresh && this.chosen()?.id === book.id) this.chosen.set(fresh);
      });
  }
  private focusAfterRender(selector: string) {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
  categoryOptions() {
    // A picked category keeps its full label in the box, so show everything until the text changes.
    return this.model.categoryCode ? this.categories() : matchCategories(this.categories(), this.model.categoryText);
  }
  categoryTyped(text: string) {
    this.touched('categoryText');
    this.model.categoryText = text;
    this.model.categoryCode = null;
    this.categoryActive.set(0);
    this.categoryOpen.set(true);
  }
  categoryPicked(o: TaxonomyOption) {
    this.touched('categoryText');
    this.model.categoryCode = o.code;
    this.model.categoryText = o.label;
    this.categoryOpen.set(false);
  }
  /** Opens the list with the highlight on the selected category, so Enter never swaps it by accident. */
  openCategories() {
    const i = this.categoryOptions().findIndex((o) => o.code === this.model.categoryCode);
    this.categoryActive.set(Math.max(0, i));
    this.categoryOpen.set(true);
  }
  categoryKey(event: KeyboardEvent) {
    const list = this.categoryOptions();
    const last = list.length - 1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.categoryOpen()) this.openCategories();
      else {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.categoryActive.update((i) => Math.min(last, Math.max(0, i + step)));
        reveal(this.host.nativeElement, 'item-category-' + this.categoryActive());
      }
    } else if (event.key === 'Enter' && this.categoryOpen()) {
      event.preventDefault();
      const o = list[this.categoryActive()];
      if (o) this.categoryPicked(o);
    } else if (event.key === 'Escape' && this.categoryOpen()) {
      event.preventDefault();
      event.stopPropagation();
      this.categoryOpen.set(false);
    }
  }
  /** Leaving the box without picking: a single exact label is taken, anything else is an error. */
  categoryBlurred() {
    const m = this.model;
    this.categoryOpen.set(false);
    this.categoryTouched.set(true);
    const text = m.categoryText.trim();
    if (!text) {
      m.categoryText = '';
      m.categoryCode = null;
    } else if (!m.categoryCode) {
      const exact = this.categories().filter((o) => fold(o.label) === fold(text));
      if (exact.length === 1) this.categoryPicked(exact[0]);
    }
  }
  categoryInvalid() {
    return this.model.sourceType === 'MANUAL' && !this.model.categoryCode;
  }
  /** An outside book entered before: the book itself is filled in, what was agreed this time (price, lot) is not. */
  titlePicked(t: ManualTitle) {
    this.titleChanged(t.title);
    this.touched('categoryText');
    this.model.unitWeightGrams = t.unitWeightGrams;
    this.model.categoryCode = t.categoryCode;
    this.model.categoryText = t.categoryCode
      ? (this.categories().find((o) => o.code === t.categoryCode)?.label ?? t.categoryName ?? '')
      : '';
    if (!t.categoryCode) this.categoryTouched.set(true);
    this.categoryOpen.set(false);
    this.lastPrice.set(t.unitPriceVnd);
    this.focusAfterRender('input[name=price]');
  }
  useLastPrice() {
    this.model.unitPriceVnd = this.lastPrice();
    this.focusAfterRender('input[name=price]');
  }
  titleChanged(title: string) {
    this.lastPrice.set(null);
    this.model.title = title;
    this.model.confirmed = false;
    this.check(this.sameTitle() ? '' : title.trim());
  }
  /** Only a new or renamed outside book can duplicate a website book. */
  private sameTitle() {
    return this.item?.sourceType === 'MANUAL' && this.model.title.trim() === this.item.titleSnapshot;
  }
  showMatches() {
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.host.nativeElement.querySelector('.matches')?.scrollIntoView?.({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }
  retryMatch() {
    this.check(this.model.title.trim());
    this.focusAfterRender('input[name=title]');
  }
  /** One line for a screen reader; the list itself has pictures and buttons, too long to read out on every change. */
  matchStatus(): string {
    if (this.matchState() === 'checking') return 'Đang kiểm tra sách tương tự…';
    if (this.matchState() === 'failed') return 'Chưa kiểm tra được sách tương tự.';
    const same = this.exactMatches().length && `${this.exactMatches().length} sách trùng tên`;
    const near = this.nearMatches().length && `${this.nearMatches().length} sách tên gần giống`;
    return same || near ? `Có ${[same, near].filter(Boolean).join(' và ')} trên website.` : '';
  }
  private check(title: string) {
    this.match.set(null);
    this.matchState.set(title ? 'checking' : 'idle');
    this.titles.next(title);
  }
  exactMatches() {
    return this.match()?.items.filter((b) => b.exact) ?? [];
  }
  /** Only a new outside line can also become a book; a line may be a whole box, so the owner picks each time. */
  canSaveBook() {
    return !this.item && !this.staged() && this.model.sourceType === 'MANUAL';
  }
  private dropSaveIfListed() {
    if (this.exactMatches().length) this.model.saveToCatalogue = false;
  }
  nearMatches() {
    return this.match()?.items.filter((b) => !b.exact) ?? [];
  }
  rebase(order: OrderDetail) {
    this.order = order;
    // The reload button goes away with the conflict.
    if (this.conflict()) this.focusAfterRender('.form-footer .primary');
    this.conflict.set(false);
    this.error.set('');
    this.stockChanged();
    if (this.item && !this.rows) {
      const current = order.items.find((i) => i.id === this.item!.id);
      if (current) this.item = current;
      else
        this.error.set(
          'Dòng sách đã bị xóa. Nội dung nhập được giữ để bạn kiểm tra trước khi đóng.',
        );
    }
    if (!this.writable())
      this.error.set('Đơn đã khóa sửa sách. Nội dung nhập vẫn được giữ để kiểm tra.');
  }
  totalPrice() {
    return product(this.model.unitPriceVnd, this.model.quantity);
  }
  totalWeight() {
    return product(this.model.unitWeightGrams, this.model.quantity);
  }
  /** Part of a completed-order correction: nothing is saved until the owner confirms the whole correction. */
  staged() {
    return !!this.rows;
  }
  /** Combos are sold into a draft or keeping order as a new line, never in a line edit or a completed-order correction. */
  comboAllowed() {
    return !this.item && !this.staged() && ['DRAFT', 'KEEPING'].includes(this.order?.status ?? '');
  }
  keepingOrder() {
    return this.order?.status === 'KEEPING';
  }
  /** The combo was edited or retired meanwhile: it is picked again, the lot and the date stay. */
  comboRefused() {
    this.comboForm()?.reselect();
  }
  /** Stock moved before the combo was added: its books show the stock as it is now, so the same refusal is not sent again. */
  comboStockChanged() {
    this.comboForm()?.refreshStock();
  }
  /** A combo picked by hand: the refusal of the one before is gone. */
  comboChosen() {
    this.error.set('');
    this.fieldErrors.set({});
  }
  /** The refusal spoke of books that are no longer on screen: say what to do now instead. */
  comboGone() {
    this.error.set('Combo vừa chọn không còn bán được. Chọn combo khác.');
    this.fieldErrors.set({});
  }
  private writable() {
    return ['DRAFT', 'KEEPING'].includes(this.order?.status ?? '') || this.staged();
  }
  private changed() {
    const m = this.model;
    const i = this.item!;
    return (
      m.title.trim() !== i.titleSnapshot ||
      m.unitPriceVnd !== i.unitPriceVnd ||
      m.quantity !== i.quantity ||
      m.unitWeightGrams !== i.unitWeightGrams ||
      m.soldOn !== i.soldOn ||
      m.lotLabel.trim() !== (i.lotLabel ?? '') ||
      m.categoryCode !== (i.categoryCode ?? null)
    );
  }
  requiresReason() {
    return (
      !this.staged() &&
      this.order?.status === 'KEEPING' &&
      !!this.item &&
      Number(this.model.quantity) < this.item.quantity
    );
  }
  /** What the order table shows for the line just typed. */
  preview(): Pick<OrderItem, 'titleSnapshot' | 'bookCodeSnapshot' | 'coverUrl' | 'categoryName' | 'listingId'> {
    const m = this.model;
    if (m.sourceType === 'MANUAL')
      return {
        titleSnapshot: m.title.trim(),
        bookCodeSnapshot: null,
        coverUrl: null,
        categoryName: this.categories().find((o) => o.code === m.categoryCode)?.label ?? null,
        listingId: null,
      };
    const book = this.chosen();
    return {
      titleSnapshot: book?.title ?? this.item?.titleSnapshot ?? m.title,
      bookCodeSnapshot: book?.bookCode ?? this.item?.bookCodeSnapshot ?? null,
      coverUrl: book?.coverUrl ?? this.item?.coverUrl ?? null,
      categoryName: null,
      listingId: book?.listingId ?? this.item?.listingId ?? null,
    };
  }
  valid() {
    if (
      !this.order ||
      !this.writable() ||
      (!this.staged() && this.item && !this.order.items.some((i) => i.id === this.item!.id))
    )
      return false;
    const m = this.model;
    return (
      integer(m.unitPriceVnd, 0, 999999999999) &&
      integer(m.quantity, 1, 999999) &&
      this.totalPrice() !== null &&
      (m.unitWeightGrams === null
        ? m.sourceType === 'CATALOG' && this.order?.status === 'DRAFT'
        : integer(m.unitWeightGrams, 1)) &&
      (!this.requiresReason() || !!m.reason.trim()) &&
      (!this.staged() || !this.item || this.changed() || this.restocking()) &&
      !!m.soldOn && m.soldOn <= shopDay() &&
      !!m.lotLabel.trim() && m.lotLabel.trim().length <= 60 && !this.lotUnknown() &&
      !this.categoryInvalid() &&
      (m.sourceType === 'CATALOG'
        ? !!m.bookCopyId
        : !!m.title.trim() &&
          this.matchState() !== 'checking' &&
          (!this.exactMatches().length || m.confirmed))
    );
  }
  /** next: keep the form open for another book once this one is saved. */
  submit(next = false) {
    if (!this.valid() || this.locked() || this.refreshing()) return;
    this.addNext = next && !this.item;
    const m = this.model;
    if (m.sourceType === 'COMBO') return;
    const restock = this.restocking() ? this.restock() : null;
    this.saved.emit({
      sourceType: m.sourceType,
      bookCopyId: m.sourceType === 'CATALOG' ? m.bookCopyId : null,
      title: m.sourceType === 'MANUAL' ? m.title.trim() : null,
      unitPriceVnd: m.unitPriceVnd!,
      quantity: m.quantity!,
      unitWeightGrams: m.unitWeightGrams,
      reason: m.reason.trim() || null,
      soldOn: m.soldOn,
      lotLabel: listedLot(this.lots() ?? [], m.lotLabel) ?? m.lotLabel.trim(),
      categoryCode: m.sourceType === 'MANUAL' ? m.categoryCode : null,
      addStock: restock?.add ?? null,
      expectedStock: restock?.stock ?? null,
      expectedReserved: restock?.reserved ?? null,
      matchConfirmation:
        m.sourceType === 'MANUAL' && this.exactMatches().length
          ? {
              normalizedTitle: this.match()!.normalizedTitle,
              fingerprint: this.match()!.fingerprint,
            }
          : null,
      ...(this.canSaveBook() && m.saveToCatalogue ? { saveToCatalogue: true } : {}),
    });
  }
  setMatches(result: MatchResult) {
    this.match.set(result);
    this.matchState.set('ready');
    this.model.confirmed = false;
    this.dropSaveIfListed();
  }
  /** The line was saved. rows: the correction including it; book: the unpublished book made from it. */
  done(rows: CorrectionRow[] | null = null, book?: { bookCode: string }) {
    if (!this.addNext) return this.close();
    this.addNext = false;
    if (rows) this.rows = rows;
    this.added.set(this.preview().titleSnapshot + (book ? ` · Đã lưu ${book.bookCode} (Chưa xuất bản)` : ''));
    this.drafts = {};
    this.chosen.set(null);
    this.restock.set(null);
    this.lastPrice.set(null);
    Object.assign(this.model, {
      bookCopyId: null,
      title: '',
      unitPriceVnd: null,
      unitWeightGrams: null,
      quantity: 1,
      confirmed: false,
      saveToCatalogue: false,
    });
    this.markCarried();
    this.ngForm()?.form.markAsUntouched();
    this.categoryTouched.set(false);
    this.check('');
    this.q = '';
    if (this.model.sourceType === 'CATALOG') this.search();
    this.initial = JSON.stringify(this.model);
    this.wantFocus.set(true);
  }
  close() {
    this.addNext = false;
    this.visible.set(false);
    this.dialog()?.nativeElement.close?.();
    this.opener?.focus();
  }
  dirty() {
    const combo = this.model.sourceType === 'COMBO' && !!this.comboForm()?.dirty();
    return this.visible() && (combo || JSON.stringify(this.model) !== this.initial);
  }
  async requestClose(): Promise<boolean> {
    if (this.locked() || this.refreshing()) return false;
    if (this.dirty() && !(await this.confirm.ask(discard('Dòng sách đang nhập chưa được lưu.')))) return false;
    if (this.locked() || this.refreshing()) return false;
    this.close();
    return true;
  }
  /** A second Escape, which Chrome does not let a page refuse, closes the dialog but not the form in it. */
  reopen() {
    const dialog = this.dialog()?.nativeElement;
    if (this.visible() && dialog && !dialog.open) dialog.showModal?.();
  }
  escape(event: Event) {
    event.preventDefault();
    this.requestClose();
  }
}
