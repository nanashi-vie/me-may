import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { Router } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { WISHLIST_KEY, WishlistStore } from './features/wishlist/wishlist-store';
import { SHOP_ADDRESS } from './features/information/shop-info';
import { UI_LANG_KEY } from './layouts/public-layout/public-layout';

describe('public shell', () => {
  it('sends the old contact address to the about page, keeping the query', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient()] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/lien-he?utm_source=zalo');
    expect(TestBed.inject(Router).url).toBe('/ve-chung-toi?utm_source=zalo');
  });

  it('offers catalogue navigation without pretending checkout exists', async () => {
    TestBed.configureTestingModule({providers: [provideRouter(routes), provideHttpClient()]});
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(harness.routeNativeElement?.textContent).toContain('Mẹ Mây');
    expect(harness.routeNativeElement?.querySelector('a[href="/sach"]')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('button[role="switch"]')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('a[href^="/admin"]')).toBeNull();
    const actions = [...harness.routeNativeElement!.querySelectorAll('a, button:not(.faq-item button)')].map((e) => e.textContent ?? '');
    expect(actions.some((t) => t.includes('Thanh toán'))).toBe(false);

    const root = harness.routeNativeElement!;
    expect(root.querySelector('.utility .utility-socials')).toBeNull();
    expect(root.querySelector('.utility .utility-email')).toBeNull();
    expect(root.querySelector('.utility-ticker-track')?.textContent).toContain(
      'Đồng giá phí vận chuyển · Đơn hàng trên 500.000đ sẽ được hỗ trợ 50%',
    );
    // One copy of the message, so it leaves completely before it comes back.
    expect(root.querySelector('.utility-ticker')?.textContent?.match(/Đồng giá phí vận chuyển/g)?.length).toBe(1);
    expect(root.querySelector('.brand small')?.textContent).toBe('Sách ngoại văn');
    expect(root.querySelector('.public-nav a[href="/"]')).toBeNull();
    expect(root.querySelector('.public-nav a[href="/flash-sale"]')).toBeNull();

    const footer = root.querySelector('.site-footer')!;
    expect(footer.textContent).toContain('HỖ TRỢ KHÁCH HÀNG');
    expect(footer.textContent).toContain('CHÍNH SÁCH');
    const supportNav = footer.querySelector('nav[aria-label="Hỗ trợ khách hàng"]')!;
    const supportLinks = Array.from(supportNav.querySelectorAll<HTMLAnchorElement>('a'));
    expect(supportLinks.map((a) => [a.getAttribute('href'), a.textContent?.trim()])).toEqual([
      ['/sach', 'Khám phá sách'],
      ['/ve-chung-toi', 'Về chúng tôi'],
      ['/#cau-hoi-thuong-gap', 'Câu hỏi thường gặp'],
      ['/quan-tam', 'Danh sách quan tâm'],
    ]);
    const policyNav = footer.querySelector('nav[aria-label="Chính sách"]')!;
    expect(Array.from(policyNav.querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual([
      '/chinh-sach-bao-mat',
      '/dieu-khoan-su-dung',
      '/van-chuyen-doi-tra',
    ]);

    expect(footer.querySelector('.footer-logo')).toBeNull();
    const cta = footer.querySelector('.footer-top a.footer-cta')!;
    expect(cta.textContent?.trim()).toBe('Khám phá sách');
    expect(cta.getAttribute('href')).toBe('/sach');

    const info = footer.querySelector('.footer-info')!;
    expect(info.textContent).toContain('LIÊN HỆ');
    expect(info.textContent).toContain(SHOP_ADDRESS);
    expect(info.querySelector('a[href="tel:0966075005"]')).not.toBeNull();
    expect(info.querySelector('a[href="tel:0703260005"]')).not.toBeNull();
    expect(info.querySelector('a[href="mailto:support@memaybooks.com"]')).not.toBeNull();
    expect(info.querySelectorAll('.footer-contact-list li').length).toBe(4);
    expect(info.textContent).toContain('Giờ trả lời: 8:30 – 20:30 mỗi ngày');
    expect(info.textContent).toContain('Tiệm giữ sách sau khi xác nhận và nhận cọc qua Zalo.');

    const bottom = footer.querySelector('.footer-bottom')!;
    expect(bottom.textContent).toContain(`© ${new Date().getFullYear()} nanashi`);
    expect(bottom.querySelector('.footer-slogan')?.textContent).toBe('Mỗi cuốn sách, một lần khám phá mới.');

    expect(footer.textContent).toContain('KẾT NỐI VỚI CHÚNG TÔI');
    expect(footer.textContent).toContain('CÁC KÊNH KHÁC');
    const fbIframe = footer.querySelector<HTMLIFrameElement>('iframe.fb-embed-iframe')!;
    expect(fbIframe).not.toBeNull();
    expect(fbIframe.getAttribute('src')).toContain('https://www.facebook.com/plugins/page.php');
    expect(fbIframe.getAttribute('src')).toContain('sachngoaivanmemay');
    expect(fbIframe.getAttribute('loading')).toBe('lazy');
    const fbCard = footer.querySelector<HTMLAnchorElement>('a.fb-page-card')!;
    expect(fbCard).not.toBeNull();
    expect(fbCard.href).toBe('https://www.facebook.com/sachngoaivanmemay/');
    expect(fbCard.textContent).toContain('Sách Ngoại Văn Mẹ Mây');
    expect(fbCard.textContent).toContain('Theo dõi trên Facebook ↗');
    expect(fbCard.querySelector('img.fb-page-avatar')?.getAttribute('src')).toBe(
      '/favicon/web-app-manifest-192x192.png',
    );
    const footerSocials = Array.from(footer.querySelectorAll<HTMLAnchorElement>('.footer-socials a.social-box')).map(
      (a) => a.href,
    );
    expect(footerSocials).toEqual([
      'https://www.threads.com/@sachngoaivanmemay',
      'https://www.tiktok.com/@andamdaily',
    ]);
    expect(root.querySelector('symbol#icon-facebook')).not.toBeNull();
    expect(root.querySelector('symbol#icon-threads')).not.toBeNull();
    expect(root.querySelector('symbol#icon-tiktok')).not.toBeNull();
  });

  it('clears the 404 noindex directive when returning to a valid public page', async () => {
    TestBed.configureTestingModule({providers: [provideRouter(routes), provideHttpClient()]});
    const harness = await RouterTestingHarness.create();
    const meta = TestBed.inject(Meta);
    await harness.navigateByUrl('/missing');
    expect(meta.getTag('name="robots"')?.content).toBe('noindex');
    await harness.navigateByUrl('/');
    expect(meta.getTag('name="robots"')).toBeNull();
  });

  it('updates nav active state, supports keyboard/Escape dropdown, and closes sidebar on route change', async () => {
    TestBed.configureTestingModule({providers: [provideRouter(routes), provideHttpClient()]});
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    const root = harness.routeNativeElement!;
    const booksLink = root.querySelector('.nav-dropdown-trigger > a[href="/sach"]') as HTMLAnchorElement;
    const booksDropdown = booksLink.closest('.nav-dropdown') as HTMLElement;
    const booksMenu = root.querySelector('#nav-books-menu') as HTMLElement;
    expect(root.querySelector('.public-nav > a[href="/"]')).toBeNull();
    expect(root.querySelector('.public-nav a[href="/flash-sale"]')).toBeNull();
    expect(booksLink.classList.contains('active')).toBe(false);
    expect(booksMenu.hidden).toBe(true);

    // Focus opens dropdown; Escape closes and returns focus to trigger
    booksDropdown.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    harness.detectChanges();
    expect(booksMenu.hidden).toBe(false);
    expect(booksLink.getAttribute('aria-expanded')).toBe('true');
    expect(booksMenu.querySelectorAll('a').length).toBe(10);

    booksDropdown.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    harness.detectChanges();
    expect(booksMenu.hidden).toBe(true);
    expect(booksLink.getAttribute('aria-expanded')).toBe('false');

    // Open mobile sidebar and verify route change closes it and syncs search q
    const menuToggle = root.querySelector('.menu-toggle') as HTMLButtonElement;
    menuToggle.click();
    harness.detectChanges();
    expect(menuToggle.getAttribute('aria-expanded')).toBe('true');

    await harness.navigateByUrl('/sach?category=PICTURE_BOOK&q=gruffalo');
    harness.detectChanges();
    expect(menuToggle.getAttribute('aria-expanded')).toBe('false');
    expect(booksLink.classList.contains('active')).toBe(true);
    const searchInput = root.querySelector('#site-search') as HTMLInputElement;
    expect(searchInput.placeholder).toBe('Bạn đang tìm…');
    expect(searchInput.value).toBe('gruffalo');
  });

  it('renders wishlist header icon without contact CTA and shows badge only when non-empty', async () => {
    localStorage.removeItem(WISHLIST_KEY);
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient()] });
    const wishlist = TestBed.inject(WishlistStore);
    wishlist.initialize();

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    harness.detectChanges();
    const root = harness.routeNativeElement!;

    expect(root.querySelector('.public-nav a[href="/ve-chung-toi"]')).not.toBeNull();

    const wishlistLink = root.querySelector<HTMLAnchorElement>('.site-header a.wishlist-link')!;
    expect(wishlistLink).not.toBeNull();
    expect(wishlistLink.getAttribute('href')).toBe('/quan-tam');
    expect(wishlistLink.getAttribute('aria-label')).toContain('Danh sách quan tâm');
    expect(wishlistLink.querySelector('.wishlist-icon-wrap svg use')?.getAttribute('href')).toBe(
      '#icon-wishlist-heart',
    );
    expect(wishlistLink.querySelector('.wl-label')).toBeNull();
    expect(wishlistLink.querySelector('.wishlist-count')).toBeNull();
    expect(wishlistLink.classList.contains('active')).toBe(false);

    wishlist.toggle('MM-000001');
    wishlist.toggle('MM-000002');
    harness.detectChanges();
    expect(wishlistLink.querySelector('.wishlist-icon-wrap .wishlist-count')?.textContent?.trim()).toBe('2');

    await harness.navigateByUrl('/quan-tam');
    harness.detectChanges();
    expect(wishlistLink.classList.contains('active')).toBe(true);
    expect(wishlistLink.getAttribute('aria-current')).toBe('page');
    localStorage.removeItem(WISHLIST_KEY);
  });

  it('renders language after the theme switch in the utility bar and toggles dropdown options', async () => {
    localStorage.removeItem(UI_LANG_KEY);
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient()] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    harness.detectChanges();
    const root = harness.routeNativeElement!;

    const headerRight = Array.from(root.querySelector('.header-right')!.children);
    expect(headerRight.length).toBe(2);
    expect(headerRight[0].classList.contains('wishlist-link')).toBe(true);
    expect(headerRight[1].classList.contains('desktop-prefs')).toBe(true);
    const desktopPrefs = Array.from(headerRight[1].children);
    expect(desktopPrefs[0].tagName.toLowerCase()).toBe('app-theme-switch');
    expect(desktopPrefs[0].classList.contains('compact')).toBe(true);
    expect(desktopPrefs[1].classList.contains('lang-switcher')).toBe(true);
    expect(root.querySelector('#mobile-sidebar .sidebar-prefs app-theme-switch.compact')).not.toBeNull();
    const drawerLangBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('#mobile-sidebar .sidebar-lang-btn'));
    expect(drawerLangBtns.length).toBe(2);

    const trigger = root.querySelector<HTMLButtonElement>('.lang-trigger')!;
    expect(trigger).not.toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent?.trim()).toBe('');
    expect(trigger.querySelector('use')?.getAttribute('href')).toBe('#flag-vi');
    expect(root.querySelector('#lang-menu')).toBeNull();

    trigger.click();
    harness.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const options = Array.from(root.querySelectorAll<HTMLButtonElement>('#lang-menu .lang-option'));
    expect(options.length).toBe(2);
    expect(options[0].textContent).toContain('Tiếng Việt');
    expect(options[0].querySelector('use')?.getAttribute('href')).toBe('#flag-vi');
    expect(options[1].textContent).toContain('English (US)');
    expect(options[1].querySelector('use')?.getAttribute('href')).toBe('#flag-en-us');

    options[1].click();
    harness.detectChanges();
    expect(root.querySelector('#lang-menu')).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.querySelector('use')?.getAttribute('href')).toBe('#flag-en-us');
    expect(localStorage.getItem(UI_LANG_KEY)).toBe('en-US');
    expect(document.documentElement.lang).toBe('en');
    expect(root.querySelector('.public-nav a[routerLink="/sach"]')?.textContent?.trim()).toBe('All Books');
    expect(root.querySelector('.public-nav a[routerLink="/ve-chung-toi"]')?.textContent?.trim()).toBe('About Us');
    expect(root.querySelector('#mobile-sidebar a[routerLink="/"]')?.textContent?.trim()).toBe('Home');
    expect(root.querySelector('.footer-heading')?.textContent?.trim()).toBe('CUSTOMER SUPPORT');
    expect(root.querySelector('.footer-info')?.textContent).toContain('Dong Hoa Ward, Ho Chi Minh City');
    expect(root.querySelector('.brand small')?.textContent).toBe('Foreign Books');
    expect(root.querySelector('.footer-cta')?.textContent?.trim()).toBe('Explore Books');
    expect(root.querySelector('.footer-bottom')?.textContent).toContain('Every book, a new discovery.');

    // Escape closes opened menu
    trigger.click();
    harness.detectChanges();
    expect(root.querySelector('#lang-menu')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    harness.detectChanges();
    expect(root.querySelector('#lang-menu')).toBeNull();

    // Switching back to Tiếng Việt via drawer button updates DOM and <html lang="vi"> immediately
    drawerLangBtns[0].click();
    harness.detectChanges();
    expect(document.documentElement.lang).toBe('vi');
    expect(root.querySelector('#mobile-sidebar a[routerLink="/"]')?.textContent?.trim()).toBe('Trang chủ');
    expect(root.querySelector('.public-nav a[routerLink="/sach"]')?.textContent?.trim()).toBe('Tất cả sách');

    localStorage.removeItem(UI_LANG_KEY);
  });
});

describe('retired collection routes (COMBO §8)', () => {
  it('sends old public collection links to /combo-sach', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient()] });
    const harness = await RouterTestingHarness.create();
    for (const url of ['/bo-suu-tap', '/bo-suu-tap/mua-he?x=1']) {
      await harness.navigateByUrl(url);
      expect(TestBed.inject(Router).url).toBe('/combo-sach');
    }
  });
  it('sends /admin/bo-suu-tap to /admin/combo', () => {
    const admin = routes.find((r) => r.path === 'admin')!;
    const old = admin.children!.filter((r) => r.path === 'bo-suu-tap');
    expect(old).toEqual([{ path: 'bo-suu-tap', pathMatch: 'full', redirectTo: 'combo' }]);
    expect(admin.children!.some((r) => r.path === 'combo')).toBe(true);
  });
});
