import { shopDay } from '../../../../shared/date-presets/date-presets';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { NEVER, Observable, Subject, delay, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TYPE_WHILE_COMPOSING } from '../../../../shared/typing/typing';
import { OrderItemForm } from './order-item-form';
import { BookApi } from '../../books/book-api';
import { OrderApi } from '../order-api';
import { CatalogCandidate, MatchResult, OrderDetail, OrderItem } from '../order-models';
import { startRows } from '../order-correction';
import { Confirm } from '../../../../shared/confirm/confirm';
function setup() {
  const api = {
    catalog: vi.fn(() => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })),
    lots: vi.fn((_all?: boolean): Observable<string[]> => of(['Lô Mỹ 11', 'Lô 1', 'Lô 3', 'Lô 9', 'Lô 12', 'sunhi'])),
    manualTitles: vi.fn((_q: string): Observable<any[]> => of([])),
    matches: vi.fn(() => of({ normalizedTitle: 'outside', fingerprint: 'fp', items: [] })),
    comboPicker: vi.fn((_q: string): Observable<any[]> => of([])),
  };
  const books = {
    taxonomy: vi.fn(() =>
      of({
        categories: [
          { code: 'BOARD_BOOK', label: 'Board book', sortOrder: 1 },
          { code: 'PICTURE_BOOK', label: 'Picture book', sortOrder: 2 },
          { code: 'HISTORY', label: 'Lịch sử', sortOrder: 3 },
        ],
        orderCategories: [
          { code: 'BOARD_BOOK', label: 'Board book', sortOrder: 1 },
          { code: 'PICTURE_BOOK', label: 'Picture book', sortOrder: 2 },
          { code: 'HISTORY', label: 'Lịch sử', sortOrder: 3 },
          { code: 'OTHER', label: 'Khác', sortOrder: 9 },
        ],
      }),
    ),
  };
  TestBed.configureTestingModule({
    providers: [
      TYPE_WHILE_COMPOSING, // as the admin layout provides it
      { provide: OrderApi, useValue: api },
      { provide: BookApi, useValue: books },
    ],
  });
  const f = TestBed.createComponent(OrderItemForm);
  f.detectChanges();
  return { f, c: f.componentInstance, api, books };
}
const order = { status: 'KEEPING', version: 2, items: [{ id: '3', lotLabel: 'Lô 1' }] } as OrderDetail;
const item = {
  id: '3',
  sourceType: 'MANUAL',
  titleSnapshot: 'Outside',
  quantity: 3,
  unitPriceVnd: 75000,
  unitWeightGrams: 250,
  lotLabel: 'Lô 1',
  categoryCode: 'PICTURE_BOOK',
  categoryName: 'Picture book',
} as OrderItem;
const book = {
  id: '6',
  bookCode: 'MM-000006',
  title: 'sách cuối',
  weightG: 215,
  priceMinVnd: 70000,
  priceMaxVnd: 80000,
  salePriceVnd: null,
  flashSaleCampaignId: null,
  stock: 3,
  publication: 'PUBLISHED',
  coverUrl: '/cover',
  exact: false,
} as CatalogCandidate;
const result = (...items: CatalogCandidate[]): MatchResult => ({ normalizedTitle: 'sach cuoi', fingerprint: 'fp', items });
describe('OrderItemForm', () => {
  it('comes back when the browser force-closes it on a second Escape, but not after a real close', () => {
    const { c, f } = setup();
    c.open(order, item);
    f.detectChanges();
    const dialog = f.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal = vi.fn();
    c.locked.set(true);
    dialog.dispatchEvent(new Event('close'));
    expect(dialog.showModal).toHaveBeenCalledOnce();
    c.locked.set(false);
    c.close();
    dialog.dispatchEvent(new Event('close'));
    expect(dialog.showModal).toHaveBeenCalledOnce();
  });
  it('keeps counting typed text as unsaved when the categories arrive late', () => {
    const { c, books } = setup();
    const late = new Subject<any>();
    books.taxonomy.mockReturnValue(late);
    const old = { ...item, categoryCode: 'HISTORY', categoryName: 'Lịch sử' } as OrderItem;
    c.open(order, old);
    c.model.title = 'Outside, second edition';
    expect(c.dirty()).toBe(true);
    late.next({ categories: [{ code: 'HISTORY', label: 'Lịch sử', sortOrder: 3 }] });
    expect(c.model.categoryText).toBe('Lịch sử');
    expect(c.dirty()).toBe(true);
    c.model.title = 'Outside';
    expect(c.dirty()).toBe(false);
  });
  it('shows every field title in bold', () => {
    const { c, f } = setup();
    document.body.appendChild(f.nativeElement);
    c.open(order);
    c.model.sourceType = 'MANUAL';
    f.changeDetectorRef.markForCheck();
    f.detectChanges();
    const titles = [...f.nativeElement.querySelectorAll('.field-label')] as HTMLElement[];
    expect(titles.map((t) => t.textContent)).toEqual([
      'Tên sách *', 'Đơn giá chốt (đ) *', 'Số lượng *', 'Trọng lượng (g) *', 'Lô hàng *', 'Thể loại *', 'Ngày bán *',
    ]);
    for (const title of titles) expect(getComputedStyle(title).fontWeight, title.textContent!).toBe('700');
  });
  describe('staged for a completed-order correction', () => {
    const line = { ...item, soldOn: '2026-12-01' } as OrderItem;
    const done = {
      status: 'COMPLETED', shippingProvider: 'JNT', version: 5,
      items: [line],
      totals: { orderTotal: 225000, goodsTotal: 225000, paidAmount: 225000, balance: 0 },
    } as OrderDetail;
    const opened = async (edit: OrderItem | null, rows = startRows(done)) => {
      const t = setup();
      t.c.open(done, edit, rows);
      const render = async () => {
        t.f.changeDetectorRef.markForCheck();
        t.f.detectChanges();
        await t.f.whenStable();
        t.f.detectChanges();
      };
      await render();
      const saved = vi.fn();
      t.c.saved.subscribe(saved);
      return { ...t, render, saved };
    };
    it('edits an old line without a reason and lets the quantity change', async () => {
      const { c, f, render, saved } = await opened(line);
      expect(c.staged()).toBe(true);
      expect(f.nativeElement.querySelector('textarea[name=reason]')).toBeNull();
      expect((f.nativeElement.querySelector('input[name=quantity]') as HTMLInputElement).disabled).toBe(false);
      expect(c.valid()).toBe(false);
      c.model.quantity = 2;
      await render();
      expect(c.valid()).toBe(true);
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ quantity: 2, unitPriceVnd: 75000 }));
      expect(f.nativeElement.textContent).not.toContain('Tổng đơn');
    });
    it('offers a restock when an old website line needs more copies than are left', async () => {
      const web = { ...line, id: '8', sourceType: 'CATALOG', bookCopyId: '6', bookCodeSnapshot: 'MM-000006', titleSnapshot: 'sách cuối', quantity: 1 } as OrderItem;
      const order = { ...done, items: [web] } as OrderDetail;
      const t = setup();
      t.api.catalog.mockReturnValue(of({ items: [{ ...book, stock: 0, reservedQuantity: 0 }], page: 0, size: 20, totalElements: 1, totalPages: 1 }) as any);
      t.c.open(order, web, startRows(order));
      await new Promise((r) => setTimeout(r, 350));
      t.f.detectChanges();
      expect(t.c.chosen()?.id).toBe('6');
      expect(t.c.shortage()).toBe(0);
      t.c.model.quantity = 3;
      expect(t.c.shortage()).toBe(2);
      t.c.toggleRestock();
      const saved = vi.fn();
      t.c.saved.subscribe(saved);
      t.c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ quantity: 3, addStock: 2, expectedStock: 0, expectedReserved: 0 }));
      t.f.detectChanges();
      expect(t.f.nativeElement.textContent).not.toContain('Đổi sách');
    });
    it('previews a newly chosen website book for the table', async () => {
      const { c } = await opened(null);
      c.model.sourceType = 'CATALOG';
      c.choose({ ...book, reservedQuantity: 0 });
      expect(c.preview()).toEqual({ titleSnapshot: 'sách cuối', bookCodeSnapshot: 'MM-000006', coverUrl: '/cover', categoryName: null, listingId: book.listingId ?? null });
    });
    it('cannot write a completed order outside the staged mode', async () => {
      const t = setup();
      t.c.open(done, line);
      t.c.model.quantity = 2;
      expect(t.c.valid()).toBe(false);
    });
  });
  it('pages the catalogue without submitting the form and blocks busy lookup clicks', async () => {
    vi.useFakeTimers();
    try {
      const { c, f, api } = setup();
      const response = {items: [], page: 0, size: 20, totalElements: 200, totalPages: 10};
      api.catalog.mockReturnValue(of(response));
      c.open(order); c.q = 'cat';
      await vi.advanceTimersByTimeAsync(300); f.detectChanges();
      const saved = vi.fn(); c.saved.subscribe(saved);
      const button = f.nativeElement.querySelector('app-pagination button[aria-label="Trang 5"]') as HTMLButtonElement;
      expect(button).not.toBeNull();
      button.click(); f.detectChanges();
      expect(button.disabled).toBe(true);
      await vi.advanceTimersByTimeAsync(300);
      expect(api.catalog).toHaveBeenLastCalledWith('cat', 4);
      expect(saved).not.toHaveBeenCalled();
      c.locked.set(true); f.detectChanges();
      expect(f.nativeElement.querySelector('app-pagination button[aria-label="Trang 5"]').disabled).toBe(true);
    } finally { vi.useRealTimers(); }
  });
  it('computes exact manual totals and requires a reason for keep reduction', () => {
    const { c } = setup();
    c.open(order, item);
    c.matchState.set('ready');
    c.model.quantity = 2;
    expect(c.totalPrice()).toBe(150000);
    expect(c.totalWeight()).toBe(500);
    expect(c.valid()).toBe(false);
    c.model.reason = 'Khách bỏ bớt';
    expect(c.valid()).toBe(true);
  });
  it('prefillsSalePriceForBookOnSale', () => {
    const { c } = setup();
    c.open(order);
    c.choose({ ...book, salePriceVnd: 6000 });
    expect(c.model.unitPriceVnd).toBe(6000);
    c.choose({ ...book, salePriceVnd: null });
    expect(c.model.unitPriceVnd).toBeNull();
  });
  it('catalog selection copies grams but never reference price', () => {
    const { c } = setup();
    c.open(order);
    c.choose({
      id: '4',
      title: 'Book',
      bookCode: 'MM4',
      weightG: 215,
      priceMinVnd: 70000,
      salePriceVnd: 60000,
    } as any);
    expect(c.model.unitWeightGrams).toBe(215);
    expect(c.model.unitPriceVnd).toBe(60000);
  });
  it('title change clears old manual confirmation before a new match result', () => {
    const { c } = setup();
    c.open(order, item);
    c.match.set({ normalizedTitle: 'old', fingerprint: 'old', items: [] });
    c.matchState.set('ready');
    c.model.confirmed = true;
    c.titleChanged('Changed');
    expect(c.match()).toBeNull();
    expect(c.model.confirmed).toBe(false);
  });
  it('debounces title matching for 350ms and cancels old title', async () => {
    vi.useFakeTimers();
    try {
      const { c, api } = setup();
      c.open(order);
      c.model.sourceType = 'MANUAL';
      c.titleChanged('First');
      await vi.advanceTimersByTimeAsync(200);
      expect(api.matches).not.toHaveBeenCalled();
      c.titleChanged('Second');
      await vi.advanceTimersByTimeAsync(349);
      expect(api.matches).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(api.matches).toHaveBeenCalledExactlyOnceWith('Second');
    } finally {
      vi.useRealTimers();
    }
  });
  it('editing asks for the tick only after the title changes', async () => {
    vi.useFakeTimers();
    try {
      const { c, api } = setup();
      api.matches.mockImplementation((() => of(result({ ...book, exact: true }))) as any);
      c.open(order, { ...item, soldOn: '2026-11-03' } as OrderItem);
      await vi.advanceTimersByTimeAsync(400);
      expect(api.matches).not.toHaveBeenCalled();
      expect(c.exactMatches()).toEqual([]);
      expect(c.valid()).toBe(true);
      c.titleChanged('Sách cuối');
      await vi.advanceTimersByTimeAsync(400);
      expect(api.matches).toHaveBeenCalledExactlyOnceWith('Sách cuối');
      expect(c.valid()).toBe(false);
      c.model.confirmed = true;
      expect(c.valid()).toBe(true);
      c.titleChanged('Outside');
      await vi.advanceTimersByTimeAsync(400);
      expect(api.matches).toHaveBeenCalledOnce();
      expect(c.valid()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it('clearing title cancels pending match', async () => {
    vi.useFakeTimers();
    try {
      const { c, api } = setup();
      c.open(order);
      c.model.sourceType = 'MANUAL';
      c.titleChanged('First');
      await vi.advanceTimersByTimeAsync(100);
      c.titleChanged('');
      await vi.advanceTimersByTimeAsync(400);
      expect(api.matches).not.toHaveBeenCalled();
      expect(c.match()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('cannot close dirty form while save outcome is pending', async () => {
    const { c } = setup();
    c.open(order, item);
    c.locked.set(true);
    expect(await c.requestClose()).toBe(false);
    expect(c.visible()).toBe(true);
  });
  it('after another device changed the order: focus goes to the reload button, then to the save button', async () => {
    const { f, c } = setup();
    document.body.appendChild(f.nativeElement);
    f.autoDetectChanges();
    const draft = { status: 'DRAFT', version: 1, items: [item] } as unknown as OrderDetail;
    c.open(draft, item);
    await f.whenStable();
    c.conflict.set(true);
    await f.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Tải lại dữ liệu đơn');
    c.refreshing.set(true);
    await f.whenStable();
    c.rebase({ ...draft, version: 2 });
    c.refreshing.set(false);
    await f.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Lưu dòng sách');
    f.nativeElement.remove();
  });
  describe('manual title suggestions', () => {
    const draft = { status: 'DRAFT', version: 1, items: [] } as unknown as OrderDetail;
    afterEach(() => vi.useRealTimers());
    async function manual(matches: () => Observable<MatchResult>) {
      vi.useFakeTimers();
      const { f, c, api } = setup();
      api.matches.mockImplementation(matches as any);
      f.autoDetectChanges();
      c.open(draft);
      await vi.advanceTimersByTimeAsync(400);
      (f.nativeElement.querySelector('input[name=source][value=MANUAL]') as HTMLInputElement).click();
      await vi.advanceTimersByTimeAsync(0);
      Object.assign(c.model, { unitPriceVnd: 90000, quantity: 2, unitWeightGrams: 300, lotLabel: 'Lô 1', categoryCode: 'PICTURE_BOOK', categoryText: 'Picture book' });
      const type = async (title: string, wait = 400) => {
        const input = f.nativeElement.querySelector('input[name=title]') as HTMLInputElement;
        input.value = title;
        input.dispatchEvent(new Event('input'));
        await vi.advanceTimersByTimeAsync(wait);
      };
      const text = () => f.nativeElement.textContent as string;
      const button = (label: string) =>
        [...f.nativeElement.querySelectorAll('button')].find((b: HTMLButtonElement) =>
          b.textContent!.includes(label),
        ) as HTMLButtonElement | undefined;
      return { f, c, api, type, text, button };
    }
    it('renders matches without any further event', async () => {
      const { type, text } = await manual(() => of(result(book)).pipe(delay(50)));
      await type('sách cuối', 600);
      expect(text()).toContain('MM-000006');
      expect(text()).not.toContain('Đang kiểm tra sách tương tự');
    });
    it('shows the check inside the title box and its result below the fields', async () => {
      const reply = new Subject<MatchResult>();
      const { f, type } = await manual(() => reply);
      const el = f.nativeElement as HTMLElement;
      const spinner = el.querySelector('app-title-suggest .field-spinner')!;
      expect(spinner.classList.contains('on')).toBe(false);
      await type('sách cuối');
      expect(spinner.classList.contains('on')).toBe(true);
      expect([...el.querySelectorAll('.matches p')].every((p) => p.classList.contains('sr-only'))).toBe(true);
      reply.next(result({ ...book, exact: true }));
      await vi.advanceTimersByTimeAsync(0);
      expect(spinner.classList.contains('on')).toBe(false);
      const after = (a: string, b: string) =>
        el.querySelector(a)!.compareDocumentPosition(el.querySelector(b)!) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(after('.fields', '.matches .suggestion')).toBeTruthy();
      expect(after('.matches .suggestion', '.form-footer')).toBeTruthy();
      expect(el.querySelector('.form-footer .see-matches')!.textContent).toContain('Trùng tên sách website');
    });
    it('near suggestions do not require a tick', async () => {
      const { c, f, type, text } = await manual(() => of(result(book)));
      await type('sách cuố');
      expect(text()).toContain('Có sách tên gần giống');
      expect(f.nativeElement.querySelector('input[name=confirmed]')).toBeNull();
      expect(c.valid()).toBe(true);
      const saved = vi.fn();
      c.saved.subscribe(saved);
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ title: 'sách cuố', matchConfirmation: null }));
    });
    it('an exact title needs only the tick', async () => {
      const { f, c, type, text } = await manual(() => of(result({ ...book, exact: true })));
      await type('sách cuối');
      expect(text()).toContain('Tên trùng với sách trên website');
      expect(c.valid()).toBe(false);
      expect(f.nativeElement.querySelector('textarea')).toBeNull();
      c.model.confirmed = true;
      expect(c.valid()).toBe(true);
      const saved = vi.fn();
      c.saved.subscribe(saved);
      c.submit();
      expect(saved).toHaveBeenCalledWith(
        expect.objectContaining({ matchConfirmation: { normalizedTitle: 'sach cuoi', fingerprint: 'fp' } }),
      );
    });
    it('locks while checking, then allows saving and retrying after a failure', async () => {
      const reply = new Subject<MatchResult>();
      const { c, api, type, text, button } = await manual(() => reply);
      await type('sách cuối');
      expect(text()).toContain('Đang kiểm tra sách tương tự');
      expect(c.valid()).toBe(false);
      reply.error(new Error('offline'));
      await vi.advanceTimersByTimeAsync(0);
      expect(c.matchState()).toBe('failed');
      expect(c.valid()).toBe(true);
      api.matches.mockImplementation((() => of(result(book))) as any);
      button('Thử lại')!.click();
      await vi.advanceTimersByTimeAsync(400);
      expect(text()).toContain('MM-000006');
    });
    it('puts the cursor back in the title when "Thử lại" goes away', async () => {
      const { f, type, button } = await manual(() => throwError(() => new Error('offline')));
      document.body.appendChild(f.nativeElement);
      await type('sách cuối');
      button('Thử lại')!.focus();
      button('Thử lại')!.click();
      await vi.advanceTimersByTimeAsync(0);
      expect(document.activeElement?.getAttribute('name')).toBe('title');
      f.nativeElement.remove();
    });
    it('announces the result in one line instead of reading every suggestion', async () => {
      const { f, type } = await manual(() => of(result({ ...book, exact: true }, { ...book, id: '8', title: 'Sách cuối tuần' })));
      const status = () => f.nativeElement.querySelector('.match-status')!;
      expect(status().getAttribute('role')).toBe('status');
      expect(status().textContent).toBe('');
      await type('sách cuối');
      expect(status().textContent).toBe('Có 1 sách trùng tên và 1 sách tên gần giống trên website.');
      expect(f.nativeElement.querySelector('.matches').closest('[aria-live]')).toBeNull();
    });
    it('names the book in every "Chọn sách này"', async () => {
      const { type, button } = await manual(() => of(result(book)));
      await type('sách cuối');
      expect(button('Chọn sách này')!.getAttribute('aria-label')).toBe(`Chọn sách này: ${book.title}, ${book.bookCode}`);
    });
    it('still checks a new title after a failure', async () => {
      const { c, api, type } = await manual(() => throwError(() => new Error('offline')));
      await type('sách');
      expect(c.matchState()).toBe('failed');
      api.matches.mockImplementation((() => of(result(book))) as any);
      await type('sách cuối');
      expect(c.matchState()).toBe('ready');
    });
    it('treats a check that never answers as failed after 8 seconds', async () => {
      const { c, type } = await manual(() => NEVER);
      await type('sách cuối', 8300);
      expect(c.matchState()).toBe('checking');
      await vi.advanceTimersByTimeAsync(100);
      expect(c.matchState()).toBe('failed');
    });
    it('ignores a late match after picking a suggestion', async () => {
      const late = new Subject<MatchResult>();
      const { c, api, type, text } = await manual(() => of(result(book)));
      await type('sách cuối');
      api.matches.mockImplementation((() => late) as any);
      await type('sách cuối 2');
      c.pickSuggestion(book);
      late.next(result({ ...book, bookCode: 'MM-000099', exact: true }));
      await vi.advanceTimersByTimeAsync(0);
      expect(c.match()).toBeNull();
      expect(text()).not.toContain('MM-000099');
    });
    it('keeps price, quantity and a missing weight when picking a suggestion', async () => {
      const { c, type, button } = await manual(() => of(result({ ...book, weightG: null })));
      await type('sách cuối');
      button('Chọn sách này')!.click();
      expect(c.model).toMatchObject({
        sourceType: 'CATALOG',
        bookCopyId: '6',
        unitPriceVnd: 90000,
        quantity: 2,
        unitWeightGrams: 300,
      });
      expect(c.valid()).toBe(true);
    });
    it('uses the weight of the picked book and restores the manual line when switching back', async () => {
      const { c, type, button } = await manual(() => of(result(book)));
      await type('sách cuố');
      button('Chọn sách này')!.click();
      expect(c.model.unitWeightGrams).toBe(215);
      c.model.sourceType = 'MANUAL';
      c.sourceChanged();
      expect(c.model).toMatchObject({ title: 'sách cuố', unitWeightGrams: 300, unitPriceVnd: 90000, bookCopyId: null });
    });
    it('does not put the price of another book on the restored manual line', async () => {
      const { c, type, button } = await manual(() => of(result(book)));
      await type('sách cuố');
      button('Chọn sách này')!.click();
      c.changeBook();
      c.choose({ ...book, id: '9' });
      c.model.unitPriceVnd = 70000;
      c.model.sourceType = 'MANUAL';
      c.sourceChanged();
      expect(c.model).toMatchObject({ title: 'sách cuố', unitPriceVnd: 90000 });
    });
    it('labels only the search results with no copy left to sell', async () => {
      vi.useFakeTimers();
      const { c, f, api } = setup();
      const items = [{ ...book, totalStock: 1, reservedQuantity: 1, stock: 0 }, { ...book, id: '7', totalStock: 2, reservedQuantity: 1, stock: 1 }];
      api.catalog.mockReturnValue(of({ items, page: 0, size: 20, totalElements: 2, totalPages: 1 }) as any);
      c.open(order);
      c.q = 'sách';
      c.search();
      await vi.advanceTimersByTimeAsync(1000);
      f.changeDetectorRef.markForCheck();
      f.detectChanges();
      const rows = [...f.nativeElement.querySelectorAll('.catalog-result')] as HTMLElement[];
      expect(rows.map((r) => r.querySelector('.sold-out')?.textContent ?? null)).toEqual(['Hết hàng', null]);
    });
    it('labels hidden and sold-out suggestions and loads covers lazily', async () => {
      const { f, type, text } = await manual(() => of(result({ ...book, stock: 0, publication: 'ARCHIVED' })));
      await type('sách cuối');
      expect(text()).toContain('Ẩn');
      expect(text()).toContain('Hết hàng');
      expect(text()).toContain('70.000');
      expect(f.nativeElement.querySelector('.suggestion img').getAttribute('loading')).toBe('lazy');
    });
    it('keeps all inputs when a 409 brings exact matches', async () => {
      const { c, type, text } = await manual(() => throwError(() => new Error('offline')));
      await type('sách cuối');
      c.setMatches(result({ ...book, exact: true }));
      await vi.advanceTimersByTimeAsync(0);
      expect(text()).toContain('Tên trùng với sách trên website');
      expect(c.model).toMatchObject({ title: 'sách cuối', unitPriceVnd: 90000, quantity: 2, unitWeightGrams: 300 });
      expect(c.valid()).toBe(false);
    });
    it('never offers to change the source of a saved manual line', async () => {
      const { c, f, type, text, button } = await manual(() => of(result(book)));
      c.open(order, item);
      await vi.advanceTimersByTimeAsync(400);
      await type('sách cuố');
      expect(text()).toContain('MM-000006');
      expect(button('Chọn sách này')).toBeUndefined();
      const sources = [...f.nativeElement.querySelectorAll('input[name=source]')] as HTMLInputElement[];
      expect(sources.map((s) => s.disabled)).toEqual([true, true]);
    });
  });
  it('collapses the catalogue after choosing and reopens it with the same search', async () => {
    vi.useFakeTimers();
    try {
      const { c, f, api } = setup();
      api.catalog.mockReturnValue(of({ items: [book], page: 1, size: 20, totalElements: 21, totalPages: 2 }) as any);
      f.autoDetectChanges();
      c.open(order);
      c.q = 'sách';
      c.search(1);
      await vi.advanceTimersByTimeAsync(350);
      (f.nativeElement.querySelector('.catalog-result') as HTMLButtonElement).click();
      await vi.advanceTimersByTimeAsync(50);
      expect(f.nativeElement.querySelector('input[name=q]')).toBeNull();
      expect(f.nativeElement.querySelector('.catalog-results')).toBeNull();
      expect(f.nativeElement.querySelector('app-pagination')).toBeNull();
      expect(f.nativeElement.querySelector('.picked').textContent).toContain('MM-000006');
      expect((document.activeElement as HTMLInputElement).name).toBe('price');
      (f.nativeElement.querySelector('.picked button') as HTMLButtonElement).click();
      await vi.advanceTimersByTimeAsync(50);
      expect(c.model.bookCopyId).toBeNull();
      expect(c.valid()).toBe(false);
      expect([c.q, c.page]).toEqual(['sách', 1]);
      expect(document.activeElement?.getAttribute('name')).toBe('q');
      expect(f.nativeElement.querySelectorAll('.catalog-result').length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
  describe('entering books quickly', () => {
    const last = (over: Partial<OrderItem>) => ({ status: 'DRAFT', version: 1, items: [{ ...item, addedAt: '2026-12-01T00:00:00Z', ...over }] }) as OrderDetail;
    const found = (...items: CatalogCandidate[]) => of({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 }) as any;
    const start = async (o: OrderDetail = last({}), edit: OrderItem | null = null) => {
      const t = setup();
      document.body.appendChild(t.f.nativeElement);
      t.f.autoDetectChanges();
      const settle = async (ms = 0) => {
        await new Promise((r) => setTimeout(r, ms));
        t.f.changeDetectorRef.markForCheck();
        await t.f.whenStable();
      };
      t.c.open(o, edit);
      await settle();
      const saved = vi.fn();
      t.c.saved.subscribe(saved);
      const el = t.f.nativeElement as HTMLElement;
      const focused = () => (document.activeElement as HTMLInputElement).name;
      const named = (label: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === label);
      const source = (value: string) => (el.querySelector(`input[name=source][value=${value}]`) as HTMLInputElement).click();
      return { ...t, settle, saved, el, focused, named, source };
    };
    it('opens on the source of the line added last, website books for an empty order', async () => {
      const { c } = await start();
      expect(c.model.sourceType).toBe('MANUAL');
      c.open(last({ sourceType: 'CATALOG' }));
      expect(c.model.sourceType).toBe('CATALOG');
      c.open({ ...last({}), items: [] });
      expect(c.model.sourceType).toBe('CATALOG');
      c.open(last({}), null, [{ key: 'n1', original: null, line: { sourceType: 'CATALOG', lotLabel: 'Lô' }, view: {} }] as any);
      expect(c.model.sourceType).toBe('CATALOG');
    });
    it('puts the cursor in the title or search box on opening and on changing the source', async () => {
      const { focused, source, settle, api } = await start();
      expect(focused()).toBe('title');
      // The list of earlier titles would cover the form; it waits for a click, typing or an arrow key.
      expect(api.manualTitles).not.toHaveBeenCalled();
      source('CATALOG');
      await settle();
      expect(focused()).toBe('q');
      source('MANUAL');
      await settle();
      expect(focused()).toBe('title');
    });
    it('keeps what was typed on each side when the source is changed and changed back', async () => {
      const { c, source, settle } = await start();
      c.titleChanged('Sách ngoài');
      Object.assign(c.model, { unitPriceVnd: 90000, unitWeightGrams: 300 });
      source('CATALOG');
      await settle();
      expect(c.model).toMatchObject({ bookCopyId: null, title: '', unitPriceVnd: null, unitWeightGrams: null });
      c.choose(book);
      c.model.unitPriceVnd = 70000;
      source('MANUAL');
      await settle();
      expect(c.model).toMatchObject({ bookCopyId: null, title: 'Sách ngoài', unitPriceVnd: 90000, unitWeightGrams: 300 });
      expect(c.chosen()).toBeNull();
      source('CATALOG');
      await settle();
      expect(c.model).toMatchObject({ bookCopyId: '6', unitPriceVnd: 70000, unitWeightGrams: 215 });
      expect(c.chosen()?.id).toBe('6');
    });
    describe('the Combo source', () => {
      const sources = (el: HTMLElement) => [...el.querySelectorAll('input[name=source]')].map((s) => (s as HTMLInputElement).value);
      const rendered = async (t: Awaited<ReturnType<typeof start>>) => {
        t.f.changeDetectorRef.markForCheck();
        await t.settle();
      };
      it('is offered only when adding a new line to a draft or keeping order', async () => {
        const t = await start();
        expect(sources(t.el)).toEqual(['CATALOG', 'COMBO', 'MANUAL']);
        t.c.open({ ...last({}), status: 'KEEPING' } as OrderDetail);
        await rendered(t);
        expect(sources(t.el)).toEqual(['CATALOG', 'COMBO', 'MANUAL']);
        t.c.open(last({}), item);
        await rendered(t);
        expect(sources(t.el)).toEqual(['CATALOG', 'MANUAL']);
        t.c.open({ ...last({}), status: 'COMPLETED' } as OrderDetail);
        await rendered(t);
        expect(sources(t.el)).toEqual(['CATALOG', 'MANUAL']);
        t.c.open(last({}), null, startRows({ ...last({}), status: 'COMPLETED' } as OrderDetail));
        await rendered(t);
        expect(sources(t.el)).toEqual(['CATALOG', 'MANUAL']);
      });
      it('keeps the website and outside books being typed while Combo is shown', async () => {
        const { c, source, settle, el } = await start();
        c.titleChanged('Sách ngoài');
        Object.assign(c.model, { unitPriceVnd: 90000, unitWeightGrams: 300 });
        source('CATALOG');
        await settle();
        c.choose(book);
        c.model.unitPriceVnd = 70000;
        source('COMBO');
        await settle();
        expect(el.querySelector('app-order-combo-form')).not.toBeNull();
        expect(el.querySelector('input[name=price]')).toBeNull();
        source('MANUAL');
        await settle();
        expect(c.model).toMatchObject({ title: 'Sách ngoài', unitPriceVnd: 90000, unitWeightGrams: 300 });
        source('CATALOG');
        await settle();
        expect(c.model).toMatchObject({ bookCopyId: '6', unitPriceVnd: 70000 });
        expect(c.chosen()?.id).toBe('6');
      });
      it('hands the whole combo to the page and closes only after the page says it was saved', async () => {
        const t = await start();
        const pick = {
          id: '3', code: 'CB-000003', name: 'Combo', priceVnd: 100000, status: 'PUBLISHED',
          books: [1, 2].map((n) => ({ book: { bookCopyId: String(n), bookCode: 'MM-00000' + n, title: 'S' + n, coverUrl: null, referenceVnd: 60000, weightG: 100 * n, stock: 1 }, unitPriceVnd: 50000 })),
        };
        t.api.comboPicker.mockReturnValue(of([pick]));
        t.c.open(last({}));
        t.source('COMBO');
        await t.settle();
        const comboSaved = vi.fn();
        t.c.comboSaved.subscribe(comboSaved);
        (t.el.querySelector('.combo-result') as HTMLButtonElement).click();
        await t.settle();
        t.named('Thêm vào đơn')!.click();
        expect(comboSaved).toHaveBeenCalledExactlyOnceWith({
          comboId: '3',
          items: [
            { bookCopyId: '1', unitPriceVnd: 50000, unitWeightGrams: 100 },
            { bookCopyId: '2', unitPriceVnd: 50000, unitWeightGrams: 200 },
          ],
          soldOn: t.c.today,
          lotLabel: 'Lô 1',
        });
        expect(t.saved).not.toHaveBeenCalled();
        expect(t.c.visible()).toBe(true);
      });
      const comboPick = (stock = 1) => ({
        id: '3', code: 'CB-000003', name: 'Combo', priceVnd: 100000, status: 'PUBLISHED',
        books: [1, 2].map((n) => ({ book: { bookCopyId: String(n), bookCode: 'MM-00000' + n, title: 'S' + n, coverUrl: null, referenceVnd: 60000, weightG: 100 * n, stock }, unitPriceVnd: 50000 })),
      });
      const pickCombo = async (t: Awaited<ReturnType<typeof start>>) => {
        t.api.comboPicker.mockReturnValue(of([comboPick()]));
        t.c.open(last({}));
        t.source('COMBO');
        await t.settle();
        (t.el.querySelector('.combo-result') as HTMLButtonElement).click();
        await t.settle();
      };
      it('keeps the picked combo while the dialog is open and the source is changed and back', async () => {
        const t = await start();
        await pickCombo(t);
        const price = t.el.querySelector('input[name=price0]') as HTMLInputElement;
        price.value = '45000';
        price.dispatchEvent(new Event('input'));
        await t.settle();
        t.source('MANUAL');
        await t.settle();
        expect(t.el.querySelector('input[name=title]')).not.toBeNull();
        t.source('COMBO');
        await t.settle();
        expect(t.el.querySelectorAll('.combo-line').length).toBe(2);
        expect((t.el.querySelector('input[name=price0]') as HTMLInputElement).value).toBe('45.000');
        expect(t.api.comboPicker).toHaveBeenCalledTimes(1);
        // A new opening starts the combo side afresh.
        t.c.close();
        await t.settle();
        t.c.open(last({}));
        await t.settle();
        t.source('COMBO');
        await t.settle();
        expect(t.el.querySelector('.combo-line')).toBeNull();
      });
      it('writes the lot and date typed on the combo side back to the form', async () => {
        const t = await start();
        await pickCombo(t);
        const date = t.el.querySelector('input[name=comboSoldOn]') as HTMLInputElement;
        date.value = '2026-12-02';
        date.dispatchEvent(new Event('input'));
        await t.settle();
        expect(t.c.model.soldOn).toBe('2026-12-02');
        t.c.comboForm()!.setLot('Lô 9');
        expect(t.c.model.lotLabel).toBe('Lô 9');
        t.source('MANUAL');
        await t.settle();
        expect(t.c.model).toMatchObject({ lotLabel: 'Lô 9', soldOn: '2026-12-02' });
      });
      it('asks before closing once a combo is picked', async () => {
        const t = await start();
        t.c.open(last({ sourceType: 'CATALOG' }));
        await t.settle();
        t.api.comboPicker.mockReturnValue(of([comboPick()]));
        t.source('COMBO');
        await t.settle();
        expect(t.c.comboForm()!.dirty()).toBe(false);
        (t.el.querySelector('.combo-result') as HTMLButtonElement).click();
        await t.settle();
        expect(t.c.comboForm()!.dirty()).toBe(true);
        expect(t.c.dirty()).toBe(true);
        const confirm = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
        expect(await t.c.requestClose()).toBe(false);
        expect(confirm).toHaveBeenCalledOnce();
        expect(t.c.visible()).toBe(true);
        confirm.mockRestore();
      });
      it('reads the combo stock again after a stock refusal so the same request is not sent again', async () => {
        const t = await start();
        await pickCombo(t);
        t.api.comboPicker.mockReturnValue(of([comboPick(0)]));
        t.c.comboStockChanged();
        await t.settle();
        expect(t.el.textContent).toContain('Hết hàng: MM-000001, MM-000002');
        expect(t.named('Thêm vào đơn')!.disabled).toBe(true);
        // The combo is gone from the picker once it cannot be sold: it is picked again.
        t.api.comboPicker.mockReturnValue(of([]));
        t.c.comboStockChanged();
        await t.settle();
        expect(t.el.querySelector('.combo-line')).toBeNull();
      });
      it('says the picked combo cannot be sold any more instead of keeping the old refusal', async () => {
        const t = await start();
        await pickCombo(t);
        t.api.comboPicker.mockReturnValue(of([]).pipe(delay(0)));
        t.c.fieldErrors.set({ 'items[0].bookCopyId': ['MM-000001 đã hết.'] });
        t.c.comboStockChanged();
        t.c.error.set('Sách không còn đủ số lượng. Kiểm tra tồn trước khi thử lại.');
        await new Promise((done) => setTimeout(done));
        await t.settle();
        expect(t.c.error()).toBe('Combo vừa chọn không còn bán được. Chọn combo khác.');
        expect(t.c.fieldErrors()).toEqual({});
        expect(t.el.textContent).not.toContain('Sách không còn đủ số lượng');
      });
      it('clears the refusal once another combo is picked', async () => {
        const t = await start();
        await pickCombo(t);
        t.c.fieldErrors.set({ 'items[0].bookCopyId': ['Combo đã đổi'] });
        t.c.comboRefused();
        t.c.error.set('Combo vừa được sửa. Chọn lại combo.');
        await t.settle();
        expect(t.el.textContent).toContain('Combo vừa được sửa');
        (t.el.querySelector('.combo-result') as HTMLButtonElement).click();
        await t.settle();
        expect(t.c.error()).toBe('');
        expect(t.c.fieldErrors()).toEqual({});
        expect(t.el.textContent).not.toContain('Combo vừa được sửa');
      });
    });
    it('moves to the price after a website book or an earlier outside title is picked', async () => {
      const { c, focused, source, settle } = await start();
      c.titlePicked({ title: 'Cũ', unitPriceVnd: 45000, unitWeightGrams: 250, categoryCode: null, categoryName: null, lotLabel: null } as any);
      await settle();
      expect(focused()).toBe('price');
      source('CATALOG');
      await settle();
      c.choose(book);
      await settle();
      expect(focused()).toBe('price');
    });
    it('fills the last price only when it is clicked', async () => {
      const { c, el, settle, focused } = await start();
      c.titlePicked({ title: 'Cũ', unitPriceVnd: 45000, unitWeightGrams: 250, categoryCode: null, categoryName: null, lotLabel: null } as any);
      await settle();
      expect(c.model.unitPriceVnd).toBeNull();
      (el.querySelector('.last-price') as HTMLButtonElement).click();
      await settle();
      expect(c.model.unitPriceVnd).toBe(45000);
      expect(focused()).toBe('price');
      expect(el.querySelector('.last-price')).toBeNull();
    });
    it('picks the book of a full MM code on Enter, also before the results arrive, and never by title', async () => {
      const { c, el, api, settle } = await start(last({ sourceType: 'CATALOG' }));
      api.catalog.mockReturnValue(found(book));
      const enter = async (text: string) => {
        const box = el.querySelector('input[name=q]') as HTMLInputElement;
        box.value = text;
        box.dispatchEvent(new Event('input'));
        box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        await settle(350);
      };
      await enter('sách cuối');
      expect(c.chosen()).toBeNull();
      await enter('MM-00000');
      expect(c.chosen()).toBeNull();
      await enter(' mm-000006 ');
      expect(c.chosen()?.id).toBe('6');
    });
    it('saves and starts the next book with the same source, lot, date and category', async () => {
      const { c, el, named, saved, settle, focused } = await start();
      c.titleChanged('Sách một');
      Object.assign(c.model, { unitPriceVnd: 90000, quantity: 2, unitWeightGrams: 300, lotLabel: 'Lô 9', soldOn: '2026-12-01', categoryCode: 'HISTORY', categoryText: 'Lịch sử' });
      await settle(400);
      named('Thêm và nhập tiếp')!.click();
      expect(saved).toHaveBeenCalledOnce();
      // The page locks the form, then reloads the order before the next book can be typed.
      c.refreshing.set(true);
      c.done();
      await settle();
      expect(c.visible()).toBe(true);
      expect(el.textContent).toContain('Đã thêm: Sách một');
      expect(c.model).toMatchObject({
        sourceType: 'MANUAL', title: '', unitPriceVnd: null, unitWeightGrams: null, quantity: 1,
        lotLabel: 'Lô 9', soldOn: '2026-12-01', categoryCode: 'HISTORY', categoryText: 'Lịch sử',
      });
      expect(c.dirty()).toBe(false);
      c.refreshing.set(false);
      await settle();
      expect(focused()).toBe('title');
      expect((el.querySelector('input[name=title]') as HTMLInputElement).value).toBe('');
    });
    it('closes after a plain save and has no such button when editing', async () => {
      const { c, named, settle } = await start();
      c.titleChanged('Sách một');
      Object.assign(c.model, { unitPriceVnd: 90000, unitWeightGrams: 300 });
      await settle(400);
      c.submit(true);
      c.submit();
      c.done();
      expect(c.visible()).toBe(false);
      c.open(order, item);
      await settle();
      expect(named('Thêm và nhập tiếp')).toBeUndefined();
    });
  });
  describe('saving an outside book to the book list', () => {
    const exact = { ...book, exact: true };
    const kept = { ...order, items: [{ id: '3', sourceType: 'MANUAL', lotLabel: 'Lô 1', categoryCode: 'PICTURE_BOOK', categoryName: 'Picture book', addedAt: '2026-12-01T00:00:00Z' }] } as OrderDetail;
    const start = async (edit: OrderItem | null = null, staged = false) => {
      const t = setup();
      const el = t.f.nativeElement as HTMLElement;
      const saved = vi.fn();
      t.c.saved.subscribe(saved);
      const settle = async (ms = 0) => {
        if (ms) await new Promise((r) => setTimeout(r, ms));
        t.f.changeDetectorRef.markForCheck();
        t.f.detectChanges();
        await t.f.whenStable();
        t.f.detectChanges();
      };
      t.c.open(staged ? ({ ...kept, status: 'COMPLETED' } as OrderDetail) : kept, edit, staged ? [] : null);
      await settle();
      const box = () => el.querySelector<HTMLInputElement>('input[name=saveToCatalogue]');
      const type = async (title = 'Totoro') => {
        t.c.titleChanged(title);
        Object.assign(t.c.model, { unitPriceVnd: 90000, unitWeightGrams: 300 });
        await settle(400);
      };
      return { ...t, el, saved, settle, box, type };
    };
    it('offers the box only for a new outside book', async () => {
      const t = await start();
      expect(t.box()!.checked).toBe(false);
      expect(t.box()!.closest('label')!.textContent).toContain('Lưu vào danh sách sách');
      expect(t.box()!.closest('label')!.textContent).toContain('Chưa xuất bản, tồn 0');
      t.c.model.sourceType = 'CATALOG';
      t.c.sourceChanged();
      await t.settle();
      expect(t.box()).toBeNull();
    });
    it.each([['an edited line', item, false], ['a completed-order correction', null, true]])('has no box for %s', async (_n, edit, staged) => {
      const t = await start(edit as OrderItem | null, staged as boolean);
      t.c.model.sourceType = 'MANUAL';
      await t.settle();
      expect(t.box()).toBeNull();
    });
    it('sends saveToCatalogue only when ticked', async () => {
      const t = await start();
      await t.type();
      t.c.submit();
      expect(t.saved.mock.calls[0][0]).not.toHaveProperty('saveToCatalogue');
      t.box()!.click();
      await t.settle();
      t.c.submit();
      expect(t.saved.mock.calls[1][0].saveToCatalogue).toBe(true);
    });
    it('clears and locks the box when the title is already on the website', async () => {
      const t = await start();
      t.box()!.click();
      t.api.matches.mockReturnValue(of<any>(result(exact)));
      await t.type();
      expect(t.box()!.checked).toBe(false);
      expect(t.box()!.disabled).toBe(true);
      expect(t.box()!.closest('label')!.textContent).toContain('Đã có sách trùng tên trên website');
      t.c.model.confirmed = true;
      t.c.submit();
      expect(t.saved).toHaveBeenCalledOnce();
      expect(t.saved.mock.calls[0][0]).not.toHaveProperty('saveToCatalogue');
      t.api.matches.mockReturnValue(of<any>(result()));
      await t.type('Tên khác');
      expect(t.box()!.disabled).toBe(false);
      expect(t.box()!.checked).toBe(false);
    });
    it('keeps the box usable when the title check failed', async () => {
      const t = await start();
      t.api.matches.mockReturnValue(throwError(() => new Error('offline')));
      await t.type();
      expect(t.c.matchState()).toBe('failed');
      t.box()!.click();
      t.c.submit();
      expect(t.saved.mock.calls[0][0].saveToCatalogue).toBe(true);
    });
    it('does not send it after switching to a website book', async () => {
      const t = await start();
      await t.type();
      t.box()!.click();
      await t.settle();
      t.c.pickSuggestion(book);
      t.c.model.unitPriceVnd = 1000;
      t.c.submit();
      expect(t.saved.mock.calls[0][0]).not.toHaveProperty('saveToCatalogue');
      t.c.model.sourceType = 'MANUAL';
      t.c.sourceChanged();
      await t.settle(400);
      expect(t.box()!.checked).toBe(false);
    });
    it('unticks for the next book and names the saved one', async () => {
      const t = await start();
      await t.type();
      t.c.model.lotLabel = 'Lô 9';
      t.box()!.click();
      await t.settle();
      t.c.submit(true);
      t.c.done(null, { bookCode: 'MM-000123' });
      await t.settle();
      expect(t.el.querySelector('.added')!.textContent).toBe('✓ Đã thêm: Totoro · Đã lưu MM-000123 (Chưa xuất bản)');
      expect(t.box()!.checked).toBe(false);
      expect(t.c.model.lotLabel).toBe('Lô 9');
      await t.type('Ponyo');
      t.c.submit(true);
      t.c.done();
      await t.settle();
      expect(t.el.querySelector('.added')!.textContent).toBe('✓ Đã thêm: Ponyo');
    });
  });
  describe('outside titles entered before', () => {
    const before = { title: 'Bé Học Chữ', unitPriceVnd: 45000, unitWeightGrams: 250, categoryCode: 'HISTORY', categoryName: 'Lịch sử', lotLabel: 'Lô A' };
    const manual = async () => {
      const t = setup();
      t.api.manualTitles.mockReturnValue(of([before]));
      const render = async () => {
        t.f.changeDetectorRef.markForCheck();
        t.f.detectChanges();
        await t.f.whenStable();
        t.f.detectChanges();
      };
      t.c.open(order);
      t.c.model.sourceType = 'MANUAL';
      t.c.sourceChanged();
      Object.assign(t.c.model, { unitPriceVnd: 50000, unitWeightGrams: 100, lotLabel: 'Lô 9', categoryCode: 'BOARD_BOOK', categoryText: 'Board book' });
      await render();
      const hint = () => (t.f.nativeElement.querySelector('.last-price')?.textContent ?? null) as string | null;
      const box = () => t.f.nativeElement.querySelector('input[name=title]') as HTMLInputElement;
      return { ...t, render, hint, box };
    };
    it('fills title, weight and category but not price or lot', async () => {
      const { c, f, api, box, render, hint } = await manual();
      box().dispatchEvent(new Event('click'));
      await render();
      (f.nativeElement.querySelector('#item-title-list [role=option]') as HTMLElement).click();
      await render();
      expect(c.model).toMatchObject({
        title: 'Bé Học Chữ', unitWeightGrams: 250, categoryCode: 'HISTORY', categoryText: 'Lịch sử', unitPriceVnd: 50000, lotLabel: 'Lô 9',
      });
      expect(box().value).toBe('Bé Học Chữ');
      expect(hint()).toBe('Dùng giá lần trước: 45.000đ');
      await new Promise((r) => setTimeout(r, 400));
      expect(api.matches).toHaveBeenLastCalledWith('Bé Học Chữ');
      c.titlePicked({ ...before, categoryCode: null, categoryName: null });
      expect(c.model).toMatchObject({ categoryCode: null, categoryText: '' });
      // The box went empty by itself, so the form says at once what is missing.
      await render();
      expect(f.nativeElement.textContent).toContain('Chọn thể loại cho sách ngoài');
    });
    it('drops the last price once the title is edited, the source changes or the form reopens', async () => {
      const { c, render, hint } = await manual();
      c.titlePicked(before);
      await render();
      expect(hint()).not.toBeNull();
      c.titleChanged('Bé Học');
      await render();
      expect(hint()).toBeNull();
      c.titlePicked(before);
      c.model.sourceType = 'CATALOG';
      c.sourceChanged();
      expect(c.lastPrice()).toBeNull();
      c.titlePicked(before);
      c.pickSuggestion(book);
      expect(c.lastPrice()).toBeNull();
      c.titlePicked(before);
      c.open(order);
      expect(c.lastPrice()).toBeNull();
    });
    it('does not suggest while editing a line', async () => {
      const { c, api, box, render } = await manual();
      api.manualTitles.mockClear();
      c.open(order, item);
      await render();
      box().dispatchEvent(new Event('click'));
      await render();
      expect(api.manualTitles).not.toHaveBeenCalled();
      expect(box().value).toBe('Outside');
    });
  });
  describe('restocking a sold-out website book', () => {
    const opened = async (over: Partial<CatalogCandidate> = {}, to: Partial<OrderDetail> = {}) => {
      const t = setup();
      const render = async () => {
        t.f.changeDetectorRef.markForCheck();
        t.f.detectChanges();
        await t.f.whenStable();
        t.f.detectChanges();
      };
      t.c.open({ ...order, ...to } as OrderDetail);
      t.c.choose({ ...book, stock: 0, reservedQuantity: 0, ...over });
      t.c.model.unitPriceVnd = 70000;
      await render();
      const saved = vi.fn();
      t.c.saved.subscribe(saved);
      return {
        ...t,
        render,
        saved,
        button: () => t.f.nativeElement.querySelector('.restock button') as HTMLButtonElement | null,
        text: () => ((t.f.nativeElement.querySelector('.restock')?.textContent ?? '') as string).replace(/\s+/g, ' ').trim(),
        quantity: async (n: number) => {
          const box = t.f.nativeElement.querySelector('input[name=quantity]') as HTMLInputElement;
          box.value = String(n);
          box.dispatchEvent(new Event('input'));
          await render();
        },
      };
    };
    it('offers exactly the missing copies', async () => {
      expect((await opened()).text()).toBe('Có thêm 1 cuốn, tăng tồn 0 → 1');
      TestBed.resetTestingModule();
      const two = await opened({ stock: 1 });
      expect(two.button()).toBeNull();
      await two.quantity(3);
      expect(two.text()).toBe('Có thêm 2 cuốn, tăng tồn 1 → 3');
    });
    it('counts only the lines of the same book the order could not take yet', async () => {
      const items = (stockShort: boolean) => [{ id: '3', bookCopyId: '6', quantity: 1, stockShort }, { id: '4', bookCopyId: '7', quantity: 5, stockShort: true }] as OrderItem[];
      expect((await opened({ stock: 1 }, { status: 'DRAFT', items: items(true) })).c.shortage()).toBe(1);
      TestBed.resetTestingModule();
      expect((await opened({ stock: 1 }, { status: 'DRAFT', items: items(false) })).c.shortage()).toBe(0);
    });
    it('sends the restock only after it was confirmed', async () => {
      const { c, render, button, text, saved } = await opened();
      c.submit();
      expect(saved).toHaveBeenLastCalledWith(expect.objectContaining({ addStock: null, expectedStock: null, expectedReserved: null }));
      expect(button()!.getAttribute('aria-pressed')).toBe('false');
      button()!.click();
      await render();
      expect(button()!.getAttribute('aria-pressed')).toBe('true');
      expect(text()).toBe('Sẽ tăng tồn 0 → 1 khi thêm vào đơn · Bỏ');
      c.submit();
      expect(saved).toHaveBeenLastCalledWith(expect.objectContaining({ addStock: 1, expectedStock: 0, expectedReserved: 0 }));
      button()!.click();
      await render();
      c.submit();
      expect(saved).toHaveBeenLastCalledWith(expect.objectContaining({ addStock: null, expectedStock: null, expectedReserved: null }));
    });
    it('forgets the confirmation when the quantity or the book changes', async () => {
      const { c, quantity } = await opened();
      c.toggleRestock();
      await quantity(2);
      await quantity(1);
      expect(c.restocking()).toBe(false);
      c.toggleRestock();
      c.changeBook();
      c.choose({ ...book, stock: 0 });
      expect(c.restocking()).toBe(false);
    });
    it('warns about copies kept for orders', async () => {
      expect((await opened({ reservedQuantity: 1 })).text()).toContain(
        'Đang giữ 1 cuốn cho đơn khác hoặc đơn này. Chỉ tăng khi có thêm cuốn ngoài số này.',
      );
      TestBed.resetTestingModule();
      expect((await opened()).text()).not.toContain('Đang giữ');
    });
    it('has no restock for outside books or when editing a line', async () => {
      const { c, render, button } = await opened();
      c.model.sourceType = 'MANUAL';
      c.sourceChanged();
      await render();
      expect(button()).toBeNull();
      c.open(order, { ...item, sourceType: 'CATALOG', bookCopyId: '6', soldOn: '2026-11-20' } as OrderItem);
      c.model.quantity = 99;
      await render();
      expect(button()).toBeNull();
      expect(c.shortage()).toBe(0);
    });
    it('reads the new stock after a refusal and keeps the typing', async () => {
      const { c, api, render } = await opened();
      Object.assign(c.model, { lotLabel: 'Lô 9', quantity: 2 });
      c.toggleRestock();
      api.catalog.mockReturnValue(of({ items: [{ ...book, id: '60', stock: 9 }, { ...book, stock: 1, reservedQuantity: 0 }], page: 0, size: 20, totalElements: 2, totalPages: 1 }) as any);
      c.stockChanged();
      await render();
      expect(api.catalog).toHaveBeenLastCalledWith('MM-000006');
      expect(c.chosen()!.stock).toBe(1);
      expect(c.restocking()).toBe(false);
      expect(c.shortage()).toBe(1);
      expect(c.model).toMatchObject({ bookCopyId: '6', unitPriceVnd: 70000, quantity: 2, lotLabel: 'Lô 9' });
    });
    it('asks again after the order was reloaded, with the copies now held', async () => {
      const { c, api, render, text } = await opened();
      c.toggleRestock();
      api.catalog.mockReturnValue(of({ items: [{ ...book, stock: 0, reservedQuantity: 1 }], page: 0, size: 20, totalElements: 1, totalPages: 1 }) as any);
      c.rebase({ ...order, version: 3 } as OrderDetail);
      await render();
      expect(c.restocking()).toBe(false);
      expect(text()).toContain('Đang giữ 1 cuốn cho đơn khác hoặc đơn này');
      expect(c.model).toMatchObject({ bookCopyId: '6', unitPriceVnd: 70000 });
    });
    it('ignores a late stock answer for a book no longer chosen', async () => {
      const { c, api } = await opened();
      const late = new Subject<any>();
      api.catalog.mockReturnValue(late as any);
      c.stockChanged();
      c.changeBook();
      late.next({ items: [{ ...book, stock: 1 }] });
      expect(c.chosen()).toBeNull();
    });
  });
  describe('lot and sale date', () => {
    const withLots = {
      status: 'DRAFT',
      version: 1,
      items: [
        { id: '1', sourceType: 'MANUAL', lotLabel: 'Lô cũ', addedAt: '2026-11-20T03:00:00Z' },
        { id: '2', sourceType: 'CATALOG', lotLabel: null, addedAt: '2026-11-28T03:00:00Z' },
        { id: '3', sourceType: 'MANUAL', lotLabel: 'Lô Mỹ 11', categoryCode: 'PICTURE_BOOK', categoryName: 'Picture book', addedAt: '2026-11-27T03:00:00Z' },
      ],
    } as OrderDetail;
    it('starts a new outside book with the lot of the last one, reads every lot and sends it trimmed', () => {
      const { c, f, api } = setup();
      c.open(withLots);
      c.model.sourceType = 'MANUAL';
      c.sourceChanged();
      f.detectChanges();
      expect(api.lots).toHaveBeenCalledExactlyOnceWith(true);
      expect(c.model.lotLabel).toBe('Lô Mỹ 11');
      Object.assign(c.model, { title: 'Outside', unitPriceVnd: 1000, quantity: 1, unitWeightGrams: 100, lotLabel: '  Lô 12 ' });
      const saved = vi.fn();
      c.saved.subscribe(saved);
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ lotLabel: 'Lô 12', soldOn: c.today }));
    });
    it('starts a website book with the lot of the line added last that has one, whatever its source', () => {
      const { c } = setup();
      c.open({
        ...withLots,
        items: [...withLots.items, { id: '4', sourceType: 'CATALOG', lotLabel: 'Lô web', addedAt: '2026-11-27T09:00:00Z' }],
      } as OrderDetail);
      expect(c.model.lotLabel).toBe('Lô web');
    });
    it('leaves the box empty for the first line of an order', () => {
      const { c } = setup();
      c.open({ ...withLots, items: [] } as OrderDetail);
      expect(c.model.lotLabel).toBe('');
    });
    it('uses the lot of the line just added to a completed-order correction', () => {
      const { c } = setup();
      const added = { key: 'n1', original: null, line: { lotLabel: 'Lô sửa' }, view: {} };
      c.open({ ...withLots, status: 'COMPLETED' } as OrderDetail, null, [added] as any);
      expect(c.model.lotLabel).toBe('Lô sửa');
    });
    it.each(['CATALOG', 'MANUAL'] as const)('cannot save a %s line without a lot', async (source) => {
      const { c, f } = setup();
      c.open(withLots, { ...item, sourceType: source, bookCopyId: source === 'CATALOG' ? '6' : null, soldOn: '2026-11-20', lotLabel: null } as OrderItem);
      c.model.unitPriceVnd = 80000;
      f.detectChanges();
      await f.whenStable();
      const box = f.nativeElement.querySelector('input[name="lot"]') as HTMLInputElement;
      expect([box.required, box.value]).toEqual([true, '']);
      const saved = vi.fn();
      c.saved.subscribe(saved);
      for (const blank of ['', '   ']) {
        c.model.lotLabel = blank;
        c.submit();
      }
      expect(saved).not.toHaveBeenCalled();
      c.model.lotLabel = 'Lô 1';
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ lotLabel: 'Lô 1' }));
    });
    it('sends the lot still being composed by a Vietnamese keyboard when Enter saves the line', async () => {
      const { c, f } = setup();
      c.open(withLots);
      c.choose(book);
      c.model.unitPriceVnd = 1000;
      f.changeDetectorRef.markForCheck();
      f.detectChanges();
      await f.whenStable();
      const saved = vi.fn();
      c.saved.subscribe(saved);
      const box = f.nativeElement.querySelector('input[name="lot"]') as HTMLInputElement;
      box.value = '';
      box.dispatchEvent(new Event('input'));
      box.dispatchEvent(new Event('compositionstart'));
      box.value = 'sunhi';
      box.dispatchEvent(new Event('input'));
      f.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ lotLabel: 'sunhi' }));
    });
    const typed = (lot: string, lots?: Observable<string[]>) => {
      const t = setup();
      if (lots) t.api.lots.mockReturnValue(lots);
      t.c.open(withLots);
      t.c.choose(book);
      Object.assign(t.c.model, { unitPriceVnd: 1000, lotLabel: lot });
      const saved = vi.fn();
      t.c.saved.subscribe(saved);
      return { ...t, saved };
    };
    it('cannot save a lot that is not on the list', () => {
      const { c, saved } = typed('Lô lạ');
      c.submit();
      expect(c.lotUnknown()).toBe(true);
      expect(saved).not.toHaveBeenCalled();
    });
    it('can save once the new lot was created', () => {
      const { c, saved } = typed('Lô lạ');
      c.lotCreated('Lô lạ');
      c.submit();
      expect(c.lots()?.[0]).toBe('Lô lạ');
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ lotLabel: 'Lô lạ' }));
    });
    it('sends the listed spelling of the lot', () => {
      const { c, saved } = typed(' LÔ  mỹ 11 ');
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ lotLabel: 'Lô Mỹ 11' }));
    });
    it('leaves the check to the server when the list did not load', () => {
      const { c, saved } = typed('Lô cũ', throwError(() => new Error('offline')));
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ lotLabel: 'Lô cũ' }));
    });
    it('keeps the lot when the source changes', () => {
      const { c } = setup();
      c.open(withLots);
      c.model.lotLabel = 'Lô 9';
      for (const source of ['MANUAL', 'CATALOG'] as const) {
        c.model.sourceType = source;
        c.sourceChanged();
        expect(c.model.lotLabel).toBe('Lô 9');
      }
    });
    it('keeps the typed lot when an outside book turns into a suggested website book', () => {
      const { c } = setup();
      c.open(withLots);
      c.model.sourceType = 'MANUAL';
      c.sourceChanged();
      c.model.lotLabel = 'Lô 9';
      c.pickSuggestion(book);
      expect(c.model.lotLabel).toBe('Lô 9');
    });
    it('keeps the lot of a saved website line when another field changes', () => {
      const { c } = setup();
      c.open(withLots, { ...item, sourceType: 'CATALOG', bookCopyId: '6', soldOn: '2026-11-20', lotLabel: 'Lô 3' } as OrderItem);
      c.model.unitPriceVnd = 80000;
      const saved = vi.fn();
      c.saved.subscribe(saved);
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ unitPriceVnd: 80000, lotLabel: 'Lô 3' }));
    });
    it('shows the sale date when adding a book, filled with today and editable to an earlier day', () => {
      const { c, f } = setup();
      c.open(withLots);
      f.detectChanges();
      const box = f.nativeElement.querySelector('input[name="soldOn"]') as HTMLInputElement;
      expect(box).not.toBeNull();
      expect(box.max).toBe(c.today);
      expect(c.model.soldOn).toBe(shopDay());
      c.choose(book);
      Object.assign(c.model, { unitPriceVnd: 1000, soldOn: '2026-11-21' });
      expect(c.valid()).toBe(true);
      c.model.soldOn = '2999-01-01';
      expect(c.valid()).toBe(false);
      c.model.soldOn = '';
      expect(c.valid()).toBe(false);
      c.model.soldOn = '2026-11-21';
      const saved = vi.fn();
      c.saved.subscribe(saved);
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ sourceType: 'CATALOG', soldOn: '2026-11-21' }));
    });
    it('takes today again each time the form opens, so a page left open overnight is not stuck on yesterday', () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date('2026-12-14T16:00:00Z'));
        const { c } = setup();
        c.open(withLots);
        expect([c.today, c.model.soldOn]).toEqual(['2026-12-14', '2026-12-14']);
        vi.setSystemTime(new Date('2026-12-14T17:30:00Z'));
        c.open(withLots);
        expect([c.today, c.model.soldOn]).toEqual(['2026-12-15', '2026-12-15']);
      } finally {
        vi.useRealTimers();
      }
    });
    it('edits the sale date of a saved line but never into the future', () => {
      const { c, f } = setup();
      c.open(withLots, { ...item, sourceType: 'CATALOG', bookCopyId: '6', soldOn: '2026-11-20', lotLabel: null } as OrderItem);
      f.detectChanges();
      expect((f.nativeElement.querySelector('input[name="soldOn"]') as HTMLInputElement).max).toBe(c.today);
      c.model.soldOn = '2999-01-01';
      expect(c.valid()).toBe(false);
      c.model.soldOn = '2026-11-21';
      c.model.lotLabel = 'Lô 1';
      const saved = vi.fn();
      c.saved.subscribe(saved);
      c.submit();
      expect(saved).toHaveBeenCalledWith(expect.objectContaining({ soldOn: '2026-11-21', lotLabel: 'Lô 1' }));
    });
  });
  describe('category of an outside book', () => {
    const lines = {
      status: 'DRAFT',
      version: 1,
      items: [
        { id: '1', sourceType: 'MANUAL', categoryCode: 'HISTORY', categoryName: 'Lịch sử', addedAt: '2026-11-20T03:00:00Z' },
        { id: '2', sourceType: 'MANUAL', categoryCode: 'BOARD_BOOK', categoryName: 'Board book', lotLabel: 'Lô 1', addedAt: '2026-11-27T03:00:00Z' },
        { id: '3', sourceType: 'MANUAL', categoryCode: null, addedAt: '2026-11-10T03:00:00Z' },
      ],
    } as OrderDetail;
    const fill = (c: OrderItemForm) =>
      Object.assign(c.model, { title: 'Outside', unitPriceVnd: 1000, quantity: 1, unitWeightGrams: 100, lotLabel: 'Lô 1' });
    const box = (f: { nativeElement: HTMLElement }) => f.nativeElement.querySelector('input[name="category"]') as HTMLInputElement;
    type Fixture = { detectChanges(): void; whenStable(): Promise<unknown>; nativeElement: HTMLElement };
    const settle = async (f: Fixture) => {
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();
    };
    const type = async (f: Fixture, text: string) => {
      const el = box(f);
      el.dispatchEvent(new Event('focus'));
      el.value = text;
      el.dispatchEvent(new Event('input'));
      await settle(f);
    };
    const blur = async (f: Fixture) => {
      box(f).dispatchEvent(new Event('blur'));
      await settle(f);
    };
    const key = async (f: Fixture, k: string) => {
      box(f).dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));
      await settle(f);
    };
    const submitted = (c: OrderItemForm) => {
      const saved = vi.fn();
      c.saved.subscribe(saved);
      c.submit();
      return saved;
    };
    async function manual(order = lines, line: OrderItem | null = null) {
      const s = setup();
      s.c.open(order, line);
      s.c.model.sourceType = 'MANUAL';
      fill(s.c);
      await settle(s.f);
      return s;
    }

    it('prefills the category of the last outside book and shows its name', async () => {
      const { c, f } = await manual();
      expect(c.model.categoryCode).toBe('BOARD_BOOK');
      expect(box(f).value).toBe('Board book');
      expect(box(f).getAttribute('role')).toBe('combobox');
    });
    it('shows the full list for a prefilled box and again on click after picking', async () => {
      const { c, f } = await manual();
      expect(box(f).placeholder).toBe('Chọn thể loại');
      expect(box(f).required).toBe(true);
      box(f).dispatchEvent(new Event('focus'));
      await settle(f);
      const count = () => f.nativeElement.querySelectorAll('[role="option"]').length;
      expect(count()).toBe(4);
      await type(f, 'pic');
      expect(count()).toBe(1);
      (f.nativeElement.querySelector('[role="option"]') as HTMLElement).click();
      await settle(f);
      expect(c.categoryOpen()).toBe(false);
      box(f).click();
      await settle(f);
      expect(count()).toBe(4);
    });
    it('keeps a prefilled category on Enter and steps from it with the arrow keys', async () => {
      const history = { ...lines, items: [{ id: '1', sourceType: 'MANUAL', categoryCode: 'HISTORY', categoryName: 'Lịch sử', addedAt: '2026-11-20T03:00:00Z' }] } as OrderDetail;
      const { c, f } = await manual(history);
      box(f).dispatchEvent(new Event('focus'));
      await settle(f);
      expect(c.categoryActive()).toBe(2);
      await key(f, 'Enter');
      expect(c.model.categoryCode).toBe('HISTORY');
      expect(c.categoryOpen()).toBe(false);
      await key(f, 'ArrowUp');
      expect(c.categoryOpen()).toBe(true);
      expect(c.categoryActive()).toBe(2);
      await key(f, 'ArrowUp');
      await key(f, 'Enter');
      expect(c.model.categoryCode).toBe('PICTURE_BOOK');
    });
    it('leaves the box empty when opening an old line without a category', async () => {
      const { c, f } = await manual(lines, { ...item, id: '3', soldOn: '2026-11-20', categoryCode: null, categoryName: null } as OrderItem);
      expect(c.model.categoryCode).toBeNull();
      expect(box(f).value).toBe('');
      expect(f.nativeElement.textContent).toContain('Dòng này chưa có thể loại. Chọn thể loại để lưu.');
      expect(submitted(c)).not.toHaveBeenCalled();
    });
    it('offers the order-only category', async () => {
      const { c, f } = await manual();
      await type(f, 'khac');
      (f.nativeElement.querySelector('[role="option"]') as HTMLElement).click();
      await settle(f);
      expect(submitted(c)).toHaveBeenCalledWith(expect.objectContaining({ categoryCode: 'OTHER' }));
    });
    it('uses the book categories while the server has no list for orders', async () => {
      const { c, f, books } = setup();
      books.taxonomy.mockReturnValue(of({ categories: [{ code: 'HISTORY', label: 'Lịch sử', sortOrder: 3 }] }) as any);
      c.open(lines);
      c.model.sourceType = 'MANUAL';
      await settle(f);
      expect(c.categoryOptions().length + c.categories().length).toBeGreaterThan(0);
      expect(c.categories().map((o) => o.code)).toEqual(['HISTORY']);
    });
    it('filters while typing and sends the picked code', async () => {
      const { c, f } = await manual();
      await type(f, 'pic');
      const options = f.nativeElement.querySelectorAll('[role="listbox"] [role="option"]');
      expect(options.length).toBe(1);
      (options[0] as HTMLElement).click();
      await settle(f);
      expect(box(f).value).toBe('Picture book');
      expect(submitted(c)).toHaveBeenCalledWith(expect.objectContaining({ categoryCode: 'PICTURE_BOOK' }));
    });
    it('moves with the arrow keys, picks with Enter and closes with Escape', async () => {
      const { c, f } = await manual();
      await type(f, 'b');
      expect(box(f).getAttribute('aria-expanded')).toBe('true');
      await key(f, 'ArrowDown');
      expect(box(f).getAttribute('aria-activedescendant')).toBe('item-category-1');
      await key(f, 'Enter');
      expect(c.model.categoryCode).toBe('PICTURE_BOOK');
      await type(f, 'li');
      await key(f, 'Escape');
      expect(box(f).getAttribute('aria-expanded')).toBe('false');
    });
    it('keeps the highlighted category in view', async () => {
      const { f } = await manual();
      const seen: string[] = [];
      (HTMLElement.prototype as any).scrollIntoView = function (this: HTMLElement) {
        seen.push(this.id);
      };
      await type(f, '');
      await key(f, 'ArrowDown');
      await key(f, 'ArrowDown');
      expect(seen.at(-1)).toBe('item-category-2');
      delete (HTMLElement.prototype as any).scrollIntoView;
    });
    it('rejects unmatched text on blur and blocks saving', async () => {
      const { c, f } = await manual();
      await type(f, 'zzz');
      await blur(f);
      expect(f.nativeElement.textContent).toContain('Chọn thể loại trong danh sách');
      expect(c.valid()).toBe(false);
      expect(submitted(c)).not.toHaveBeenCalled();
    });
    it('accepts text equal to one label without picking, ignoring accents and case', async () => {
      const { c, f } = await manual();
      await type(f, 'LICH SU');
      await blur(f);
      expect(c.model.categoryCode).toBe('HISTORY');
      expect(box(f).value).toBe('Lịch sử');
    });
    it('asks for a category when the box is left empty', async () => {
      const { c, f } = await manual();
      expect(c.valid()).toBe(true);
      await type(f, '');
      await blur(f);
      expect(f.nativeElement.textContent).toContain('Chọn thể loại cho sách ngoài');
      expect(c.valid()).toBe(false);
      expect(submitted(c)).not.toHaveBeenCalled();
    });
    it('has no box for website books and sends no category', async () => {
      const { c, f } = setup();
      c.open(lines);
      c.model.sourceType = 'CATALOG';
      c.sourceChanged();
      await settle(f);
      expect(box(f)).toBeNull();
      Object.assign(c.model, { bookCopyId: '6', unitPriceVnd: 1000, unitWeightGrams: 100 });
      expect(submitted(c)).toHaveBeenCalledWith(expect.objectContaining({ categoryCode: null }));
    });
    it('drops the category when a suggestion replaces the line and restores it on return', async () => {
      const { c, f } = await manual();
      await type(f, 'pic');
      (f.nativeElement.querySelector('[role="option"]') as HTMLElement).click();
      await settle(f);
      c.pickSuggestion(book);
      expect(c.model).toMatchObject({ categoryCode: null, categoryText: '' });
      c.model.sourceType = 'MANUAL';
      c.sourceChanged();
      await settle(f);
      expect(c.model.categoryCode).toBe('PICTURE_BOOK');
      expect(box(f).value).toBe('Picture book');
    });
    it('shows the category it fills in even when the categories fail to load', async () => {
      const { c, f, books } = setup();
      books.taxonomy.mockReturnValue(throwError(() => new Error('down')));
      const last = { ...item, sourceType: 'MANUAL', categoryCode: 'HISTORY', categoryName: 'Lịch sử' } as OrderItem;
      c.open({ ...lines, items: [last] } as OrderDetail);
      fill(c);
      await settle(f);
      expect(box(f).value).toBe('Lịch sử');
      expect(submitted(c)).toHaveBeenCalledWith(expect.objectContaining({ categoryCode: 'HISTORY' }));
      await type(f, '');
      await blur(f);
      expect(submitted(c)).not.toHaveBeenCalled();
    });
    it('loads the categories again when they failed to load', async () => {
      const { c, f, books } = setup();
      books.taxonomy.mockReturnValueOnce(throwError(() => new Error('down')));
      c.open({ ...lines, items: [] } as OrderDetail);
      c.model.sourceType = 'MANUAL';
      fill(c);
      await settle(f);
      expect(submitted(c)).not.toHaveBeenCalled();
      expect(f.nativeElement.textContent).toContain('Không tải được thể loại.');
      (f.nativeElement.querySelector('.reload-categories') as HTMLButtonElement).click();
      await settle(f);
      expect(f.nativeElement.textContent).not.toContain('Không tải được thể loại.');
      await type(f, 'pic');
      (f.nativeElement.querySelector('[role="option"]') as HTMLElement).click();
      await settle(f);
      expect(submitted(c)).toHaveBeenCalledWith(expect.objectContaining({ categoryCode: 'PICTURE_BOOK' }));
    });
  });
  describe('marks what the form filled in from the line before', () => {
    const last = { ...item, addedAt: '2026-12-20T00:00:00Z', categoryCode: 'HISTORY', categoryName: 'Lịch sử' } as OrderItem;
    const keeping = { status: 'KEEPING', version: 2, items: [last] } as OrderDetail;
    async function opened(over: Partial<OrderDetail> = {}, edit: OrderItem | null = null) {
      const t = setup();
      const render = async () => {
        t.f.changeDetectorRef.markForCheck();
        t.f.detectChanges();
        await t.f.whenStable();
        t.f.detectChanges();
      };
      const box = (name: string) => t.f.nativeElement.querySelector(`input[name=${name}]`) as HTMLInputElement;
      const type = async (name: string, value: string) => {
        box(name).value = value;
        box(name).dispatchEvent(new Event('input'));
        await render();
      };
      const marked = () => {
        const fields = [...t.f.nativeElement.querySelectorAll('.prefilled')] as HTMLElement[];
        for (const field of fields) expect(field.textContent).toContain('Nhập sẵn');
        return fields.map((field) => field.querySelector('input')!.name);
      };
      t.c.open({ ...keeping, ...over }, edit);
      await render();
      return { ...t, render, box, type, marked };
    }
    it('marks lot, category and date but not what comes with the book', async () => {
      const { marked } = await opened();
      expect(marked()).toEqual(['lot', 'category', 'soldOn']);
    });
    it('marks nothing that is still empty', async () => {
      const { marked } = await opened({ items: [] });
      expect(marked()).toEqual(['soldOn']);
    });
    it('clears each mark once that field is changed or chosen again, and never blocks saving', async () => {
      const { c, marked, type, render, box, f } = await opened();
      Object.assign(c.model, { title: 'Sách mới', unitPriceVnd: 1000, unitWeightGrams: 10 });
      expect(c.valid()).toBe(true);
      await type('soldOn', '2026-12-01');
      expect(marked()).toEqual(['lot', 'category']);
      box('lot').click();
      await render();
      ([...f.nativeElement.querySelectorAll('#item-lot-list li')] as HTMLElement[]).find((li) => li.textContent!.trim() === 'Lô 1')!.click();
      await render();
      expect(marked()).toEqual(['category']);
      await type('category', 'Lịch');
      expect(marked()).toEqual([]);
    });
    it('does not mark a category that came with a picked outside book', async () => {
      const { c, marked, render } = await opened();
      c.titlePicked({ title: 'Cũ', unitWeightGrams: 10, categoryCode: 'PICTURE_BOOK', categoryName: 'Picture book', unitPriceVnd: 5 } as any);
      await render();
      expect(marked()).toEqual(['lot', 'soldOn']);
    });
    it('marks nothing when a saved line is edited', async () => {
      const { marked } = await opened({}, { ...last, soldOn: '2026-12-01' } as OrderItem);
      expect(marked()).toEqual([]);
    });
    it('marks the kept values again for the next book', async () => {
      const { c, marked, type, render } = await opened();
      await type('soldOn', '2026-12-01');
      await type('lot', 'Lô 3');
      c.categoryPicked({ code: 'PICTURE_BOOK', label: 'Picture book', sortOrder: 2 });
      Object.assign(c.model, { title: 'Sách mới', unitPriceVnd: 1000, unitWeightGrams: 10 });
      await render();
      expect(marked()).toEqual([]);
      c.submit(true);
      c.done();
      await render();
      expect(marked()).toEqual(['lot', 'category', 'soldOn']);
    });
    it('marks lot and date of a combo, and a change there counts for the other sources', async () => {
      const { c, marked, type, render } = await opened();
      c.model.sourceType = 'COMBO';
      c.sourceChanged();
      await render();
      expect(marked()).toEqual(['lot', 'comboSoldOn']);
      await type('comboSoldOn', '2026-12-01');
      expect(marked()).toEqual(['lot']);
      c.model.sourceType = 'MANUAL';
      c.sourceChanged();
      await render();
      const shown = marked();
      expect(shown).toContain('category');
      expect(shown).not.toContain('soldOn');
    });
  });
});
