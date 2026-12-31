import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HomePage } from './home-page';
import { PublicApi } from '../catalogue/public-api';
import { HomeData } from '../catalogue/public.models';
import { PublicClock } from '../catalogue/public-clock';
import { PLATFORM_ID, signal } from '@angular/core';
import { PublicI18n, UI_LANG_KEY } from '../../core/i18n/public-i18n';

// The page holds a deferred block, so its metadata resolves asynchronously.
beforeAll(async () => {
  await TestBed.configureTestingModule({ imports: [HomePage] }).compileComponents();
  TestBed.resetTestingModule();
});

describe('HomePage banner info boxes', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: {
            live: () => NEVER,
            home: () => of({ shelves: [] }),
            sale: () => of({ serverNow: new Date().toISOString(), endsAt: null, items: [] }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('renders all 4 banner info boxes beneath hero section', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;
    const section = el.querySelector('.banner-info-boxes');
    expect(section).toBeTruthy();

    const items = el.querySelectorAll('.info-box-item');
    expect(items.length).toBe(4);

    const titles = Array.from(el.querySelectorAll('.box-title')).map((t) => t.textContent?.replace(/\s+/g, ' ').trim());
    expect(titles).toContain('ƯU ĐÃI VẬN CHUYỂN');
    expect(titles).toContain('KEEP SÁCH 14 NGÀY');
    expect(titles).toContain('CỘNG ĐỒNG MẸ MÂY');
    expect(titles).toContain('HOTLINE:');
  });

  it('keeps the accessible h1 and support content without a default banner or reserved hero gap', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;
    const hero = el.querySelector('.hero')!;
    expect(hero.querySelector('img')).toBeNull();
    expect(hero.querySelector('h1.sr-only')).toBeTruthy();
    expect(getComputedStyle(hero).marginBottom).toBe('0px');
    expect(el.querySelector('.banner-info-boxes')).toBeTruthy();
  });

  function communityLink(element: HTMLElement) {
    return element.querySelector<HTMLAnchorElement>(
      'a.info-box-item[aria-label="Cộng đồng Mẹ Mây trên Zalo"]',
    )!;
  }

  it('opens the desktop dialog and restores focus to the community link', async () => {
    const { fixture } = setup();
    const element = fixture.nativeElement as HTMLElement;
    const link = communityLink(element);
    const dialog = element.querySelector<HTMLDialogElement>('app-community-dialog dialog')!;
    dialog.showModal = () => dialog.setAttribute('open', '');
    dialog.close = () => {
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    };
    const focus = vi.spyOn(link, 'focus');
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Windows NT 10.0');
    try {
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      link.dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(dialog.open).toBe(true);
      expect(dialog.querySelector('a')?.href).toBe('https://zalo.me/g/mwzwwq694');
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(dialog.querySelector<HTMLImageElement>('.qr')?.src).toMatch(/^data:image\/gif;base64,/);
      });
      const webLink = dialog.querySelector('a')!;
      let prevented: boolean | undefined;
      dialog.addEventListener('click', (event) => {
        prevented = event.defaultPrevented;
        event.preventDefault();
      }, { once: true });
      webLink.click();
      expect(prevented).toBe(false);
      expect(dialog.open).toBe(true);
      dialog.querySelector('button')!.click();
      expect(dialog.open).toBe(false);
      expect(focus).toHaveBeenCalled();
    } finally {
      userAgent.mockRestore();
    }
  });

  it.each([
    ['Android', 5],
    ['iPhone', 5],
    ['iPad', 5],
    ['Macintosh', 5],
  ])('keeps the direct Zalo link on %s with %s touch points', (device, points) => {
    const { fixture } = setup();
    const link = communityLink(fixture.nativeElement);
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(device);
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: points });
    try {
      // Capture whether Angular prevented navigation, then suppress jsdom navigation.
      let prevented: boolean | undefined;
      link.parentElement!.addEventListener('click', (event) => {
        prevented = event.defaultPrevented;
        event.preventDefault();
      }, { once: true });
      link.click();
      expect(prevented).toBe(false);
      expect(link.href).toBe('https://zalo.me/g/mwzwwq694');
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
      expect(fixture.nativeElement.querySelector('app-community-dialog dialog').open).toBe(false);
    } finally {
      Reflect.deleteProperty(navigator, 'maxTouchPoints');
      userAgent.mockRestore();
    }
  });

  it('renders both hotline numbers with direct tel: links', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;
    const telLinks = el.querySelectorAll('.hotline-numbers .hotline-link');
    expect(telLinks.length).toBe(2);

    const link1 = telLinks[0] as HTMLAnchorElement;
    const link2 = telLinks[1] as HTMLAnchorElement;

    expect(link1.getAttribute('href')).toBe('tel:0966075005');
    expect(link1.textContent?.trim()).toBe('0966 075 005');

    expect(link2.getAttribute('href')).toBe('tel:0703260005');
    expect(link2.textContent?.trim()).toBe('0703 260 005');
  });

  it('opens shipping-promo dialog when clicking "Ưu đãi vận chuyển" box', () => {
    const { fixture, component } = setup();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector('button.info-box-item[aria-label="Ưu đãi vận chuyển"]') as HTMLButtonElement;
    expect(button).toBeTruthy();

    expect(component.shippingPromoDialog).toBeTruthy();
    const openSpy = vi.spyOn(component.shippingPromoDialog!, 'open');

    button.click();
    expect(openSpy).toHaveBeenCalledWith(button);
  });

  it('opens keep dialog when clicking "Keep sách 14 ngày" box', () => {
    const { fixture, component } = setup();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector('button.info-box-item[aria-label="Cách keep đơn tại Mẹ Mây"]') as HTMLButtonElement;
    expect(button).toBeTruthy();
    expect(button.querySelector('.box-title')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('KEEP SÁCH 14 NGÀY');
    expect(el.querySelector('app-how-to-buy-dialog')).toBeNull();

    expect(component.keepDialog).toBeTruthy();
    const openSpy = vi.spyOn(component.keepDialog!, 'open').mockImplementation(() => {});

    button.click();
    expect(openSpy).toHaveBeenCalledWith(button);
  });

  it('renders up to 10 books in shelf carousel and scrolls 1 book per click with disabled edge buttons', () => {
    const books = Array.from({ length: 10 }, (_, i) => ({
      id: String(i + 1),
      bookCode: `MM-0000${String(i + 1).padStart(2, '0')}`,
      slug: `book-${i + 1}`,
      title: `Book ${i + 1}`,
      publisher: null,
      author: null,
      ageGroups: ['AGE_4_6'],
      categoryCode: 'PICTURE_BOOK',
      binding: 'HARDCOVER',
      conditionGrade: null,
      conditionNote: null,
      priceMinVnd: 20000,
      priceMaxVnd: 20000,
      salePriceVnd: null,
      saleEndsAt: null,
      weightG: 200,
      description: null,
      readingLevel: null,
      readingVideoUrl: null,
      availability: 'AVAILABLE' as const,
      media: [],
      features: [],
    }));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: {
            live: () => NEVER,
            home: () =>
              of({
                shelves: [{ title: 'Sách mới đăng', href: '/sach', books }],
              }),
            sale: () => of({ serverNow: new Date().toISOString(), endsAt: null, items: [] }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const cards = el.querySelectorAll('.shelf .carousel-item');
    expect(cards.length).toBe(10);
    expect(el.querySelector('.book-code')).toBeNull();
    expect(el.querySelector('.shelf header a')).toBeNull();
    const moreLink = el.querySelector<HTMLAnchorElement>('.shelf .shelf-more a');
    expect(moreLink?.textContent?.trim()).toBe('Xem tất cả »');
    expect(moreLink?.getAttribute('href')).toBe('/sach');

    const prevBtn = el.querySelector('.shelf .carousel-nav.prev') as HTMLButtonElement;
    const nextBtn = el.querySelector('.shelf .carousel-nav.next') as HTMLButtonElement;
    expect(prevBtn).toBeTruthy();
    expect(nextBtn).toBeTruthy();
    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    const track = el.querySelector('.shelf .shelf-carousel') as HTMLElement;
    const scrollSpy = vi.fn();
    track.scrollBy = scrollSpy;

    nextBtn.click();
    fixture.detectChanges();
    expect(scrollSpy).toHaveBeenCalledTimes(1);
    expect(prevBtn.disabled).toBe(false);
    expect(nextBtn.disabled).toBe(false);

    for (let i = 0; i < 4; i++) {
      nextBtn.click();
      fixture.detectChanges();
    }
    expect(prevBtn.disabled).toBe(false);
    expect(nextBtn.disabled).toBe(true);

    prevBtn.click();
    fixture.detectChanges();
    expect(nextBtn.disabled).toBe(false);
  });

  it('shows banner skeleton while home request is pending and hides it when empty or errored', () => {
    const home$ = new Subject<HomeData>();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: {
            live: () => NEVER,
            home: () => home$.asObservable(),
            sale: () => of({ serverNow: new Date().toISOString(), endsAt: null, items: [] }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.hero .carousel-skeleton')).toBeTruthy();

    home$.next({ shelves: [], banners: [] });
    fixture.detectChanges();
    expect(el.querySelector('.hero .carousel-skeleton')).toBeNull();
    expect(getComputedStyle(el.querySelector('.hero')!).marginBottom).toBe('0px');

    const error$ = new Subject<HomeData>();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: {
            live: () => NEVER,
            home: () => error$.asObservable(),
            sale: () => of({ serverNow: new Date().toISOString(), endsAt: null, items: [] }),
          },
        },
      ],
    });
    const errorFixture = TestBed.createComponent(HomePage);
    errorFixture.detectChanges();
    const errorEl = errorFixture.nativeElement as HTMLElement;
    expect(errorEl.querySelector('.hero .carousel-skeleton')).toBeTruthy();

    error$.error(new Error('503'));
    errorFixture.detectChanges();
    expect(errorEl.querySelector('.hero .carousel-skeleton')).toBeNull();
    expect(errorEl.querySelector('app-public-error')).toBeTruthy();
    expect(errorEl.querySelector('app-home-faq section#cau-hoi-thuong-gap')).toBeTruthy();
  });
});


describe('HomePage Flash Sale strip', () => {
  const NOW = '2025-12-12T12:00:00Z';
  function setupSale(sale: object) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PublicApi, useValue: { live: () => NEVER, home: () => of({ shelves: [] }), sale: () => of(sale) } },
        { provide: PublicClock, useValue: { now: signal(Date.parse(NOW)), align: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const inHours = (h: number) => new Date(Date.parse(NOW) + h * 3_600_000).toISOString();

  it('shows a countdown strip linking to /flash-sale when the next campaign starts within 24 hours', () => {
    const el = setupSale({
      serverNow: NOW,
      endsAt: null,
      items: [],
      upcoming: { name: 'Sale cuối tuần', startsAt: inHours(23) },
    });
    const strip = el.querySelector<HTMLAnchorElement>('a.flash-strip')!;
    expect(strip.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '⚡ Flash Sale bắt đầu sau 23:00:00',
    );
    expect(strip.getAttribute('href')).toBe('/flash-sale');
    expect(el.querySelector('.flash-section')).toBeNull();
  });

  it('asks again while the server still names the same moment', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const sale = vi.fn(() =>
        of({ serverNow: NOW, endsAt: null, items: [], upcoming: { name: 'S', startsAt: inHours(1) } }),
      );
      const now = signal(Date.parse(NOW));
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          { provide: PublicApi, useValue: { live: () => NEVER, home: () => of({ shelves: [] }), sale } },
          { provide: PublicClock, useValue: { now, align: vi.fn() } },
        ],
      });
      const fixture = TestBed.createComponent(HomePage);
      now.set(Date.parse(inHours(1)));
      fixture.detectChanges();
      vi.advanceTimersByTime(1000);
      expect(sale).toHaveBeenCalledTimes(2);
      fixture.detectChanges();
      vi.advanceTimersByTime(2000);
      expect(sale).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });

  it('re-fetches the sale once, 1–3 s after the strip countdown reaches zero', () => {
    vi.useFakeTimers();
    try {
      const sale = vi.fn((): ReturnType<PublicApi['sale']> =>
        of({ serverNow: inHours(1), endsAt: inHours(2), items: [], upcoming: null }),
      );
      sale.mockReturnValueOnce(
        of({ serverNow: NOW, endsAt: null, items: [], upcoming: { name: 'S', startsAt: inHours(1) } }),
      );
      const now = signal(Date.parse(NOW));
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          { provide: PublicApi, useValue: { live: () => NEVER, home: () => of({ shelves: [] }), sale } },
          { provide: PublicClock, useValue: { now, align: vi.fn() } },
        ],
      });
      const fixture = TestBed.createComponent(HomePage);
      fixture.detectChanges();
      now.set(Date.parse(inHours(1)));
      fixture.detectChanges();
      vi.advanceTimersByTime(999);
      expect(sale).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(2001);
      expect(sale).toHaveBeenCalledTimes(2);
      now.set(Date.parse(inHours(1)) + 5000);
      fixture.detectChanges();
      vi.advanceTimersByTime(10_000);
      expect(sale).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('hides the strip when the next campaign is more than 24 hours away', () => {
    const el = setupSale({
      serverNow: NOW,
      endsAt: null,
      items: [],
      upcoming: { name: 'Sale cuối tuần', startsAt: inHours(25) },
    });
    expect(el.querySelector('.flash-strip')).toBeNull();
    expect(el.querySelector('.flash-section')).toBeNull();
  });

  it('keeps the running block instead of the strip while a campaign runs', () => {
    const el = setupSale({
      serverNow: NOW,
      endsAt: inHours(2),
      items: [
        {
          id: '1', bookCode: 'MM-000001', slug: 'b', title: 'Book', publisher: null, author: null,
          ageGroups: [], categoryCode: 'PICTURE_BOOK', binding: 'HARDCOVER', conditionGrade: null,
          conditionNote: null, priceMinVnd: 50000, priceMaxVnd: 50000, salePriceVnd: 30000,
          saleEndsAt: inHours(2), weightG: 200, description: null, readingLevel: null,
          readingVideoUrl: null, availability: 'AVAILABLE', media: [],
          features: [],
        },
      ],
      upcoming: { name: 'Đợt sau', startsAt: inHours(2) },
    });
    expect(el.querySelector('.flash-section')).toBeTruthy();
    expect(el.querySelector('.flash-strip')).toBeNull();
    expect(el.querySelector('.flash-section')!.textContent).not.toMatch(/còn hàng|hết hàng/i);
  });

  it('renders TopicStrip directly below Flash Sale and heads TOPIC shelves with the banner of their topic', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: {
            live: () => NEVER,
            home: () =>
              of({
                topicStrip: [
                  {
                    id: '1',
                    slug: 'the-thao',
                    name: 'Thể thao',
                    description: 'Vận động mỗi ngày',
                    bookCount: 2,
                    cover: { role: 'FRONT', alt: 'Sport', contentPath: '/api/v1/books/a/media/FRONT' },
                  },
                ],
                shelves: [
                  {
                    title: 'Thể thao',
                    href: '/chu-de/the-thao',
                    books: [
                      {
                        id: '1', bookCode: 'MM-000001', slug: 'a', title: 'Soccer', publisher: null, author: null,
                        ageGroups: [], categoryCode: 'PICTURE_BOOK', binding: 'HARDCOVER', conditionGrade: null,
                        conditionNote: null, priceMinVnd: 50000, priceMaxVnd: 50000, salePriceVnd: null,
                        saleEndsAt: null, weightG: 200, description: null, readingLevel: null,
                        readingVideoUrl: null, availability: 'AVAILABLE', media: [], variants: [],
                      },
                    ],
                  },
                ],
              }),
            sale: () => of({ serverNow: NOW, endsAt: null, items: [], upcoming: null }),
          },
        },
        { provide: PublicClock, useValue: { now: signal(Date.parse(NOW)), align: vi.fn() } },
      ],
    });
    const f = TestBed.createComponent(HomePage);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-topic-strip h2')?.textContent?.trim()).toBe('Khám phá sách theo chủ đề');
    const topicShelf = el.querySelector('section.shelf.shelf--topic')!;
    expect(topicShelf).toBeTruthy();
    const title = topicShelf.querySelector<HTMLAnchorElement>('app-topic-banner h2 a');
    expect(title?.textContent?.trim()).toBe('Thể thao');
    expect(title?.getAttribute('href')).toBe('/chu-de/the-thao');
    expect(topicShelf.querySelector('app-topic-banner p')?.textContent?.trim()).toBe('Vận động mỗi ngày');
    expect(topicShelf.querySelector('app-book-card')).toBeTruthy();
    expect(topicShelf.textContent).not.toMatch(/còn hàng|hết hàng/i);
    expect(topicShelf.querySelector('.shelf-more')).toBeNull();
  });

  it('shows only the name of a TOPIC shelf the topic strip does not describe, and leaves other shelves alone', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: {
            live: () => NEVER,
            home: () =>
              of({
                topicStrip: [
                  { id: '1', slug: 'the-thao', name: 'Thể thao', description: 'Vận động', bookCount: 1, cover: null },
                ],
                shelves: [
                  { title: 'Khủng long', href: '/chu-de/khung-long', books: [] },
                  { title: 'Sách mới đăng', href: '/sach', books: [] },
                ],
              }),
            sale: () => of({ serverNow: NOW, endsAt: null, items: [], upcoming: null }),
          },
        },
      ],
    });
    const f = TestBed.createComponent(HomePage);
    f.detectChanges();
    const [topic, newest] = (f.nativeElement as HTMLElement).querySelectorAll('section.shelf');
    expect(topic.querySelector('app-topic-banner h2')?.textContent?.trim()).toBe('Khủng long');
    expect(topic.querySelector('app-topic-banner p')).toBeNull();
    expect(newest.querySelector('app-topic-banner')).toBeNull();
    expect(newest.querySelector('header h2')?.textContent?.trim()).toBe('Sách mới đăng');
    expect(newest.querySelector('.shelf-more a')?.getAttribute('href')).toBe('/sach');
  });

  it('translates home boxes, shelves, and FAQ to English without altering DB topic names', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: {
            live: () => NEVER,
            home: () =>
              of({
                topicStrip: [
                  { id: '1', slug: 'the-thao', name: 'Thể thao', description: null, bookCount: 1, cover: null },
                ],
                shelves: [
                  { title: 'Sách mới đăng', href: '/sach', books: [] },
                  { title: 'Thể thao', href: '/chu-de/the-thao', books: [] },
                ],
              }),
            sale: () => of({ serverNow: '2026-12-08T10:00:00Z', endsAt: null, items: [], upcoming: null }),
          },
        },
      ],
    });
    const i18n = TestBed.inject(PublicI18n);
    i18n.setLang('en-US');
    const f = TestBed.createComponent(HomePage);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;

    const titles = Array.from(el.querySelectorAll('.box-title')).map((t) => t.textContent?.replace(/\s+/g, ' ').trim());
    expect(titles).toContain('SHIPPING PROMOS');
    expect(titles).toContain('14-DAY BOOK HOLD');
    expect(titles).toContain('MẸ MÂY COMMUNITY');
    expect(el.querySelector('app-topic-strip h2')?.textContent?.trim()).toBe('Explore Books by Topic');
    const shelfHeadings = Array.from(el.querySelectorAll('section.shelf h2')).map((h) => h.textContent?.trim());
    expect(shelfHeadings).toEqual(['New Arrivals', 'Thể thao']);
    expect(el.querySelector('app-home-faq h2')?.textContent?.trim()).toBe(
      'Buying Pre-loved Foreign Books at Mẹ Mây',
    );
    i18n.reset();
    localStorage.removeItem(UI_LANG_KEY);
  });
});

describe('HomePage live frame', () => {
  function setup(platform: 'browser' | 'server') {
    const live = vi.fn(() =>
      of({ live: true, serverNow: new Date().toISOString(), endsAt: new Date(Date.now() + 60_000).toISOString(), clip: null }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: platform },
        {
          provide: PublicApi,
          useValue: {
            home: () => of({ shelves: [] }),
            sale: () => of({ serverNow: new Date().toISOString(), endsAt: null, items: [], upcoming: null }),
            live,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    return { fixture, live, frame: () => (fixture.nativeElement as HTMLElement).querySelector('app-live-frame') };
  }

  it('shows the frame in the browser once the page is idle', async () => {
    const { fixture, frame } = setup('browser');
    expect(frame()).toBeNull();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(frame()?.querySelector('.live-frame')).toBeTruthy();
    });
  });

  it('leaves the server HTML without the frame and asks nothing there', async () => {
    const { fixture, live, frame } = setup('server');
    await new Promise((resolve) => setTimeout(resolve, 50));
    fixture.detectChanges();
    expect(frame()?.children.length ?? 0).toBe(0);
    expect(live).not.toHaveBeenCalled();
  });
});

describe('HomePage customer feedback', () => {
  const photo = { id: 'p1', alt: 'Khách khen', src: '/p1', srcset: '/p1 750w', width: 750, height: 1500 };
  const shelf = { title: 'Sách mới', href: '/sach', books: [] };
  const NOW = '2025-12-12T12:00:00Z';
  function setup(home: () => unknown) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: PublicApi,
          useValue: { live: () => NEVER, home, sale: () => of({ serverNow: NOW, endsAt: null, items: [], upcoming: null }) },
        },
        { provide: PublicClock, useValue: { now: signal(Date.parse(NOW)), align: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, strip: () => el.querySelector('app-feedback-strip') };
  }

  it('puts the feedback after the shelves and before the questions', () => {
    const { el, strip } = setup(() => of({ shelves: [shelf], feedback: [photo] }));
    expect(strip()!.nextElementSibling).toBe(el.querySelector('app-home-faq'));
    expect(strip()!.previousElementSibling).toBe(el.querySelector('.shelf'));
  });

  it('leaves it out without photos or when home fails', () => {
    expect(setup(() => of({ shelves: [shelf], feedback: [] })).strip()).toBeNull();
    TestBed.resetTestingModule();
    expect(setup(() => of({ shelves: [shelf] })).strip()).toBeNull();
    TestBed.resetTestingModule();
    const home = vi.fn().mockReturnValueOnce(of({ shelves: [shelf], feedback: [photo] })).mockReturnValueOnce(throwError(() => new Error('503')));
    const { fixture, strip } = setup(home);
    expect(strip()).not.toBeNull();
    fixture.componentInstance.load(true);
    fixture.detectChanges();
    expect(strip()).toBeNull();
  });

  it('keeps the same strip when a sale boundary reloads home', () => {
    const { fixture, strip } = setup(() => of({ shelves: [shelf], feedback: [{ ...photo }] }));
    const [before, button] = [strip(), strip()!.querySelector('button')];
    fixture.componentInstance.load(true);
    fixture.detectChanges();
    expect(button).not.toBeNull();
    expect(strip()).toBe(before);
    expect(strip()!.querySelector('button')).toBe(button);
  });
});
