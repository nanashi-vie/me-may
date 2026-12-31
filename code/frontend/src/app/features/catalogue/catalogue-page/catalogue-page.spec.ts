import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CataloguePage } from './catalogue-page';
import { BookCard } from '../book-card/book-card';
import { PublicApi } from '../public-api';
import { PublicBook, Page } from '../public.models';
import { testBook } from '../../admin/books/book-test-fixture';
import { PublicI18n, UI_LANG_KEY } from '../../../core/i18n/public-i18n';
import { Pagination } from '../../../shared/pagination/pagination';
describe('Catalogue numbered pagination', () => {
  it.each(['/sach', '/chu-de/mua-he'])('keeps applied filters on %s when jumping to a numbered page', async (path) => {
    const book: PublicBook = { ...testBook(), conditionGrade: null, conditionNote: null, title: 'Book', categoryCode: 'BOARD_BOOK', salePriceVnd: null, saleEndsAt: null, variants: [] };
    const books = vi.fn((filter: { page: number }) => {
      const page = { items: [book], page: filter.page - 1, size: 20, totalElements: 200, totalPages: 10 };
      return of(path.startsWith('/chu-de') ? { topic: { id: '1', slug: 'mua-he', name: 'Mùa hè', description: null, bookCount: 200, cover: null }, books: page } : page);
    });
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach', component: CataloguePage }, { path: 'chu-de/:slug', data: { mode: 'topic' }, component: CataloguePage }]),
      { provide: PublicApi, useValue: { books, taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }) } },
    ] });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl(path + '?q=cat&category=PICTURE_BOOK&age=AGE_4_6&sort=price_asc', CataloguePage);
    c.draft.update((f) => ({ ...f, age: ['AGE_0_3'] }));
    h.detectChanges();
    const link = h.routeNativeElement!.querySelector<HTMLAnchorElement>('app-pagination a[aria-label="Trang 5"]');
    expect(link).not.toBeNull();
    expect(link!.getAttribute('href')).toContain('page=5');
    link!.click();
    await h.fixture.whenStable();
    expect(books.mock.calls.at(-1)![0]).toEqual(expect.objectContaining({ page: 5, q: 'cat', age: ['AGE_4_6'], category: 'PICTURE_BOOK', sort: 'price_asc' }));
    expect(TestBed.inject(Router).url).toContain('page=5');
  });
});
describe('Catalogue sort box', () => {
  it('shows the order in the address and changes it', async () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach', component: CataloguePage }]),
      { provide: PublicApi, useValue: {
        books: () => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }),
        taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
      } },
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach?q=cat&sort=price_desc', CataloguePage);
    await h.fixture.whenStable();
    const box = h.routeNativeElement!.querySelector<HTMLSelectElement>('select[name="sort"]')!;
    expect(box.value).toBe('price_desc');
    box.value = 'price_asc';
    box.dispatchEvent(new Event('change'));
    await h.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/sach?q=cat&sort=price_asc');
    await h.navigateByUrl('/sach?q=cat', CataloguePage);
    await h.fixture.whenStable();
    expect(box.value).toBe('newest');
  });
});
describe('Catalogue route responses', () => {
  it('back/forward query changes cancel obsolete results', async () => {
    const first = new Subject<Page<PublicBook>>(),
      second = new Subject<Page<PublicBook>>();
    const books = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach', component: CataloguePage }]),
        {
          provide: PublicApi,
          useValue: {
            books,
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach?q=first', CataloguePage);
    await h.navigateByUrl('/sach?q=second', CataloguePage);
    first.next({ items: [], page: 0, size: 20, totalElements: 99, totalPages: 5 });
    expect(c.page()).toBeNull();
    second.next({ items: [], page: 0, size: 20, totalElements: 2, totalPages: 1 });
    expect(c.page()?.totalElements).toBe(2);
    expect(c.draft().q).toBe('second');
    expect(c.loading()).toBe(false);
  });
  it('backend failure remains error rather than empty catalogue', async () => {
    const result = new Subject<Page<PublicBook>>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach', component: CataloguePage }]),
        {
          provide: PublicApi,
          useValue: {
            books: () => result,
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach', CataloguePage);
    result.error({ status: 500 });
    h.detectChanges();
    expect(c.error()).toBe(503);
    expect(h.routeNativeElement?.textContent).toContain('Chưa tải được dữ liệu');
    expect(h.routeNativeElement?.textContent).not.toContain('Chưa có cuốn phù hợp');
  });
});

describe('Retry stays with the URL request stream', () => {
  it('late retry cannot replace newer filter results', async () => {
    const retry = new Subject<Page<PublicBook>>(),
      next = new Subject<Page<PublicBook>>();
    const books = vi
      .fn()
      .mockReturnValueOnce(of({ items: [], page: 0, size: 20, totalElements: 1, totalPages: 1 }))
      .mockReturnValueOnce(retry)
      .mockReturnValueOnce(next);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach', component: CataloguePage }]),
        {
          provide: PublicApi,
          useValue: {
            books,
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach?q=first', CataloguePage);
    c.retry();
    await h.navigateByUrl('/sach?q=second', CataloguePage);
    next.next({ items: [], page: 0, size: 20, totalElements: 2, totalPages: 1 });
    retry.next({ items: [], page: 0, size: 20, totalElements: 99, totalPages: 5 });
    expect(c.page()?.totalElements).toBe(2);
  });
  it('retry ignores unapplied draft filters', async () => {
    const books = vi.fn((_f: unknown) =>
      of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach', component: CataloguePage }]),
        {
          provide: PublicApi,
          useValue: {
            books,
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach?q=applied', CataloguePage);
    c.draft.update((f) => ({ ...f, q: 'not-applied' }));
    c.retry();
    expect((books.mock.calls[1][0] as { q: string }).q).toBe('applied');
  });
});

describe('Catalogue category sidebar, binding chips and age apply', () => {
  const emptyPage: Page<PublicBook> = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 };

  it('updates title/<title> by category, hides binding chips for BOARD_BOOK, preserves filters on category links, filters on tick, and clears q', async () => {
    const books = vi.fn(() => of(emptyPage));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach', component: CataloguePage }]),
        {
          provide: PublicApi,
          useValue: {
            books,
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    const title = TestBed.inject(Title);

    const c = await h.navigateByUrl(
      '/sach?category=PICTURE_BOOK&binding=HARDCOVER&q=usborne&age=AGE_4_6&sort=price_asc&page=2',
      CataloguePage,
    );
    h.detectChanges();
    const el = h.routeNativeElement!;

    expect(el.querySelector('h1')?.textContent).toBe('Kết quả cho “usborne”');
    expect(title.getTitle()).toBe('Kết quả cho “usborne” | Mẹ Mây');
    expect(el.querySelectorAll('.binding-chips a').length).toBe(3);

    // Category links keep the other filters and reset the page; board books have no binding choice
    expect(c.categoryParams('HISTORY')).toEqual({ q: 'usborne', category: 'HISTORY', binding: 'HARDCOVER', age: ['AGE_4_6'], sort: 'price_asc' });
    expect(c.categoryParams('BOARD_BOOK')).toEqual({
      q: 'usborne',
      category: 'BOARD_BOOK',
      age: ['AGE_4_6'],
      sort: 'price_asc',
    });

    // Board book hides binding chips and updates title
    await h.navigateByUrl('/sach?category=BOARD_BOOK&q=usborne', CataloguePage);
    h.detectChanges();
    expect(el.querySelector('.binding-chips')).toBeNull();
    expect(el.querySelector('dialog input[name="binding"]')).toBeNull();

    // Ticking in the sidebar filters at once, and two quick ticks both count
    el.querySelector<HTMLInputElement>('aside input[value="AGE_0_3"]')!.click();
    el.querySelector<HTMLInputElement>('aside input[value="UNDER_30K"]')!.click();
    await h.fixture.whenStable();
    expect(router.url).toContain('age=AGE_0_3');
    expect(router.url).toContain('price=UNDER_30K');

    // Clear q keeps other filters
    el.querySelector<HTMLButtonElement>('.clear-query')!.click();
    await h.fixture.whenStable();
    h.detectChanges();
    expect(c.title()).toBe('Board book');
    expect(title.getTitle()).toBe('Board book | Mẹ Mây');
    expect(router.url).not.toContain('q=usborne');
    expect(router.url).toContain('category=BOARD_BOOK');
  });

  it('heads /chu-de/:slug with the banner of the topic, keeps the tools in one row, and supports multi-select ?topic= on /sach', async () => {
    const booksSpy = vi.fn(() =>
      of({
        topic: { id: '1', slug: 'the-thao', name: 'Thể thao', description: 'Mô tả chủ đề', bookCount: 0, cover: null },
        books: emptyPage,
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'sach', component: CataloguePage },
          { path: 'chu-de/:slug', data: { mode: 'topic' }, component: CataloguePage },
        ]),
        {
          provide: PublicApi,
          useValue: {
            books: booksSpy,
            taxonomy: () =>
              of({
                categories: [],
                ageGroups: [],
                bindings: [],
                readingLevels: [],
                topics: [{ code: 'the-thao', label: 'Thể thao', sortOrder: 0 }],
              }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const topicComp = await h.navigateByUrl('/chu-de/the-thao', CataloguePage);
    h.detectChanges();
    const el = h.routeNativeElement!;
    expect(topicComp.isTopic()).toBe(true);
    expect(el.querySelector('app-topic-banner h1')?.textContent?.trim()).toBe('Thể thao');
    expect(el.querySelectorAll('h1')).toHaveLength(1);
    expect(el.querySelector('app-topic-banner p')?.textContent?.trim()).toBe('Mô tả chủ đề');
    const tools = el.querySelector('.catalogue-heading')!;
    expect(tools.querySelectorAll('.binding-chips a')).toHaveLength(3);
    expect(tools.querySelector('.book-count')?.textContent?.trim()).toBe('0 cuốn sách');
    expect(tools.querySelector('select[name="sort"]')).toBeTruthy();
    expect(el.querySelector('.category-links')).toBeNull();
    expect(booksSpy).toHaveBeenLastCalledWith(expect.anything(), 'the-thao');

    booksSpy.mockReturnValue(of(emptyPage) as never);
    const sachComp = await h.navigateByUrl('/sach', CataloguePage);
    h.detectChanges();
    const sachEl = h.routeNativeElement!;
    expect(sachComp.isTopic()).toBe(false);
    expect(sachEl.querySelector('app-topic-banner')).toBeNull();
    expect(sachEl.querySelector('.catalogue-heading h1')?.textContent?.trim()).toBe('Tất cả sách');
    expect(sachEl.querySelector('.catalogue-heading .binding-chips')).toBeNull();
    expect(sachEl.querySelectorAll('.binding-chips a')).toHaveLength(3);
    sachEl.querySelector<HTMLInputElement>('aside [data-group="topic"] input[value="the-thao"]')!.click();
    await h.fixture.whenStable();
    expect(TestBed.inject(Router).url).toContain('topic=the-thao');
  });
  describe('topic banner while the books load', () => {
    const topicResult = (slug: string, name: string) => ({
      topic: { id: slug, slug, name, description: 'Mô tả ' + name, bookCount: 0, cover: null },
      books: emptyPage,
    });

    async function open(books: ReturnType<typeof vi.fn>, topics: { code: string; label: string; sortOrder: number }[]) {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'chu-de/:slug', data: { mode: 'topic' }, component: CataloguePage }]),
          {
            provide: PublicApi,
            useValue: {
              books,
              taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [], topics }),
            },
          },
        ],
      });
      const h = await RouterTestingHarness.create();
      await h.navigateByUrl('/chu-de/khung-long', CataloguePage);
      h.detectChanges();
      return h;
    }
    const titles = (h: RouterTestingHarness) =>
      [...h.routeNativeElement!.querySelectorAll('h1')].map((e) => e.textContent?.trim());

    it('names the topic from the taxonomy before its books arrive', async () => {
      const h = await open(vi.fn(() => NEVER), [{ code: 'khung-long', label: 'Khủng long', sortOrder: 0 }]);
      expect(h.routeNativeElement!.querySelector('app-topic-banner')).toBeTruthy();
      expect(titles(h)).toEqual(['Khủng long']);
      expect(h.routeNativeElement!.querySelector('.book-count')).toBeNull();
    });

    it('drops the name and description of the topic it leaves', async () => {
      const next = new Subject<ReturnType<typeof topicResult>>();
      const books = vi.fn((_: unknown, slug: string) =>
        slug === 'khung-long' ? of(topicResult('khung-long', 'Khủng long')) : next,
      );
      const h = await open(books, []);
      expect(titles(h)).toEqual(['Khủng long']);

      await h.navigateByUrl('/chu-de/giang-sinh', CataloguePage);
      h.detectChanges();
      expect(titles(h)).toEqual(['']);
      expect(h.routeNativeElement!.querySelector('app-topic-banner p')).toBeNull();
      expect(h.routeNativeElement!.querySelector('app-topic-banner img')?.getAttribute('src')).toContain('giang-sinh');

      next.next(topicResult('giang-sinh', 'Giáng Sinh'));
      h.detectChanges();
      expect(titles(h)).toEqual(['Giáng Sinh']);
    });

    it.each([404, 503])('has no banner and still one title when the topic answers %i', async (status) => {
      const h = await open(vi.fn(() => throwError(() => new HttpErrorResponse({ status }))), []);
      expect(h.routeNativeElement!.querySelector('app-topic-banner')).toBeNull();
      expect(h.routeNativeElement!.querySelector('app-public-error')).toBeTruthy();
      expect(titles(h)).toHaveLength(1);
      expect(titles(h)[0]).not.toBe('');
    });
  });
  it('opens all filter groups by default, keeps manual collapse, reopens active ones, and applies dialog ticks only on confirm', async () => {
    const proto = HTMLDialogElement.prototype;
    const original = { showModal: proto.showModal, close: proto.close };
    proto.showModal = function () { this.setAttribute('open', ''); };
    proto.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
    try {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'sach', component: CataloguePage }]),
          {
            provide: PublicApi,
            useValue: {
              books: () => of(emptyPage),
              taxonomy: () => of({
                categories: [], ageGroups: [], bindings: [],
                readingLevels: [{ code: 'A1', label: 'Movers · A1', sortOrder: 0 }],
                features: [{ code: 'FLAP', label: 'Lật mở', sortOrder: 0 }, { code: 'SOUND', label: 'Âm thanh', sortOrder: 1 }],
                topics: [{ code: 'the-thao', label: 'Thể thao', sortOrder: 0 }],
              }),
            },
          },
        ],
      });
      const h = await RouterTestingHarness.create();
      const router = TestBed.inject(Router);
      await h.navigateByUrl('/sach?q=cat&category=HISTORY&binding=PAPERBACK&feature=FLAP&page=3', CataloguePage);
      h.detectChanges();
      const el = h.routeNativeElement!;
      const group = (key: string) => el.querySelector<HTMLDetailsElement>(`aside [data-group="${key}"]`)!;
      expect(el.querySelector<HTMLDetailsElement>('aside > details.filter-group')!.open).toBe(true);
      for (const key of ['price', 'age', 'level', 'feature', 'topic']) {
        expect(group(key).open).toBe(true);
      }
      expect(el.querySelector('.open-filters')?.textContent?.trim()).toBe('Bộ lọc (2)');

      // Manually collapsing a group keeps it collapsed until a URL filter targets it
      group('level').open = false;
      group('level').dispatchEvent(new Event('toggle'));
      h.detectChanges();
      expect(group('level').open).toBe(false);

      const dialog = el.querySelector('dialog')!;
      const tick = (value: string) => dialog.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
      const open = () => el.querySelector<HTMLButtonElement>('.open-filters')!.click();
      open();
      tick('A1').click();
      await h.fixture.whenStable();
      expect(router.url).not.toContain('level');
      dialog.querySelector<HTMLButtonElement>('.dialog-close')!.click();
      h.detectChanges();
      expect(tick('A1').checked).toBe(false);
      expect(group('level').open).toBe(false);

      open();
      expect(tick('PAPERBACK').checked).toBe(true);
      tick('A1').click();
      tick('HARDCOVER').click();
      dialog.querySelector<HTMLButtonElement>('.dialog-actions button:last-child')!.click();
      await h.fixture.whenStable();
      h.detectChanges();
      expect(router.url).toBe('/sach?q=cat&category=HISTORY&binding=HARDCOVER&level=A1&feature=FLAP');
      expect(tick('A1').checked).toBe(true);
      expect(group('level').open).toBe(true);
      expect(dialog.hasAttribute('open')).toBe(false);

      el.querySelector<HTMLButtonElement>('.clear-groups')!.click();
      await h.fixture.whenStable();
      h.detectChanges();
      expect(router.url).toBe('/sach?q=cat&category=HISTORY');
      expect(el.querySelector('.clear-groups')).toBeNull();
    } finally {
      Object.assign(proto, original);
    }
  });
  it('locks book-card cover frame to 3:4 aspect ratio with cover object-fit, overflow hidden and card border', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(BookCard);
    f.componentRef.setInput('book', {
      id: '1',
      bookCode: 'MM-000001',
      slug: 'mm-000001',
      title: 'Book',
      publisher: null,
      author: null,
      ageGroups: [],
      categoryCode: 'BOARD_BOOK',
      binding: null,
      conditionGrade: null,
      conditionNote: 'Good',
      priceMinVnd: 10000,
      priceMaxVnd: 10000,
      weightG: 200,
      salePriceVnd: null,
      saleEndsAt: null,
      description: null,
      readingLevel: null,
      readingVideoUrl: null,
      availability: 'AVAILABLE',
      variants: [{ id: '1', name: null, available: true }],
      media: [{ role: 'FRONT', contentPath: '/cover.jpg', alt: 'Cover' }],
    });
    f.detectChanges();
    const card = f.nativeElement.querySelector('.book-card') as HTMLElement;
    const cover = card.querySelector('.cover-link') as HTMLElement;
    expect(getComputedStyle(card).borderTopStyle).toBe('solid');
    expect(getComputedStyle(cover).aspectRatio).toBe('3/4');
    expect(getComputedStyle(cover.querySelector('img')!).objectFit).toBe('cover');
    expect(getComputedStyle(cover).overflow).toBe('hidden');
  });

  it('translates catalogue controls and localized pagination in en-US while keeping default admin pagination Vietnamese', async () => {
    const book: PublicBook = {
      ...testBook(),
      conditionGrade: null,
      conditionNote: null,
      title: 'Book',
      categoryCode: 'PICTURE_BOOK',
      salePriceVnd: null,
      saleEndsAt: null,
      variants: [],
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach', component: CataloguePage }]),
        {
          provide: PublicApi,
          useValue: {
            books: () => of({ items: [book], page: 0, size: 20, totalElements: 60, totalPages: 3 }),
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
          },
        },
      ],
    });
    const i18n = TestBed.inject(PublicI18n);
    i18n.setLang('en-US');

    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach?category=PICTURE_BOOK', CataloguePage);
    h.detectChanges();
    const el = h.routeNativeElement!;
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Picture Books');
    expect(el.querySelector('.sort-control span')?.textContent?.trim()).toBe('Sort by:');
    expect(el.querySelector('app-pagination a[aria-label="Page 2"]')?.getAttribute('href')).toContain('page=2');

    // Admin pagination (without localized=true) remains Vietnamese
    const adminPag = TestBed.createComponent(Pagination);
    adminPag.componentRef.setInput('page', 0);
    adminPag.componentRef.setInput('totalPages', 3);
    adminPag.detectChanges();
    expect(adminPag.nativeElement.querySelector('button[aria-label="Trang 2"]')).toBeTruthy();

    i18n.reset();
    localStorage.removeItem(UI_LANG_KEY);
  });

  it('sets canonical, robots, title, description and nofollow properly for clean vs filtered/empty catalogue pages', async () => {
    const book: PublicBook = {
      ...testBook(),
      conditionGrade: null,
      conditionNote: null,
      title: 'Book',
      categoryCode: 'PICTURE_BOOK',
      salePriceVnd: null,
      saleEndsAt: null,
      variants: [],
    };
    const books = vi.fn((f: { category?: string }) =>
      of(
        f.category === 'HISTORY'
          ? { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }
          : { items: [book], page: 0, size: 20, totalElements: 60, totalPages: 3 },
      ),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach', component: CataloguePage }]),
        {
          provide: PublicApi,
          useValue: {
            books,
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const title = TestBed.inject(Title);
    const robots = () => document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? null;
    const canonical = () => document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.getAttribute('href') ?? null;
    const desc = () => document.querySelector('meta[name="description"]')?.getAttribute('content') ?? null;

    await h.navigateByUrl('/sach?q=Ladybird&category=STORY_COLLECTION&binding=HARDCOVER', CataloguePage);
    h.detectChanges();
    expect(robots()).toBe('noindex, follow');
    expect(canonical()).toContain('/sach?category=STORY_COLLECTION');
    expect(canonical()).not.toContain('q=');
    expect(canonical()).not.toContain('binding=');
    const el = h.routeNativeElement!;
    expect(el.querySelector('.category-links a')?.getAttribute('rel')).toBe('nofollow');
    expect(el.querySelectorAll('.binding-chips a')[1].getAttribute('rel')).toBe('nofollow');
    expect(el.querySelector('app-pagination a[aria-label="Trang 2"]')?.getAttribute('rel')).toBe('nofollow');

    await h.navigateByUrl('/sach?category=HISTORY', CataloguePage);
    h.detectChanges();
    expect(robots()).toBe('noindex, follow');
    expect(canonical()).toContain('/sach?category=HISTORY');

    await h.navigateByUrl('/sach?price=UNDER_30K&level=A1&feature=FLAP', CataloguePage);
    h.detectChanges();
    expect(robots()).toBe('noindex, follow');
    expect(canonical()).toMatch(/\/sach$/);

    await h.navigateByUrl('/sach?category=PICTURE_BOOK', CataloguePage);
    h.detectChanges();
    expect(robots()).toBeNull();
    expect(canonical()).toContain('/sach?category=PICTURE_BOOK');
    expect(desc()).toContain('Picture book');

    await h.navigateByUrl('/sach?page=2', CataloguePage);
    h.detectChanges();
    expect(robots()).toBeNull();
    expect(canonical()).toContain('/sach?page=2');
    expect(title.getTitle()).toBe('Tất cả sách – Trang 2 | Mẹ Mây');
  });
});

describe('What a visitor sees on a list', () => {
  const book: PublicBook = { ...testBook(), conditionGrade: null, conditionNote: null, title: 'Book', categoryCode: 'HISTORY', salePriceVnd: null, saleEndsAt: null, variants: [] };
  async function open(url: string, total: number) {
    const items = total ? [book] : [];
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach', component: CataloguePage }]),
      { provide: PublicApi, useValue: {
        books: () => of({ items, page: 0, size: 20, totalElements: total, totalPages: total ? 1 : 0 }),
        taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
      } },
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl(url, CataloguePage);
    h.detectChanges();
    return { h, el: h.routeNativeElement! };
  }

  it('counts the books of a search, never of the whole shop', async () => {
    const { h, el } = await open('/sach?q=cat', 34);
    expect(el.querySelector('h1')?.textContent).toBe('Kết quả cho “cat”');
    expect(el.querySelector('.book-count')?.textContent?.trim()).toBe('34 cuốn sách');
    await h.navigateByUrl('/sach?category=HISTORY', CataloguePage);
    h.detectChanges();
    expect(el.querySelector('.book-count')).toBeNull();
  });

  it('offers the shop on Zalo when a search finds nothing, without a word about filters', async () => {
    const { el } = await open('/sach?q=zzz', 0);
    const empty = el.querySelector('.empty')!;
    expect(empty.textContent).not.toContain('bộ lọc');
    expect(empty.querySelector<HTMLAnchorElement>('a.ask-shop')?.href).toBe('https://zalo.me/0703260005');
  });

  it('drops the filters but keeps the search words', async () => {
    const { h, el } = await open('/sach?q=zzz&binding=HARDCOVER&price=UNDER_30K', 0);
    const empty = el.querySelector('.empty')!;
    expect(empty.textContent).toContain('bỏ bớt bộ lọc');
    expect(empty.querySelector('a.ask-shop')).not.toBeNull();
    empty.querySelector('button')!.click();
    await h.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/sach?q=zzz');
  });

  it('has no level missing between the page title and the book titles', async () => {
    const { el } = await open('/sach', 1);
    const levels = [...el.querySelectorAll('.catalogue-main :is(h1, h2, h3)')].map((e) => e.tagName);
    expect(levels).toEqual(['H1', 'H2', 'H3']);
  });

  it('describes its breadcrumb to search engines and removes it on leaving', async () => {
    const { h } = await open('/sach?category=HISTORY', 1);
    const lists = () => [...document.head.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((s) => JSON.parse(s.textContent!)['@graph'])
      .filter((n: { '@type': string }) => n['@type'] === 'BreadcrumbList');
    expect(lists()).toHaveLength(1);
    const items = lists()[0].itemListElement;
    expect(items.map((i: { name: string }) => i.name)).toEqual(['Trang chủ', 'Tất cả sách', 'Lịch sử']);
    expect(items[1].item).toMatch(/^https?:\/\/[^/]+\/sach$/);
    expect(items[2].item).toMatch(/\/sach\?category=HISTORY$/);
    h.fixture.destroy();
    expect(lists()).toHaveLength(0);
  });
});
