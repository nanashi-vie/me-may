import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { afterEach, vi } from 'vitest';
import { BookDetail } from './book-detail';
import { PUBLIC_SITE_ORIGIN, PublicApi } from '../public-api';
import { PublicBook } from '../public.models';
import { PageMetadata } from '../../../core/page-metadata';
import { MetricsBeacon } from '../../../core/metrics/metrics-beacon';
import { RESPONSE_INIT, TransferState, makeStateKey } from '@angular/core';
import { Location } from '@angular/common';
import { ADMIN_HINT_KEY, AuthService } from '../../../core/auth/auth.service';
import { PublicI18n, UI_LANG_KEY } from '../../../core/i18n/public-i18n';
const a: PublicBook = {
  id: '1',
  bookCode: 'MM-000001',
  slug: 'mm-000001',
  title: 'First',
  publisher: null,
  author: null,
  ageGroups: [],
  categoryCode: 'BOARD_BOOK',
  binding: null,
  conditionGrade: null,
  conditionNote: 'Actual',
  priceMinVnd: 10000, priceMaxVnd:10000, weightG:250,
  salePriceVnd: null,
  saleEndsAt: null,
  description: null,
  readingLevel: null,
  readingVideoUrl: null,
  availability: 'AVAILABLE',
  variants: [{id:'default',name:null,available:true}],
  media: [],
};
describe('Admin shortcut on the book code', () => {
  const api = { detail: () => of(a), contact: () => of({ hotlineUrl: null, groupUrl: null }) };
  afterEach(() => localStorage.removeItem(ADMIN_HINT_KEY));
  async function open(refresh: () => any) {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
      { provide: PublicApi, useValue: api },
      { provide: AuthService, useValue: { refresh } },
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    h.detectChanges();
    return h.routeNativeElement as HTMLElement;
  }
  it('does not ask for a session or render a link in a browser without the admin hint', async () => {
    const refresh = vi.fn(() => of(null));
    const el = await open(refresh);
    expect(refresh).not.toHaveBeenCalled();
    expect(el.querySelector('a[href^="/admin"]')).toBeNull();
    expect(el.querySelector('.code strong')?.textContent).toBe('MM-000001');
  });
  it('links the code to the book editor in a new tab for a live admin session', async () => {
    localStorage.setItem(ADMIN_HINT_KEY, '1');
    const el = await open(vi.fn(() => of({ id: 2, email: 's@test.local', role: 'STAFF' })));
    const link = el.querySelector<HTMLAnchorElement>('.code a.admin-code')!;
    expect(link.getAttribute('href')).toBe('/admin/sach/1');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    expect(link.getAttribute('aria-label')).toContain('MM-000001');
  });
  it('shows the plain code when the admin session has expired', async () => {
    localStorage.setItem(ADMIN_HINT_KEY, '1');
    const el = await open(vi.fn(() => of(null)));
    expect(el.querySelector('a[href^="/admin"]')).toBeNull();
  });
});

describe('Detail refresh and public origin', () => {
  it('counts a book view in the browser when a book is accepted',async()=>{
    const bookView=vi.fn();
    TestBed.configureTestingModule({providers:[provideRouter([{path:'sach/:slug',component:BookDetail}]),
      {provide:MetricsBeacon,useValue:{bookView}},
      {provide:PublicApi,useValue:{detail:()=>of(a),contact:()=>of({hotlineUrl:null,groupUrl:null})}}]});
    const h=await RouterTestingHarness.create();const c=await h.navigateByUrl('/sach/mm-000001',BookDetail);
    expect(bookView).toHaveBeenCalledWith('MM-000001');
    bookView.mockClear();c.accept(null,404);expect(bookView).not.toHaveBeenCalled();
  });
  it('shows all features below the title and handles old books without features',async()=>{
    TestBed.configureTestingModule({providers:[provideRouter([{path:'sach/:slug',component:BookDetail}]),
      {provide:PublicApi,useValue:{detail:()=>of({...a,features:[{code:'SPIN',label:'Xoay chuyển'},{code:'TOUCH',label:'Chạm & cảm nhận'}]}),contact:()=>of({hotlineUrl:null,groupUrl:null})}}]});
    const h=await RouterTestingHarness.create();const c=await h.navigateByUrl('/sach/mm-000001',BookDetail);
    expect(Array.from(h.routeNativeElement!.querySelectorAll('.book-features li')).map(n=>n.textContent?.trim())).toEqual(['Xoay chuyển','Chạm & cảm nhận']);
    c.accept(a);h.detectChanges();expect(h.routeNativeElement!.querySelector('.book-features')).toBeNull();
  });
  const variants=[{id:'high',name:'Độ mới cao',available:true},{id:'corner',name:'Có cấn góc',available:true}];
  it('contacts without a selection and hides private condition data', async()=>{
    TestBed.configureTestingModule({providers:[provideRouter([{path:'sach/:slug',component:BookDetail}]),
      {provide:PublicApi,useValue:{detail:()=>of({...a,variants,conditionNote:'PRIVATE_NOTE_SENTINEL'}),contact:()=>of({hotlineUrl:null,groupUrl:null})}}]});
    const h=await RouterTestingHarness.create();const c=await h.navigateByUrl('/sach/mm-000001',BookDetail);
    expect(c.canContact()).toBe(true);expect(await c.verifyContact()).not.toContain('Biến thể:');
    expect(h.routeNativeElement!.querySelector('#variant-selector')).toBeNull();
    expect(h.routeNativeElement!.textContent).not.toContain('PRIVATE_NOTE_SENTINEL');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).not.toContain('PRIVATE_NOTE_SENTINEL');
  });
  it('keeps the same contact wording for sold-out books and stops contact for missing books',async()=>{
    let current={...a,variants};
    TestBed.configureTestingModule({providers:[provideRouter([{path:'sach/:slug',component:BookDetail}]),
      {provide:PublicApi,useValue:{detail:()=>of(current),contact:()=>of({hotlineUrl:null,groupUrl:null})}}]});
    const h=await RouterTestingHarness.create();const c=await h.navigateByUrl('/sach/mm-000001',BookDetail);
    current={...current,availability:'SOLD'};
    c.accept({...a,variants,availability:'SOLD'});h.detectChanges();
    const el=h.routeNativeElement!;
    expect(el.textContent).not.toMatch(/còn hàng|hết hàng|tương đương/i);
    expect(el.querySelector('.contact-actions > button')?.textContent?.trim()).toBe('Liên hệ');
    expect(await c.verifyContact()).toContain('Tôi muốn hỏi thêm');
    c.accept(null,404);expect(c.canContact()).toBe(false);expect(await c.verifyContact()).toBe('');
  });
  it('does not return an old enquiry when navigation overtakes verification', async()=>{
    const pending=new Subject<PublicBook>();
    const detail=vi.fn().mockReturnValueOnce(of({...a,variants})).mockReturnValueOnce(pending)
      .mockReturnValue(of({...a,id:'2',slug:'mm-000002',bookCode:'MM-000002',variants}));
    TestBed.configureTestingModule({providers:[provideRouter([{path:'sach/:slug',component:BookDetail}]),
      {provide:PublicApi,useValue:{detail,contact:()=>of({hotlineUrl:null,groupUrl:null})}}]});
    const h=await RouterTestingHarness.create();const c=await h.navigateByUrl('/sach/mm-000001',BookDetail);
    const text=c.verifyContact();await h.navigateByUrl('/sach/mm-000002',BookDetail);pending.next({...a,variants});
    expect(await text).toBe('');
  });
  it('reserves a portrait gallery frame while keeping the entire source visible', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({
              ...a,
              media: [{ role: 'FRONT', contentPath: '/cover.jpg', alt: 'Bìa sách' }],
            }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const frame = h.routeNativeElement!.querySelector('.main-media-stage') as HTMLElement;
    const image = frame.querySelector('img') as HTMLImageElement;
    expect(getComputedStyle(frame).aspectRatio).toBe('3/4');
    expect(getComputedStyle(image).objectFit).toBe('cover');
  });
  it('keeps the SSR book visible while verifying fresh data, then removes a hidden book', async () => {
    const fresh = new Subject<PublicBook>();
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
      { provide: PublicApi, useValue: { detail: () => fresh, contact: () => of({hotlineUrl:null,groupUrl:null}) } },
    ] });
    TestBed.inject(TransferState).set(makeStateKey<PublicBook | null>('memay-detail-book'), a);
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    expect(h.routeNativeElement!.querySelector('h1')?.textContent).toContain('First');
    expect(h.routeNativeElement!.querySelector('.loading')).toBeNull();
    expect(h.routeNativeElement!.querySelector<HTMLButtonElement>('.contact-actions > button')?.disabled).toBe(true);
    fresh.error({ status: 404 });
    h.detectChanges();
    expect(c.book()).toBeNull();
    expect(h.routeNativeElement!.textContent).not.toContain('First');
    expect(TestBed.inject(TransferState).hasKey(makeStateKey('memay-detail-book'))).toBe(false);
  });
  it('retains the same gallery during refresh and applies the new price', async () => {
    const fresh = new Subject<PublicBook>();
    const detail = vi.fn().mockReturnValueOnce(of(a)).mockReturnValueOnce(fresh);
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
      { provide: PublicApi, useValue: { detail, contact: () => of({hotlineUrl:null,groupUrl:null}) } },
    ] });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const heading = h.routeNativeElement!.querySelector('h1');
    c.refresh(); h.detectChanges();
    expect(h.routeNativeElement!.querySelector('h1')).toBe(heading);
    fresh.next({ ...a, priceMinVnd: 30000, priceMaxVnd:30000, weightG:250 }); h.detectChanges();
    expect(c.book()?.priceMinVnd).toBe(30000);
  });
  it('late refresh cannot replace a newly opened book', async () => {
    const retry = new Subject<PublicBook>(),
      next = new Subject<PublicBook>();
    const detail = vi
      .fn()
      .mockReturnValueOnce(of(a))
      .mockReturnValueOnce(retry)
      .mockReturnValueOnce(next);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: { detail, contact: () => of({ hotlineUrl: null, groupUrl: null }) },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    c.refresh();
    await h.navigateByUrl('/sach/mm-000002', BookDetail);
    next.next({ ...a, id: '2', slug: 'mm-000002', bookCode: 'MM-000002', title: 'Second' });
    retry.next(a);
    expect(c.book()?.bookCode).toBe('MM-000002');
  });
  it('hydrates the configured public site origin for metadata', () => {
    TestBed.inject(TransferState).set(
      makeStateKey<string>('memay-public-site-origin'),
      'http://127.0.0.1:4000',
    );
    TestBed.inject(PageMetadata).set('Book', 'Description', '/sach/mm-000001');
    expect(document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href).toBe(
      'http://127.0.0.1:4000/sach/mm-000001',
    );
  });
  it('renders Flash Sale banner, 3 countdown boxes, and discount badge on BookDetail when sale is active', async () => {
    const saleBook: PublicBook = {
      ...a,
      priceMinVnd: 35000,
      priceMaxVnd: 40000,
      salePriceVnd: 18000,
      saleEndsAt: '2099-12-31T23:59:59Z',
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of(saleBook),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;
    expect(el.querySelector('.detail-flash-bar')).not.toBeNull();
    expect(el.querySelectorAll('.detail-flash-bar .time-box').length).toBe(3);
    expect(el.querySelector('.pricing .discount')?.textContent?.trim()).toBe('-55%');
    expect(el.querySelector('.pricing del')?.textContent).toContain('35.000 - 40.000 đ');
  });
  it('groups one main image with thumbnails and actions, and opens contact directly', async () => {
    const media = ['FRONT', 'BACK', 'SPINE'].map((role) => ({ role, contentPath: '/' + role + '.jpg', alt: role }));
    const variants = [{ id: 'high', name: 'Độ mới cao', available: true }, { id: 'corner', name: 'Có cấn góc', available: true }];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({ ...a, media, variants }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;
    expect(el.querySelectorAll('.gallery figure').length).toBe(1);
    const thumbs = el.querySelectorAll<HTMLButtonElement>('.thumbs button');
    expect(thumbs.length).toBe(3);
    thumbs[1].click();
    h.detectChanges();
    expect(el.querySelector('.gallery figure img')?.getAttribute('src')).toBe('/BACK.jpg?size=640&format=jpg');
    expect(thumbs[1].getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.media-col .contact-actions app-wishlist-button')).not.toBeNull();
    const modal=el.querySelector('dialog')!;modal.showModal=vi.fn();
    el.querySelector<HTMLButtonElement>('.contact-actions > button')!.click();
    h.detectChanges();
    expect(modal.showModal).toHaveBeenCalledOnce();
  });
  it('uses available LOCAL variants and preserves Cloudinary sizes within the same gallery', async () => {
    const local = {
      role: 'FRONT', alt: 'Bìa', contentPath: '/front-480',
      imageVariants: [
        { url: '/front-480', size: 480, format: 'jpg' as const, width: 360, height: 480 },
        { url: '/front-1400', size: 1400, format: 'jpg' as const, width: 1050, height: 1400 },
      ],
    };
    const legacy = { role: 'BACK', alt: 'Mặt sau', contentPath: '/back' };
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
      { provide: PublicApi, useValue: {
        detail: () => of({ ...a, media: [local, legacy] }),
        contact: () => of({ hotlineUrl: null, groupUrl: null }),
      } },
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const page = h.routeNativeElement!;
    const main = () => page.querySelector('.gallery figure img');
    expect(main()?.getAttribute('src')).toBe('/front-1400');
    expect(page.querySelector('.thumbs img')?.getAttribute('src')).toBe('/front-480');
    main()?.dispatchEvent(new Event('error'));
    h.detectChanges();
    expect(page.querySelector('.media-placeholder')).not.toBeNull();
    page.querySelectorAll<HTMLButtonElement>('.thumbs button')[1].click();
    h.detectChanges();
    expect(main()?.getAttribute('src')).toBe('/back?size=640&format=jpg');
  });
  it('renders related publisher and category shelves with see-more links', async () => {
    const bookWithPub: PublicBook = { ...a, publisher: 'Kim Đồng', categoryCode: 'PICTURE_BOOK' };
    const relatedPubBook: PublicBook = { ...a, id: '2', bookCode: 'MM-000002', slug: 'mm-000002', title: 'Pub Book', publisher: 'Kim Đồng' };
    const relatedCatBook: PublicBook = { ...a, id: '3', bookCode: 'MM-000003', slug: 'mm-000003', title: 'Cat Book', publisher: 'Nhã Nam', categoryCode: 'PICTURE_BOOK' };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of(bookWithPub),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
            related: () => of({ samePublisherBooks: [relatedPubBook], sameCategoryBooks: [relatedCatBook] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;
    const dividers = el.querySelectorAll('.section-divider');
    expect(dividers.length).toBe(2);
    expect(dividers[0].textContent?.toUpperCase()).toContain('SÁCH CÙNG NHÀ XUẤT BẢN');
    expect(dividers[1].textContent?.toUpperCase()).toContain('SÁCH CÙNG THỂ LOẠI');

    const shelves = el.querySelectorAll('.related-section app-book-carousel.flat-cards');
    expect(shelves.length).toBe(2);
    expect(el.querySelector('.related-section .book-code')).toBeNull();
    expect(el.querySelector('.detail-layout')?.textContent).toContain('MM-000001');

    const seeMoreLinks = el.querySelectorAll<HTMLAnchorElement>('.see-more-wrap a');
    expect(seeMoreLinks.length).toBe(2);
    expect(seeMoreLinks[0].textContent?.trim()).toBe('Xem tất cả »');
    expect(seeMoreLinks[0].getAttribute('href')).toContain('q=Kim%20%C4%90%E1%BB%93ng');
    expect(seeMoreLinks[1].textContent?.trim()).toBe('Xem tất cả »');
    expect(seeMoreLinks[1].getAttribute('href')).toContain('category=PICTURE_BOOK');
  });
  it('shows empty shelf notice when related lists are empty and hides see-more link', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({ ...a, publisher: null }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
            related: () => of({ samePublisherBooks: [], sameCategoryBooks: [] }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;
    expect(el.textContent).toContain('Chưa có sách khác cùng nhà xuất bản.');
    expect(el.textContent).toContain('Chưa có sách khác cùng thể loại.');
    expect(el.querySelectorAll('.see-more-wrap a').length).toBe(0);
  });
  it('hides weightG on public detail, places Độ tuổi above Trình độ đọc, and shows the updated reading note', async () => {
    const metaBook: PublicBook = {
      ...a,
      weightG: 212,
      publisher: 'Twinkl',
      author: 'Jane Doe',
      binding: 'PAPERBACK',
      ageGroups: ['AGE_4_6'],
      readingLevel: 'A1',
      readingVideoUrl: 'https://example.com/video',
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of(metaBook),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;
    const dts = Array.from(el.querySelectorAll('dl dt')).map((dt) => dt.textContent?.trim());
    expect(dts).toEqual(['Nhà xuất bản', 'Tác giả', 'Độ tuổi', 'Trình độ đọc', 'Đọc tham khảo']);
    expect(el.querySelector('dl')?.textContent).not.toContain('Trọng lượng sách');
    expect(el.querySelector('dl')?.textContent).not.toContain('212 g');
    expect(el.querySelector('dl')?.textContent).toContain(
      'Độ tuổi & trình độ đọc là gợi ý tham khảo từ tiệm. Khách hàng tự kiểm tra mức độ phù hợp trước khi mua hàng.',
    );
  });
  it('renders only the book title in h1, keeps meta title with publisher/author, and places dl before description', async () => {
    const richBook: PublicBook = {
      ...a,
      title: 'Under the Bed',
      publisher: 'Walker Books',
      author: 'Michael Rosen',
      ageGroups: ['AGE_0_3', 'AGE_4_6'],
      description: 'Chuyện gì xảy ra trước giờ ngủ?',
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of(richBook),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;
    const h1 = el.querySelector('h1');
    expect(h1?.textContent?.trim()).toBe('Under the Bed');
    expect(document.title).toContain('Under the Bed | Walker Books | Michael Rosen');

    const dl = el.querySelector('dl');
    const desc = el.querySelector('.description');
    expect(dl).not.toBeNull();
    expect(desc).not.toBeNull();
    expect(dl!.compareDocumentPosition(desc!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows category breadcrumb and right-side category/binding metadata without duplicating binding in dl', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({
              ...a,
              title: 'Peppa Pig Goes Swimming',
              categoryCode: 'PICTURE_BOOK',
              binding: 'PAPERBACK',
              publisher: 'Ladybird',
            }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;

    const crumbLinks = Array.from(el.querySelectorAll('app-breadcrumb a')).map((n) => ({
      text: n.textContent?.trim(),
      href: n.getAttribute('href'),
    }));
    expect(crumbLinks).toEqual([
      { text: 'Trang chủ', href: '/' },
      { text: 'Picture book', href: '/sach?category=PICTURE_BOOK' },
    ]);
    expect(el.querySelector('app-breadcrumb li.current span')?.textContent?.trim()).toBe('Peppa Pig Goes Swimming');

    const metaGrid = el.querySelector('.detail-meta-grid')!;
    expect(metaGrid.textContent).toContain('Mã sách:');
    expect(metaGrid.textContent).toContain('Thể loại:');
    expect(metaGrid.textContent).toContain('Picture book');
    expect(metaGrid.textContent).toContain('Định dạng:');
    expect(metaGrid.textContent).toContain('Bìa mềm');
    expect(el.querySelector('dl')?.textContent).not.toContain('Kiểu bìa');

    c.accept({ ...a, categoryCode: 'BOARD_BOOK', binding: null });
    h.detectChanges();
    expect(el.querySelector('.detail-meta-grid')?.textContent).not.toContain('Định dạng:');
  });

  it('shows a clamped circular dotted lens and right-side zoom flyout only inside rendered image bounds for mouse pointers', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({ ...a, media: [{ role: 'FRONT', contentPath: '/cover.jpg', alt: 'Bìa' }] }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;
    const stage = el.querySelector('.main-media-stage') as HTMLElement;
    const img = stage.querySelector('img') as HTMLImageElement;

    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
      left: 100, top: 50, width: 300, height: 400, right: 400, bottom: 450, x: 100, y: 50, toJSON: () => ({}),
    });
    vi.spyOn(img, 'getBoundingClientRect').mockReturnValue({
      left: 100, top: 50, width: 300, height: 400, right: 400, bottom: 450, x: 100, y: 50, toJSON: () => ({}),
    });
    Object.defineProperty(img, 'naturalWidth', { value: 400, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: 800, configurable: true });

    const pointer = (type: string, clientX: number, clientY: number, pointerType = 'mouse') =>
      typeof PointerEvent !== 'undefined'
        ? new PointerEvent(type, { clientX, clientY, pointerType, pointerId: 1 })
        : Object.assign(new MouseEvent(type, { clientX, clientY }), { pointerType, pointerId: 1 });

    stage.dispatchEvent(pointer('pointermove', 80, 200, 'mouse'));
    h.detectChanges();
    expect(el.querySelector('.magnifier-loupe')).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-visible')).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-leaving')).toBeNull();

    stage.dispatchEvent(pointer('pointermove', 250, 250, 'mouse'));
    h.detectChanges();
    const loupe = el.querySelector('.magnifier-loupe') as HTMLElement;
    const flyout = el.querySelector('.magnifier-flyout.is-visible') as HTMLElement;
    expect(loupe).not.toBeNull();
    expect(loupe.style.width).toBe('150px');
    expect(loupe.style.height).toBe('150px');
    expect(loupe.querySelector('.loupe-hint')).toBeNull();
    expect(flyout).not.toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-leaving')).toBeNull();
    expect(flyout.style.width).toBe('400px');
    expect(flyout.style.height).toBe('400px');
    expect(flyout.style.backgroundSize).toBe('800px 1600px');

    stage.dispatchEvent(pointer('pointermove', 110, 60, 'mouse'));
    h.detectChanges();
    const clampedLoupe = el.querySelector('.magnifier-loupe') as HTMLElement;
    const clampedFlyout = el.querySelector('.magnifier-flyout.is-visible') as HTMLElement;
    expect(clampedLoupe.style.left).toBe('75px');
    expect(clampedLoupe.style.top).toBe('75px');
    expect(clampedFlyout.style.backgroundPosition).toBe('0px -267px');

    stage.dispatchEvent(pointer('pointermove', 250, 250, 'touch'));
    h.detectChanges();
    expect(el.querySelector('.magnifier-loupe')).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-visible')).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-leaving')).not.toBeNull();
    expect((el.querySelector('.magnifier-flyout') as HTMLElement).style.width).toBe('400px');

    stage.dispatchEvent(pointer('pointermove', 250, 250, 'mouse'));
    h.detectChanges();
    expect(el.querySelector('.magnifier-loupe')).not.toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-visible')).not.toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-leaving')).toBeNull();

    stage.dispatchEvent(pointer('pointerleave', 0, 0, 'mouse'));
    h.detectChanges();
    expect(el.querySelector('.magnifier-loupe')).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-visible')).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-leaving')).not.toBeNull();
    expect((el.querySelector('.magnifier-flyout') as HTMLElement).style.width).toBe('400px');

    c.hideLoupe(true);
    h.detectChanges();
    expect(c.loupe()).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-visible')).toBeNull();
    expect(el.querySelector('.magnifier-flyout.is-leaving')).toBeNull();
  });

  it('renders vertical scroll buttons when over 5 images and scrolls thumbs without changing main image', async () => {
    const roles = ['FRONT', 'BACK', 'SPINE', 'INSIDE_1', 'INSIDE_2', 'INSIDE_3'];
    const media = roles.map((role) => ({ role, contentPath: '/' + role + '.jpg', alt: role }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({ ...a, media }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;

    const gallery = el.querySelector<HTMLElement>('.gallery')!;
    const up = el.querySelector<HTMLButtonElement>('.thumb-nav.up');
    const down = el.querySelector<HTMLButtonElement>('.thumb-nav.down');
    const list = el.querySelector<HTMLElement>('.thumbs')!;
    expect(getComputedStyle(gallery).minWidth).toBe('0px');
    expect(up).not.toBeNull();
    expect(down).not.toBeNull();
    expect(up!.disabled).toBe(true);
    expect(down!.disabled).toBe(false);

    const scrollBySpy = vi.fn();
    list.scrollBy = scrollBySpy;
    down!.click();
    h.detectChanges();
    expect(scrollBySpy).toHaveBeenCalledWith({ top: 104, behavior: 'smooth' });
    expect(c.selectedMedia()).toBe(0);
  });

  it('opens fullscreen lightbox with zoom badge/controls, switches images, and resets zoom', async () => {
    const media = ['FRONT', 'BACK'].map((role) => ({ role, contentPath: '/' + role + '.jpg', alt: role }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({ ...a, media }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/mm-000001', BookDetail);
    const el = h.routeNativeElement!;

    expect(el.querySelector('.zoom-badge')).toBeNull();
    const stage = el.querySelector<HTMLElement>('.main-media-stage')!;
    expect(stage.getAttribute('title')).toBe('Click để xem');
    const dialog = el.querySelector<HTMLDialogElement>('dialog.lightbox-dialog')!;
    dialog.showModal = vi.fn(() => dialog.setAttribute('open', ''));
    dialog.close = vi.fn(() => {
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    });

    stage.click();
    h.detectChanges();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(c.lightboxOpen()).toBe(true);
    expect(el.querySelector('.lightbox-count')?.textContent).toContain('1 / 2');

    el.querySelector<HTMLButtonElement>('.lightbox-tools button[aria-label="Phóng to ảnh"]')!.click();
    h.detectChanges();
    expect(c.zoomScale()).toBe(1.5);
    expect(el.querySelector('.lightbox-pct')?.textContent?.trim()).toBe('150%');

    const viewport = el.querySelector<HTMLElement>('.lightbox-viewport')!;
    el.querySelector<HTMLImageElement>('.lightbox-slide[data-index="0"] .lightbox-img')!.dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true }),
    );
    h.detectChanges();
    expect(c.zoomScale()).toBe(1);

    el.querySelector<HTMLButtonElement>('.lightbox-tools button[aria-label="Phóng to ảnh"]')!.click();
    h.detectChanges();
    expect(c.zoomScale()).toBe(1.5);

    el.querySelector<HTMLButtonElement>('.lightbox-nav.next')!.click();
    h.detectChanges();
    expect(c.selectedMedia()).toBe(1);
    expect(c.zoomScale()).toBe(1);
    expect(el.querySelector('.lightbox-count')?.textContent).toContain('2 / 2');

    el.querySelector<HTMLButtonElement>('.lightbox-nav.prev')!.click();
    h.detectChanges();
    expect(c.selectedMedia()).toBe(0);

    const track = el.querySelector<HTMLElement>('.lightbox-track')!;
    const pointer = (type: string, clientX: number, clientY: number, pointerType = 'touch', buttons = 1) =>
      typeof PointerEvent !== 'undefined'
        ? new PointerEvent(type, { clientX, clientY, pointerType, pointerId: 1, button: 0, buttons, bubbles: true })
        : Object.assign(new MouseEvent(type, { clientX, clientY, button: 0, buttons, bubbles: true }), {
            pointerType,
            pointerId: 1,
          });

    viewport.dispatchEvent(pointer('pointerdown', 200, 200));
    viewport.dispatchEvent(pointer('pointermove', 300, 200));
    h.detectChanges();
    expect(track.classList.contains('is-dragging')).toBe(true);
    expect(c.swipeOffsetX()).toBe(28);
    viewport.dispatchEvent(pointer('pointerup', 300, 200));
    h.detectChanges();
    expect(c.selectedMedia()).toBe(0);
    expect(c.swipeOffsetX()).toBe(0);

    const setCap = vi.fn();
    const relCap = vi.fn();
    let captured = false;
    viewport.setPointerCapture = (id: number) => {
      captured = true;
      setCap(id);
    };
    viewport.hasPointerCapture = () => captured;
    viewport.releasePointerCapture = (id: number) => {
      captured = false;
      relCap(id);
    };

    viewport.dispatchEvent(pointer('pointerdown', 250, 200, 'mouse', 1));
    viewport.dispatchEvent(pointer('pointermove', 160, 200, 'mouse', 1));
    h.detectChanges();
    expect(setCap).toHaveBeenCalledWith(1);
    expect(c.swipeOffsetX()).toBe(-90);
    expect(track.style.transform).toContain('-90px');
    viewport.dispatchEvent(pointer('pointermove', 140, 200, 'mouse', 0));
    h.detectChanges();
    expect(relCap).toHaveBeenCalledWith(1);
    expect(c.selectedMedia()).toBe(1);
    expect(c.swipeOffsetX()).toBe(0);
    expect(track.classList.contains('is-dragging')).toBe(false);

    viewport.click();
    h.detectChanges();
    expect(c.lightboxOpen()).toBe(true);

    viewport.dispatchEvent(pointer('pointerdown', 180, 200, 'mouse', 1));
    viewport.dispatchEvent(pointer('pointermove', 210, 200, 'mouse', 1));
    h.detectChanges();
    expect(c.lightboxDragging()).toBe(true);
    window.dispatchEvent(new Event('blur'));
    h.detectChanges();
    expect(c.lightboxDragging()).toBe(false);
    expect(c.swipeOffsetX()).toBe(0);

    el.querySelector<HTMLImageElement>('.lightbox-slide[data-index="1"] .lightbox-img')!.click();
    h.detectChanges();
    expect(c.lightboxOpen()).toBe(true);

    el.querySelector<HTMLButtonElement>('.lightbox-tools button[aria-label="Phóng to ảnh"]')!.click();
    h.detectChanges();
    expect(c.zoomScale()).toBe(1.5);
    el.querySelector<HTMLElement>('.lightbox-slide[data-index="1"]')!.click();
    h.detectChanges();
    expect(c.lightboxOpen()).toBe(false);
    expect(dialog.close).toHaveBeenCalledOnce();

    stage.click();
    h.detectChanges();
    expect(c.lightboxOpen()).toBe(true);
    el.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    h.detectChanges();
    expect(c.lightboxOpen()).toBe(false);
    expect(dialog.close).toHaveBeenCalledTimes(2);
  });
});

describe('Content protection', () => {
  const setup = async () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
      { provide: PublicApi, useValue: {
        detail: () => of({ ...a, description: 'Cuốn sách kể về động vật', media: [{ role: 'FRONT', contentPath: '/cover.jpg', alt: 'Bìa sách' }] }),
        contact: () => of({ hotlineUrl: null, groupUrl: null }),
      } },
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    return h.routeNativeElement!;
  };
  const select = (from: Node, to: Node) => {
    const range = document.createRange();
    range.setStart(from, 0);
    range.setEnd(to, to.childNodes.length);
    const sel = document.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
  };
  const copy = (target: Element) => {
    const store: Record<string, string> = {};
    const ev = new Event('copy', { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'clipboardData', { value: { setData: (t: string, v: string) => { store[t] = v; }, getData: (t: string) => store[t] ?? '' } });
    target.dispatchEvent(ev);
    return { ev, text: store['text/plain'] ?? '' };
  };

  it('đổi clipboard khi vùng chọn chạm mô tả, kể cả kéo từ tên sách', async () => {
    const el = await setup();
    const h1 = el.querySelector('h1')!;
    const desc = el.querySelector('.description')!;
    select(h1, desc);
    const { ev, text } = copy(desc);
    expect(ev.defaultPrevented).toBe(true);
    expect(text.split('\n')[1]).toBe('Mô tả thuộc Mẹ Mây Books — xem tại ' + TestBed.inject(PUBLIC_SITE_ORIGIN) + '/sach/mm-000001');
    expect(text).not.toContain('động vật');
  });

  afterEach(() => document.getSelection()?.removeAllRanges());

  it('đổi clipboard khi vùng chọn bắt đầu ngoài trang sách (Ctrl+A)', async () => {
    const el = await setup();
    const outside = document.createElement('div');
    outside.textContent = 'Header';
    document.body.prepend(outside);
    try {
      select(outside, el.querySelector('.description')!);
      const { ev, text } = copy(outside);
      expect(ev.defaultPrevented).toBe(true);
      expect(text).not.toContain('động vật');
    } finally { outside.remove(); }
  });

  it('không đổi khi copy trong ô nhập dù mô tả đang được chọn', async () => {
    const el = await setup();
    const desc = el.querySelector('.description')!;
    select(desc, desc);
    const area = document.createElement('textarea');
    el.appendChild(area);
    expect(copy(area).ev.defaultPrevented).toBe(false);
  });

  it('không chặn chuột phải trên ảnh ngoài vùng bảo vệ (thẻ sách liên quan)', async () => {
    const el = await setup();
    const card = document.createElement('img');
    el.querySelector('article')!.appendChild(card);
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    card.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(false);
  });

  it('không đổi khi chỉ chọn tên sách', async () => {
    const el = await setup();
    const h1 = el.querySelector('h1')!;
    select(h1, h1);
    expect(copy(h1).ev.defaultPrevented).toBe(false);
  });

  it('chặn contextmenu và dragstart trên ảnh, không chặn ngoài ảnh', async () => {
    const el = await setup();
    const img = el.querySelector('.main-media-stage img')!;
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    img.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    const drag = new Event('dragstart', { bubbles: true, cancelable: true });
    img.dispatchEvent(drag);
    expect(drag.defaultPrevented).toBe(true);
    expect(img.getAttribute('draggable')).toBe('false');
    const outside = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    el.querySelector('.description')!.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
  });

  it('chặn F12 trên document nhưng không chặn Ctrl+C', async () => {
    await setup();
    const f12 = new KeyboardEvent('keydown', { key: 'F12', code: 'F12', bubbles: true, cancelable: true });
    document.dispatchEvent(f12);
    expect(f12.defaultPrevented).toBe(true);
    const ctrlC = new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', ctrlKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(ctrlC);
    expect(ctrlC.defaultPrevented).toBe(false);
  });

  it('renders clickable topic chips linking to /chu-de/:slug when topics are present', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'sach/:slug', component: BookDetail },
          { path: 'chu-de/:slug', component: BookDetail },
        ]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of({ ...a, topics: [{ id: '1', slug: 'the-thao', name: 'Thể thao' }] }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    h.detectChanges();
    const chip = h.routeNativeElement!.querySelector<HTMLAnchorElement>('.book-topics a.topic-chip')!;
    expect(chip).toBeTruthy();
    expect(chip.textContent?.trim()).toBe('Thể thao');
    expect(chip.getAttribute('href')).toBe('/chu-de/the-thao');
  });
});
describe('Readable book links (BOOK-URL-01)', () => {
  const readable = { ...a, urlSlug: 'first-mm-000001' };
  const setup = (response?: ResponseInit) => {
    const detail = vi.fn().mockReturnValue(of(readable));
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
      { provide: PublicApi, useValue: { detail, contact: () => of({ hotlineUrl: null, groupUrl: null }) } },
      ...(response ? [{ provide: RESPONSE_INIT, useValue: response }] : []),
    ] });
    return detail;
  };
  it('answers an old code-only link with 301 to the readable link, keeping the query', async () => {
    const response: ResponseInit = { status: 200, headers: new Headers({ 'Content-Type': 'text/html' }) };
    const detail = setup(response);
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/MM-000001?utm_source=zalo', BookDetail);
    expect(detail).toHaveBeenCalledWith('mm-000001');
    expect(response.status).toBe(301);
    expect(new Headers(response.headers).get('Location')).toBe('/sach/first-mm-000001?utm_source=zalo');
    expect(document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href).toContain('/sach/first-mm-000001');
  });
  it('serves the readable link itself without a redirect', async () => {
    const response: ResponseInit = { status: 200, headers: new Headers() };
    setup(response);
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/first-mm-000001', BookDetail);
    expect(response.status).toBe(200);
    expect(new Headers(response.headers).has('Location')).toBe(false);
  });
  it('replaces a stale title in the browser address bar', async () => {
    setup();
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/old-title-mm-000001', BookDetail);
    expect(TestBed.inject(Location).path()).toBe('/sach/first-mm-000001');
    expect(await c.verifyContact()).toContain('/sach/first-mm-000001');
  });
  it('returns 404 without calling the API when the link has no code', async () => {
    const response: ResponseInit = { status: 200, headers: new Headers() };
    const detail = setup(response);
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/khong-co-ma', BookDetail);
    expect(detail).not.toHaveBeenCalled();
    expect(c.error()).toBe(404);
    expect(response.status).toBe(404);
  });

  it('renders book detail labels, feature tags, prices and enquiry text in English when en-US is selected', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
        {
          provide: PublicApi,
          useValue: {
            detail: () =>
              of({
                ...a,
                categoryCode: 'PICTURE_BOOK',
                binding: 'PAPERBACK',
                features: [{ code: 'FLAP', label: 'Lật mở' }],
                media: [{ role: 'FRONT', contentPath: '/cover.jpg', alt: null }],
              }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const i18n = TestBed.inject(PublicI18n);
    i18n.setLang('en-US');
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/first-mm-000001', BookDetail);
    h.detectChanges();
    const el = h.routeNativeElement!;

    expect(el.querySelector('.book-features li')?.textContent?.trim()).toBe('Lift-the-Flap');
    expect(el.querySelector('.contact-actions > button')?.textContent?.trim()).toBe('Contact Shop');
    expect(el.querySelector('.price')?.textContent?.trim()).toBe('10,000 VND');
    expect(el.querySelector('figcaption')?.textContent?.trim()).toBe('Front Cover');
    expect(el.textContent).toContain('Picture Books');
    expect(el.textContent).toContain('Paperback');
    expect(await c.verifyContact()).toContain('Reference price: 10,000 VND');

    i18n.reset();
    localStorage.removeItem(UI_LANG_KEY);
  });

  it('emits safe Book and BreadcrumbList JSON-LD, marks publisher link nofollow, and cleans up on error/destroy', async () => {
    const ldBook: PublicBook = {
      ...a,
      publisher: 'Usborne',
      author: 'Unknown',
      categoryCode: 'PICTURE_BOOK',
      binding: 'HARDCOVER',
      description: 'First line\nSecond line description.',
      conditionNote: 'PRIVATE_NOTE_SENTINEL',
      priceMinVnd: 10000,
      priceMaxVnd: 20000,
      salePriceVnd: null,
      saleEndsAt: null,
      variants: [{ id: 'v1', name: 'New', available: true }],
      media: [{ role: 'FRONT', contentPath: '/cover.jpg', alt: 'Cover' }],
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'sach/:slug', component: BookDetail },
          { path: 'sach', component: BookDetail },
        ]),
        {
          provide: PublicApi,
          useValue: {
            detail: () => of(ldBook),
            related: () => of({ samePublisherBooks: [ldBook], sameCategoryBooks: [] }),
            contact: () => of({ hotlineUrl: null, groupUrl: null }),
          },
        },
      ],
    });
    const h = await RouterTestingHarness.create();
    const c = await h.navigateByUrl('/sach/first-mm-000001', BookDetail);
    h.detectChanges();

    const script = document.head.querySelector('script[data-book-ld]');
    expect(script).not.toBeNull();
    const raw = script!.textContent ?? '';
    expect(raw).not.toContain('PRIVATE_NOTE_SENTINEL');
    expect(raw).not.toContain('"availability"');
    const parsed = JSON.parse(raw);
    // Google shows a price only for a Product; `Book` keeps the author, publisher and binding valid.
    const bookNode = parsed['@graph'].find((n: { '@type': string | string[] }) => Array.isArray(n['@type']));
    expect(bookNode?.['@type']).toEqual(['Product', 'Book']);
    expect(bookNode.sku).toBe(ldBook.bookCode);
    // The shop also sells a few new books, so the page must not claim a condition.
    expect(raw).not.toContain('itemCondition');
    const crumbNode = parsed['@graph'].find(
      (n: { '@type': string }) => n['@type'] === 'BreadcrumbList',
    );
    expect(bookNode.name).toBe(ldBook.title);
    expect(bookNode.author).toBeUndefined();
    expect(bookNode.publisher).toEqual({ '@type': 'Organization', name: 'Usborne' });
    expect(bookNode.bookFormat).toBe('https://schema.org/Hardcover');
    expect(bookNode.description).toBe('First line Second line description.');
    expect(bookNode.offers).toEqual(
      expect.objectContaining({
        '@type': 'AggregateOffer',
        priceCurrency: 'VND',
        lowPrice: 10000,
        highPrice: 20000,
      }),
    );
    expect(crumbNode.itemListElement.length).toBe(3);

    const publisherLink = h.routeNativeElement!.querySelector('.related-section a[href*="q=Usborne"]');
    expect(publisherLink?.getAttribute('rel')).toBe('nofollow');

    c.accept(null, 404);
    expect(document.head.querySelector('script[data-book-ld]')).toBeNull();

    c.accept(ldBook, 0);
    expect(document.head.querySelector('script[data-book-ld]')).not.toBeNull();
    h.fixture.destroy();
    expect(document.head.querySelector('script[data-book-ld]')).toBeNull();
  });
});

describe('Combos that hold this book (COMBO §6)', () => {
  const combo = (over = {}) => ({
    code: 'CB-000001', urlSlug: 'combo-bien-xanh-cb-000001', name: 'Combo biển xanh', itemCount: 5,
    priceVnd: 350000, referenceVnd: 400000, savingVnd: 50000, cover: null, ...over,
  });
  const open = async (combos: unknown[] | undefined) => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'sach/:slug', component: BookDetail }]),
      { provide: PublicApi, useValue: {
        detail: () => of(a),
        contact: () => of({ hotlineUrl: null, groupUrl: null }),
        related: () => of({ samePublisherBooks: [], sameCategoryBooks: [], ...(combos ? { combos } : {}) }),
      } },
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/sach/mm-000001', BookDetail);
    h.detectChanges();
    return h;
  };
  it('renders no block when the book is in no combo', async () => {
    for (const combos of [[], undefined]) {
      TestBed.resetTestingModule();
      const el = (await open(combos)).routeNativeElement!;
      expect(el.querySelector('.in-combos')).toBeNull();
      expect(el.textContent).not.toContain('Sách này có trong combo');
    }
  });
  it('shows name, count, price, saving and a link for each combo, below the main info', async () => {
    const h = await open([combo(), combo({ code: 'CB-000002', urlSlug: 'combo-hai-cb-000002', name: 'Combo hai', itemCount: 3, priceVnd: 190000, referenceVnd: null, savingVnd: null })]);
    const el = h.routeNativeElement!;
    const block = el.querySelector('.in-combos')!;
    expect(block.textContent).toContain('Sách này có trong combo');
    const cards = block.querySelectorAll('app-combo-card');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('Combo biển xanh');
    expect(cards[0].textContent).toContain('5 cuốn');
    expect(cards[0].textContent).toContain('350.000');
    expect(cards[0].textContent).toContain('Tiết kiệm 50.000');
    expect(cards[1].textContent).not.toContain('Tiết kiệm');
    expect(cards[0].querySelector('a')!.getAttribute('href')).toBe('/combo-sach/combo-bien-xanh-cb-000001');
    const layout = el.querySelector('.detail-layout')!;
    expect(layout.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(block.textContent).not.toMatch(/còn hàng|hết hàng|%/i);
  });
  it('is English in en-US', async () => {
    const h = await open([combo()]);
    TestBed.inject(PublicI18n).setLang('en-US');
    h.detectChanges();
    const text = h.routeNativeElement!.querySelector('.in-combos')!.textContent!;
    expect(text).toContain('This book is in a combo');
    expect(text).toContain('5 books');
    expect(text).not.toMatch(/in stock|out of stock|%/i);
    localStorage.removeItem(UI_LANG_KEY);
  });
});
