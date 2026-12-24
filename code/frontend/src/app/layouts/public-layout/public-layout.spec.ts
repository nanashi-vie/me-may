import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicLayout } from './public-layout';
import { PublicApi } from '../../features/catalogue/public-api';
import { MetricsBeacon } from '../../core/metrics/metrics-beacon';
import { AuthService } from '../../core/auth/auth.service';
import { DeviceData } from '../../core/device-data';
import { WISHLIST_KEY, WishlistStore } from '../../features/wishlist/wishlist-store';
import { PublicI18n } from '../../core/i18n/public-i18n';
import { LiveSession } from '../../features/home/live-frame/live-session';
import { FAQ_ANCHOR_ID } from '../../features/home/home-faq/faq-content';

@Component({ template: '' })
class DummyPage {}

describe('Public theme switch', () => {
  const visit = vi.fn();
  async function setup() {
    TestBed.configureTestingModule({ providers: [
      { provide: MetricsBeacon, useValue: { visit } },
      provideRouter([]),
      { provide: PublicApi, useValue: { topics: () => of([]), taxonomy: () => of(null) } },
      { provide: AuthService, useValue: { user: signal(null) } },
    ] });
    const f = TestBed.createComponent(PublicLayout);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return { f, button: f.nativeElement.querySelector('button[role="switch"]') as HTMLButtonElement };
  }
  afterEach(() => { TestBed.resetTestingModule(); vi.restoreAllMocks(); localStorage.clear(); });

  it('links About us from desktop menu, mobile menu and footer, and marks it current', async () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: '', component: PublicLayout, children: [{ path: 've-chung-toi', component: DummyPage }, { path: '', component: DummyPage }] }]),
      { provide: PublicApi, useValue: { topics: () => of([]), taxonomy: () => of(null) } },
      { provide: AuthService, useValue: { user: signal(null) } },
    ] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/ve-chung-toi');
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('a[href="/lien-he"]')).toBeNull();
    expect(root.querySelector('#nav-collections-menu, #sidebar-collections-sub')).toBeNull();
    expect(root.textContent).not.toContain('Bộ sưu tập');
    expect(root.querySelector('.public-nav a[href="/combo-sach"]')).not.toBeNull();
    const links = [...root.querySelectorAll<HTMLAnchorElement>('a[href="/ve-chung-toi"]')];
    expect(links.length).toBe(3);
    for (const link of links) expect(link.textContent?.trim()).toBe('Về chúng tôi');
    expect(root.querySelector('.public-nav a[href="/ve-chung-toi"]')?.getAttribute('aria-current')).toBe('page');
  });

  it('links Book Combos from the desktop menu and the mobile menu and marks it current', async () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: '', component: PublicLayout, children: [{ path: 'combo-sach', component: DummyPage }, { path: 'combo-sach/:slug', component: DummyPage }, { path: '', component: DummyPage }] }]),
      { provide: PublicApi, useValue: { topics: () => of([]), taxonomy: () => of(null) } },
      { provide: AuthService, useValue: { user: signal(null) } },
    ] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/combo-sach/combo-bien-xanh-cb-000001');
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    const links = [...root.querySelectorAll<HTMLAnchorElement>('a[href="/combo-sach"]')];
    expect(links.length).toBe(2);
    for (const link of links) expect(link.textContent?.trim()).toBe('Combo sách');
    expect(root.querySelector('.public-nav a[href="/combo-sach"]')?.getAttribute('aria-current')).toBe('page');
    TestBed.inject(PublicI18n).setLang('en-US');
    harness.detectChanges();
    expect([...root.querySelectorAll<HTMLAnchorElement>('a[href="/combo-sach"]')].map((a) => a.textContent?.trim())).toEqual(['Book Combos', 'Book Combos']);
  });

  it('links the three policy pages from the footer with the keep note', async () => {
    const { f } = await setup();
    const footer = f.nativeElement.querySelector('footer') as HTMLElement;
    const nav = footer.querySelector('nav[aria-label="Chính sách"]')!;
    expect([...nav.querySelectorAll('a')].map((a) => [a.getAttribute('href'), a.textContent?.trim()])).toEqual([
      ['/chinh-sach-bao-mat', 'Chính sách bảo mật'],
      ['/dieu-khoan-su-dung', 'Điều khoản sử dụng'],
      ['/van-chuyen-doi-tra', 'Vận chuyển, keep đơn và đổi trả'],
    ]);
    expect(footer.textContent).toContain('Tiệm giữ sách sau khi xác nhận và nhận cọc qua Zalo.');
    expect(footer.textContent).not.toContain('Website không giữ sách.');
  });

  it('counts one visit after the first browser render', async () => {
    visit.mockClear();
    await setup();
    expect(visit).toHaveBeenCalledTimes(1);
  });

  it('switches public theme and persists even before the animation is ready', async () => {
    const { f, button } = await setup();
    expect(button).toBeTruthy();
    expect(button.getAttribute('aria-checked')).toBe('false');
    button.click(); f.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(f.nativeElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('memay.theme.v1')).toBe('dark');
    button.click(); f.detectChanges();
    expect(f.nativeElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('memay.theme.v1')).toBe('light');
    expect(f.nativeElement.querySelector('.header-links a[href^="/admin"]')).toBeNull();
    expect(f.nativeElement.querySelector('a[href^="/admin"]')).toBeNull();
    expect(f.nativeElement.textContent).not.toContain('Quản trị');
  });

  it('restores saved dark theme without putting theme attributes on document/admin', async () => {
    localStorage.setItem('memay.theme.v1', 'dark');
    const { f, button } = await setup();
    expect(button?.getAttribute('aria-checked')).toBe('true');
    expect(f.nativeElement.getAttribute('data-theme')).toBe('dark');
    f.destroy();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(document.body.hasAttribute('data-theme')).toBe(false);
  });

  it('goes back to the light theme as soon as the device data is cleared', async () => {
    localStorage.setItem('memay.theme.v1', 'dark');
    const { f, button } = await setup();
    expect(f.nativeElement.getAttribute('data-theme')).toBe('dark');
    TestBed.inject(DeviceData).clear();
    f.detectChanges();
    expect(f.nativeElement.getAttribute('data-theme')).toBe('light');
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(localStorage.getItem('memay.theme.v1')).toBeNull();
  });

  it('keeps the switch functional if browser storage is denied', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error('denied'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('denied'); });
    const { f, button } = await setup();
    expect(button).toBeTruthy();
    button.click(); f.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('true');
  });

  it('ignores malformed saved preferences and pointer hover never toggles theme', async () => {
    localStorage.setItem('memay.theme.v1', 'invalid');
    const { f, button } = await setup();
    expect(button).toBeTruthy();
    button.dispatchEvent(new MouseEvent('mouseenter'));
    button.dispatchEvent(new MouseEvent('pointermove'));
    f.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('false');
  });

  it('syncs theme-color meta tag to brand red and restores white on destroy', async () => {
    const meta = TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: PublicApi, useValue: { topics: () => of([]), taxonomy: () => of(null) } },
      { provide: AuthService, useValue: { user: signal(null) } },
    ] }).inject(Meta);
    const f = TestBed.createComponent(PublicLayout);
    f.detectChanges();
    expect(meta.getTag('name="theme-color"')?.content).toBe('#b32635');
    f.destroy();
    expect(meta.getTag('name="theme-color"')?.content).toBe('#ffffff');
  });

  it('renders mobile bottom nav with 4 items, wishlist badge, route active state, search focus, and hides on book detail', async () => {
    localStorage.removeItem(WISHLIST_KEY);
    TestBed.configureTestingModule({ providers: [
      provideRouter([
        {
          path: '',
          component: PublicLayout,
          children: [
            { path: '', component: DummyPage },
            { path: 'sach', component: DummyPage },
            { path: 'sach/:slug', component: DummyPage },
            { path: 'quan-tam', component: DummyPage },
            { path: 've-chung-toi', component: DummyPage },
          ],
        },
      ]),
      { provide: PublicApi, useValue: { topics: () => of([]), taxonomy: () => of(null) } },
      { provide: AuthService, useValue: { user: signal(null) } },
    ] });
    const wishlist = TestBed.inject(WishlistStore);
    wishlist.initialize();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    harness.detectChanges();

    const root = harness.routeNativeElement!;
    const nav = () => root.querySelector('.mobile-bottom-nav') as HTMLElement | null;
    expect(nav()).toBeTruthy();
    const items = () => Array.from(nav()!.querySelectorAll('.bottom-nav-item'));
    expect(items().map((i) => i.querySelector('.bottom-nav-label')?.textContent?.trim())).toEqual([
      'Trang chủ',
      'Sách mới',
      'Tìm kiếm',
      'Quan tâm',
    ]);
    expect(items()[0].classList.contains('active')).toBe(true);
    expect(nav()!.querySelector('.bottom-nav-badge')).toBeNull();

    wishlist.toggle('MM-000001');
    wishlist.toggle('MM-000002');
    harness.detectChanges();
    expect(nav()!.querySelector('.bottom-nav-badge')?.textContent?.trim()).toBe('2');

    await harness.navigateByUrl('/sach');
    harness.detectChanges();
    expect(items()[0].classList.contains('active')).toBe(false);
    expect(items()[1].classList.contains('active')).toBe(true);

    const input = root.querySelector('#site-search') as HTMLInputElement;
    const focusSpy = vi.spyOn(input, 'focus');
    const searchBtn = items()[2] as HTMLButtonElement;
    searchBtn.click();
    harness.detectChanges();
    expect(searchBtn.classList.contains('active')).toBe(true);
    expect(root.querySelector('.search-card')?.classList.contains('focused')).toBe(true);
    expect(focusSpy).toHaveBeenCalled();

    await harness.navigateByUrl('/sach/gruffalo');
    harness.detectChanges();
    expect(nav()).toBeNull();

    await harness.navigateByUrl('/quan-tam');
    harness.detectChanges();
    expect(nav()).toBeTruthy();
    expect(items()[3].classList.contains('active')).toBe(true);
  });

  it('hides Chủ đề nav when topics is empty and shows /chu-de links when topics exist', async () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: PublicApi, useValue: {
        topics: () => of([
          { id: '1', slug: 'the-thao', name: 'Thể thao', description: null, bookCount: 3, cover: null },
        ]),
        taxonomy: () => of(null),
      } },
      { provide: AuthService, useValue: { user: signal(null) } },
    ] });
    const f = TestBed.createComponent(PublicLayout);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const links = Array.from((f.nativeElement as HTMLElement).querySelectorAll('#nav-topics-menu a'))
      .map((a) => ({ text: a.textContent?.trim(), href: a.getAttribute('href') }));
    expect(links).toEqual([{ text: 'Thể thao', href: '/chu-de/the-thao' }]);
  });

  it('shows back-to-top after threshold per viewport, raises on book detail, and scrolls smoothly or auto with reduced motion', async () => {
    const originalWidth = window.innerWidth;
    const originalScrollY = window.scrollY;
    const originalMatchMedia = window.matchMedia;
    const setViewport = (width: number, scrollY: number) => {
      Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
      Object.defineProperty(window, 'scrollY', { value: scrollY, configurable: true });
      window.dispatchEvent(new Event('scroll'));
    };

    try {
      TestBed.configureTestingModule({ providers: [
        provideRouter([
          {
            path: '',
            component: PublicLayout,
            children: [
              { path: '', component: DummyPage },
              { path: 'sach/:slug', component: DummyPage },
            ],
          },
        ]),
        { provide: PublicApi, useValue: { topics: () => of([]), taxonomy: () => of(null) } },
        { provide: AuthService, useValue: { user: signal(null) } },
      ] });
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/');
      harness.detectChanges();
      const root = harness.routeNativeElement!;
      const btn = () => root.querySelector<HTMLButtonElement>('button.back-to-top')!;

      setViewport(1280, 0);
      harness.detectChanges();
      expect(btn().classList.contains('visible')).toBe(false);
      expect(btn().getAttribute('aria-hidden')).toBe('true');
      expect(btn().getAttribute('tabindex')).toBe('-1');

      setViewport(1280, 360);
      harness.detectChanges();
      expect(btn().classList.contains('visible')).toBe(false);

      setViewport(1280, 361);
      harness.detectChanges();
      expect(btn().classList.contains('visible')).toBe(true);
      expect(btn().getAttribute('aria-hidden')).toBeNull();
      expect(btn().getAttribute('tabindex')).toBe('0');

      setViewport(390, 450);
      harness.detectChanges();
      expect(btn().classList.contains('visible')).toBe(false);

      setViewport(390, 451);
      harness.detectChanges();
      expect(btn().classList.contains('visible')).toBe(true);
      expect(btn().classList.contains('above-detail-bar')).toBe(false);

      await harness.navigateByUrl('/sach/gruffalo');
      harness.detectChanges();
      expect(btn().classList.contains('above-detail-bar')).toBe(true);

      await harness.navigateByUrl('/');
      harness.detectChanges();
      expect(btn().classList.contains('above-detail-bar')).toBe(false);

      const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      let reducedMotion = false;
      Object.defineProperty(window, 'matchMedia', {
        value: vi.fn(() => ({ matches: reducedMotion }) as MediaQueryList),
        configurable: true,
        writable: true,
      });
      btn().click();
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });

      reducedMotion = true;
      btn().click();
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: originalWidth, configurable: true });
      Object.defineProperty(window, 'scrollY', { value: originalScrollY, configurable: true });
      Object.defineProperty(window, 'matchMedia', { value: originalMatchMedia, configurable: true, writable: true });
    }
  });

  it('moves back-to-top to the left while the live frame is on screen', async () => {
    const showing = signal(false);
    TestBed.overrideProvider(LiveSession, { useValue: { showing } });
    const { f } = await setup();
    const button = (f.nativeElement as HTMLElement).querySelector('button.back-to-top')!;
    expect(button.classList.contains('beside-live')).toBe(false);
    showing.set(true);
    f.detectChanges();
    expect(button.classList.contains('beside-live')).toBe(true);
    showing.set(false);
    f.detectChanges();
    expect(button.classList.contains('beside-live')).toBe(false);
  });

  it('renders single-row header with search beside logo, prefs right of wishlist, pure marquee utility bar, and drawer prefs', async () => {
    const { f } = await setup();
    const root = f.nativeElement as HTMLElement;
    expect(root.querySelector('.utility .utility-controls')).toBeNull();
    expect(root.querySelector('.utility .utility-socials')).toBeNull();
    expect(root.querySelector('.utility .utility-email')).toBeNull();
    expect(root.querySelector('.site-header .header-search-row app-search-bar')).not.toBeNull();
    expect(root.querySelector('.site-header .public-nav')).not.toBeNull();
    expect(root.querySelector('.site-header .header-right a.wishlist-link')).not.toBeNull();
    expect(root.querySelector('.site-header .header-right .desktop-prefs app-theme-switch.compact')).not.toBeNull();
    expect(root.querySelector('#mobile-sidebar .sidebar-prefs app-theme-switch.compact')).not.toBeNull();
    expect(root.querySelector('.public-nav a[href="/flash-sale"]')).toBeNull();
    expect(root.querySelector('#mobile-sidebar a[href="/flash-sale"]')).toBeNull();
    expect(root.querySelector('#mobile-sidebar a[href="/"]')).not.toBeNull();
  });

  it('smooth-scrolls to FAQ section when clicking footer FAQ link on home page', async () => {
    const section = document.createElement('section');
    section.id = FAQ_ANCHOR_ID;
    const heading = document.createElement('h2');
    heading.tabIndex = -1;
    section.appendChild(heading);
    const scrollIntoView = vi.fn();
    section.scrollIntoView = scrollIntoView;
    const focusSpy = vi.spyOn(heading, 'focus');
    document.body.appendChild(section);

    try {
      TestBed.configureTestingModule({ providers: [
        provideRouter([{ path: '', component: PublicLayout, children: [{ path: '', component: DummyPage }] }]),
        { provide: PublicApi, useValue: { topics: () => of([]), taxonomy: () => of(null) } },
        { provide: AuthService, useValue: { user: signal(null) } },
      ] });
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/');
      harness.detectChanges();
      const faqLink = harness.routeNativeElement!.querySelector<HTMLAnchorElement>(
        `footer a[href="/#${FAQ_ANCHOR_ID}"]`,
      )!;
      expect(faqLink).not.toBeNull();
      faqLink.click();
      expect(scrollIntoView).toHaveBeenCalled();
      expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    } finally {
      section.remove();
    }
  });
});
