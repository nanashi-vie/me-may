import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { RouterTestingHarness } from '@angular/router/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminLayout, groupOf } from './admin-layout';
import { AuthService, CurrentAdmin } from '../../core/auth/auth.service';
import { LiveApi } from '../../features/admin/live/live-api';
import { AdminLive } from '../../features/admin/live/live-models';
import { QuickNoteApi } from '../../features/admin/quick-notes/quick-note-api';

const NOT_LIVE: AdminLive = {
  live: false, serverNow: new Date().toISOString(), startsAt: null, endsAt: null, canExtend: false, clipId: null, clips: [],
  tiktok: 'UNKNOWN', autoStoppedAt: null,
};
const liveApi = () => ({ provide: LiveApi, useValue: { state: vi.fn(() => of(NOT_LIVE)) } });

describe('AdminLayout', () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });
  function setup(user: CurrentAdmin | null = { id: 1, email: 'owner@memay.vn', role: 'OWNER' }, notes: unknown[] = []) {
    const userSignal = signal<CurrentAdmin | null>(user);
    const logoutMock = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: QuickNoteApi, useValue: { list: () => of({ serverTime: new Date().toISOString(), items: notes }) } },
        liveApi(),
        {
          provide: AuthService,
          useValue: {
            user: userSignal,
            logout: logoutMock,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, logoutMock, userSignal };
  }

  it('puts a word still being composed into the form of a page inside it', async () => {
    @Component({ imports: [FormsModule], template: '<input name="title" [(ngModel)]="title" />' })
    class Typing { title = ''; }
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'admin', component: AdminLayout, children: [{ path: '', component: Typing }] }]),
      { provide: QuickNoteApi, useValue: { list: () => of({ serverTime: new Date().toISOString(), items: [] }) } },
      liveApi(),
      { provide: AuthService, useValue: { user: signal(null) } },
    ] });
    const harness = await RouterTestingHarness.create('/admin');
    const input = harness.routeNativeElement!.querySelector('input[name="title"]') as HTMLInputElement;
    input.dispatchEvent(new Event('compositionstart'));
    input.value = 'Gấu';
    input.dispatchEvent(new Event('input'));
    expect(harness.routeDebugElement!.query(By.directive(Typing)).componentInstance.title).toBe('Gấu');
  });

  const phone = () =>
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));

  it('keeps the live button through page changes', async () => {
    @Component({ template: 'A' })
    class PageA {}
    @Component({ template: 'B' })
    class PageB {}
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'admin', component: AdminLayout, children: [
        { path: 'a', component: PageA }, { path: 'b', component: PageB },
      ] }]),
      { provide: QuickNoteApi, useValue: { list: () => of({ serverTime: new Date().toISOString(), items: [] }) } },
      liveApi(),
      { provide: AuthService, useValue: { user: signal({ id: 1, email: 'owner@memay.vn', role: 'OWNER' }) } },
    ] });
    const harness = await RouterTestingHarness.create('/admin/a');
    const layout = harness.fixture.nativeElement as HTMLElement;
    const button = layout.querySelector('app-live-control button');
    expect(button!.textContent).toContain('Bắt đầu live');
    await harness.navigateByUrl('/admin/b');
    expect(layout.querySelector('main')!.textContent).toContain('B');
    expect(layout.querySelector('app-live-control button')).toBe(button);
    expect(TestBed.inject(LiveApi).state).toHaveBeenCalledTimes(1);
  });

  it('puts it under the logo on desktop and before the sidebar on phones', () => {
    const desktop = setup().fixture.nativeElement as HTMLElement;
    expect(desktop.querySelectorAll('app-live-control')).toHaveLength(1);
    expect(desktop.querySelector('.sidebar-header')!.nextElementSibling!.tagName).toBe('APP-LIVE-CONTROL');
    expect(desktop.querySelector('app-live-control')!.nextElementSibling!.className).toBe('sidebar-nav');
    const toasts = (el: HTMLElement) => (el.querySelector('app-toast-host') as HTMLElement).style.getPropertyValue('--toast-top');
    expect(toasts(desktop)).toBe('');

    TestBed.resetTestingModule();
    phone();
    const small = setup().fixture.nativeElement as HTMLElement;
    expect(small.querySelectorAll('app-live-control')).toHaveLength(1);
    expect(small.querySelector('.phone-bar app-live-control')).not.toBeNull();
    expect(small.firstElementChild!.className).toBe('phone-bar');
    expect(toasts(small)).toBe('4.25rem');
  });

  it('hides it from staff', () => {
    const staff: CurrentAdmin = { id: 2, email: 'staff@memay.vn', role: 'STAFF' };
    expect(setup(staff).fixture.nativeElement.querySelector('app-live-control')).toBeNull();
    expect(TestBed.inject(LiveApi).state).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    phone();
    const small = setup(staff).fixture.nativeElement as HTMLElement;
    expect(small.querySelector('app-live-control')).toBeNull();
    expect((small.querySelector('app-toast-host') as HTMLElement).style.getPropertyValue('--toast-top')).toBe('4.25rem');
  });

  describe('the menu on a phone', () => {
    function small(notes: unknown[] = []) {
      phone();
      const { fixture } = setup(undefined, notes);
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      document.body.append(fixture.nativeElement);
      const el = fixture.nativeElement as HTMLElement;
      const menu = el.querySelector<HTMLElement>('.admin-sidebar')!;
      const button = el.querySelector<HTMLButtonElement>('.phone-bar .menu-button')!;
      const act = (what: () => void) => { what(); fixture.detectChanges(); };
      act(() => button.click());
      return { fixture, el, menu, button, act, open: () => menu.classList.contains('open') };
    }

    it('stays closed until its button is pressed, then holds the focus', () => {
      phone();
      const closed = setup().fixture.nativeElement as HTMLElement;
      expect(closed.querySelector('.admin-sidebar')!.classList.contains('open')).toBe(false);
      expect(closed.querySelector('.menu-button')!.getAttribute('aria-expanded')).toBe('false');
      TestBed.resetTestingModule();

      const { el, menu, button, open } = small();
      expect(open()).toBe(true);
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(menu.contains(document.activeElement)).toBe(true);
      expect(el.querySelector<HTMLElement>('.admin-main-wrap')!.inert).toBe(true);
    });

    it.each(['the close button', 'the page behind it', 'Escape'])('closes with %s and gives the focus back', (how) => {
      const { el, menu, button, act, open } = small();
      act(() => {
        if (how === 'Escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        else if (how === 'the close button') menu.querySelector<HTMLButtonElement>('[aria-label="Đóng menu"]')!.click();
        else el.querySelector<HTMLElement>('.menu-backdrop')!.click();
      });
      expect(open()).toBe(false);
      expect(el.querySelector('.menu-backdrop')).toBeNull();
      expect(el.querySelector<HTMLElement>('.admin-main-wrap')!.inert).toBe(false);
      expect(document.activeElement).toBe(button);
    });

    it('leaves Escape to a dialog that is open over it', () => {
      const { menu, act, open } = small();
      const dialog = menu.appendChild(document.createElement('dialog'));
      dialog.setAttribute('open', '');
      act(() => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
      expect(open()).toBe(true);
    });

    it('marks its button while a note inside is unseen', () => {
      expect(small().button.getAttribute('aria-label')).toBe('Mở menu');
      TestBed.resetTestingModule();
      const now = Date.now();
      const at = (ms: number) => new Date(now + ms).toISOString();
      const { button } = small([{
        id: '1', text: 'Gọi khách', mention: null, expiresAt: at(3_600_000), contentUpdatedAt: at(-1000), version: 1,
      }]);
      expect(button.getAttribute('aria-label')).toBe('Mở menu, có ghi chú chưa xem');
      expect(button.querySelector('.menu-dot')).not.toBeNull();
    });

    it('closes when a page is chosen, not when a group is folded', () => {
      const { menu, act, open } = small();
      act(() => menu.querySelector<HTMLButtonElement>('.nav-group-btn')!.click());
      expect(open()).toBe(true);
      act(() => menu.querySelector<HTMLAnchorElement>('a[href="/admin/customers"]')!.click());
      expect(open()).toBe(false);
    });
  });

  it('puts the quick notes under Thùng rác', () => {
    const { fixture } = setup();
    const nav = fixture.nativeElement.querySelector('.sidebar-nav') as HTMLElement;
    expect(nav.lastElementChild!.tagName).toBe('APP-QUICK-NOTES');
    expect(nav.lastElementChild!.previousElementSibling!.getAttribute('href')).toBe('/admin/thung-rac');
    expect(nav.lastElementChild!.textContent).toContain('Ghi chú');
  });

  it('a press takes the name of an icon away, so it does not cover what opens', () => {
    localStorage.setItem('memay.admin-sidebar.v1', 'rail');
    const { fixture, component } = setup();
    const icon = fixture.nativeElement.querySelector('.notes-rail') as HTMLElement;
    icon.dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(component.tip()?.text).toBe('Ghi chú');
    icon.click();
    expect(component.tip()).toBeNull();
  });

  it('stops reading notes when it is left', () => {
    vi.useFakeTimers();
    try {
      const { fixture } = setup();
      const read = vi.spyOn(TestBed.inject(QuickNoteApi), 'list');
      vi.advanceTimersByTime(60_000);
      expect(read).toHaveBeenCalledTimes(1);
      fixture.destroy();
      vi.advanceTimersByTime(300_000);
      expect(read).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders modern admin sidebar with brand, nav items and account footer for OWNER', () => {
    const { fixture } = setup({ id: 1, email: 'owner@memay.vn', role: 'OWNER' });
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Mẹ Mây');
    expect(text).toContain('Trang quản trị');
    expect(text).toContain('Tổng quan');
    expect(fixture.nativeElement.querySelector('a[href="/admin/customers"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/admin/orders"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/admin/thung-rac"]')).not.toBeNull();
    expect(text).toContain('Quản lý sách');
    expect(text).toContain('Sách');
    expect(text).not.toContain('Bộ sưu tập');
    expect(fixture.nativeElement.querySelector('a[href="/admin/combo"]')).not.toBeNull();
    expect(text).toContain('Flash sale');
    for (const path of ['nhan-vien', 'cham-cong/lich', 'cham-cong/bao-cao']) {
      expect(fixture.nativeElement.querySelector(`a[href="/admin/${path}"]`)).not.toBeNull();
    }
    const group = fixture.nativeElement.querySelector('#employee-submenu');
    expect(group?.textContent).toContain('Hồ sơ nhân viên');
    expect(group?.textContent).toContain('Lịch làm việc');
    expect(group?.textContent).toContain('Bảng công');
    expect(fixture.nativeElement.querySelector('a[href="/admin/cham-cong"]')).toBeNull();
    const site = fixture.nativeElement.querySelector('.sidebar-footer a[href="/"]') as HTMLAnchorElement;
    expect(site.getAttribute('aria-label')).toBe('Xem website');
    expect(site.title).toBe('Xem website');
    expect(site.target).toBe('_blank');
    expect(fixture.nativeElement.querySelector('a[href="/admin/sach-noi-bat"]').textContent.trim()).toBe('Sách nổi bật');
    expect(text).toContain('owner@memay.vn');
    expect(text).toContain('OWNER');

    const svgIcons = fixture.nativeElement.querySelectorAll('.nav-icon svg');
    expect(svgIcons.length).toBe(7);
    const withIcon = (label: string) =>
      Array.from(fixture.nativeElement.querySelectorAll('.nav-item') as NodeListOf<HTMLElement>).find((i) =>
        i.textContent?.includes(label),
      )?.querySelector('.nav-icon svg');
    for (const label of ['Trang chủ web', 'Khách hàng', 'Đơn hàng', 'Nhân viên']) expect(withIcon(label), label).toBeTruthy();
    for (const [label, viewBox] of [
      ['Tổng quan', '0 0 462.8 462.8'],
      ['Quản lý sách', '0 0 512 512'],
      ['Trang chủ web', '0 0 24 24'],
      ['Khách hàng', '0 0 512 512'],
      ['Đơn hàng', '0 0 32 32'],
      ['Nhân viên', '0 0 512 512'],
    ] as const) {
      const icon = withIcon(label);
      expect(icon?.getAttribute('viewBox'), label).toBe(viewBox);
      expect(icon?.getAttribute('fill'), label).toBe('currentColor');
    }
    expect(fixture.nativeElement.querySelectorAll('.sidebar-divider').length).toBe(1);
    // Only the menu scrolls; the logo, the live button and the account stay.
    expect([...fixture.nativeElement.querySelector('.admin-sidebar').children].map((e: Element) => e.className || e.tagName)).toEqual([
      'sidebar-header', 'APP-LIVE-CONTROL', 'sidebar-nav', 'sidebar-footer',
    ]);

    const chevron = fixture.nativeElement.querySelector('.nav-chevron svg');
    expect(chevron).toBeTruthy();

    const logo = fixture.nativeElement.querySelector('.brand-logo') as HTMLImageElement | null;
    expect(logo?.getAttribute('src')).toContain('favicon/logo-192.webp');

    const avatar = fixture.nativeElement.querySelector('.account-avatar');
    expect(avatar?.textContent?.trim()).toBe('O');
  });

  it('keeps Nhân viên submenu collapsed by default and toggles on click', () => {
    const { fixture, component } = setup();
    expect(component.groupOpen('employees')).toBe(false);

    const buttons = fixture.nativeElement.querySelectorAll('.nav-group-btn') as NodeListOf<HTMLButtonElement>;
    const employeeToggle = buttons[2];
    const submenu = fixture.nativeElement.querySelector('#employee-submenu');
    expect(employeeToggle.getAttribute('aria-expanded')).toBe('false');
    expect(submenu.classList.contains('collapsed')).toBe(true);

    employeeToggle.click();
    fixture.detectChanges();

    expect(component.groupOpen('employees')).toBe(true);
    expect(employeeToggle.getAttribute('aria-expanded')).toBe('true');
    expect(submenu.classList.contains('collapsed')).toBe(false);
    // One group at a time.
    expect(component.groupOpen('books')).toBe(false);
    buttons[0].click();
    fixture.detectChanges();
    expect(component.groupOpen('books')).toBe(true);
    expect(submenu.classList.contains('collapsed')).toBe(true);
  });

  it('groups what the home page shows, for OWNER only', () => {
    const { fixture, userSignal } = setup();
    const nav = fixture.nativeElement.querySelector('.sidebar-nav') as HTMLElement;
    const main = () => Array.from(nav.querySelectorAll('.nav-item .nav-text')).map((n) => n.textContent!.trim());
    const links = (id: string) => Array.from(nav.querySelectorAll(`#${id} a`)).map((a) => a.getAttribute('href'));
    expect(main()).toEqual(['Tổng quan', 'Quản lý sách', 'Trang chủ web', 'Khách hàng', 'Đơn hàng', 'Nhân viên', 'Thùng rác']);
    expect(links('home-page-submenu')).toEqual(['/admin/sach-noi-bat', '/admin/flash-sale', '/admin/livestream', '/admin/feedback']);
    expect(links('book-management-submenu')).toEqual(['/admin/sach', '/admin/chu-de', '/admin/combo']);
    expect(nav.querySelector('a[href="/admin/feedback"]')!.textContent!.trim()).toBe('Feedback khách');
    userSignal.set({ id: 2, email: 'staff@memay.vn', role: 'STAFF' });
    fixture.detectChanges();
    expect(nav.querySelector('#home-page-submenu')).toBeNull();
    expect(main()).toEqual(['Tổng quan', 'Quản lý sách', 'Khách hàng']);
    expect(links('book-management-submenu')).toEqual(['/admin/sach', '/admin/chu-de', '/admin/combo']);
  });

  it.each([
    ['/admin/sach-noi-bat', 'home'], ['/admin/flash-sale', 'home'], ['/admin/livestream', 'home'], ['/admin/feedback?x=1', 'home'],
    ['/admin/sach', 'books'], ['/admin/sach/12', 'books'], ['/admin/chu-de', 'books'], ['/admin/combo/moi', 'books'],
    ['/admin/nhan-vien/3/cham-cong', 'employees'], ['/admin/cham-cong/lich', 'employees'],
    ['/admin/orders', null], ['/admin', null], ['/', null],
  ])('%s belongs to %s', (url, group) => expect(groupOf(url)).toBe(group));

  it('unfolds the group of the page that opens', async () => {
    @Component({ template: '' })
    class Page {}
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'admin', component: AdminLayout, children: [{ path: '**', component: Page }] }]),
      { provide: QuickNoteApi, useValue: { list: () => of({ serverTime: new Date().toISOString(), items: [] }) } },
      liveApi(),
      { provide: AuthService, useValue: { user: signal({ id: 1, email: 'owner@memay.vn', role: 'OWNER' }) } },
    ] });
    const harness = await RouterTestingHarness.create('/admin/feedback');
    const layout = harness.routeDebugElement!.componentInstance as AdminLayout;
    const open = () => (['books', 'home', 'employees'] as const).filter((group) => layout.groupOpen(group));
    expect(open()).toEqual(['home']);
    await harness.navigateByUrl('/admin/sach/12');
    expect(open()).toEqual(['books']);
    await harness.navigateByUrl('/admin/sach-noi-bat');
    expect(open()).toEqual(['home']);
    // A page of no group leaves the menu as it is, also when the owner folded it.
    await harness.navigateByUrl('/admin/orders');
    expect(open()).toEqual(['home']);
    layout.toggleGroup('home');
    await harness.navigateByUrl('/admin/customers');
    expect(open()).toEqual([]);
  });

  it('toggles book management accordion on button click', () => {
    const { fixture, component } = setup();
    expect(component.groupOpen('books')).toBe(true);

    const toggleBtn = fixture.nativeElement.querySelector('.nav-group-btn') as HTMLButtonElement;
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');

    const submenu = fixture.nativeElement.querySelector('#book-management-submenu');
    expect(submenu.classList.contains('collapsed')).toBe(false);

    toggleBtn.click();
    fixture.detectChanges();

    expect(component.groupOpen('books')).toBe(false);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(submenu.classList.contains('collapsed')).toBe(true);

    toggleBtn.click();
    fixture.detectChanges();

    expect(component.groupOpen('books')).toBe(true);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(submenu.classList.contains('collapsed')).toBe(false);
  });

  describe('collapsed to icons', () => {
    const rail = () => {
      localStorage.setItem('memay.admin-sidebar.v1', 'rail');
      const t = setup();
      const el = t.fixture.nativeElement as HTMLElement;
      const books = el.querySelector('.nav-group-btn') as HTMLButtonElement;
      const menu = el.querySelector('#book-management-submenu')!;
      const open = () => { t.fixture.detectChanges(); return !menu.classList.contains('collapsed'); };
      return { ...t, el, books, menu, open };
    };
    const mouse = (type: string) => Object.assign(new Event(type), { pointerType: 'mouse' });

    it('collapses from the button and remembers it', () => {
      const { fixture } = setup();
      const el = fixture.nativeElement as HTMLElement;
      const button = el.querySelector('.sidebar-toggle') as HTMLButtonElement;
      expect(button.getAttribute('aria-label')).toBe('Thu gọn sidebar');
      button.click();
      fixture.detectChanges();
      expect(el.querySelector('.admin-shell')!.classList.contains('rail')).toBe(true);
      expect(button.getAttribute('aria-label')).toBe('Mở sidebar');
      expect(localStorage.getItem('memay.admin-sidebar.v1')).toBe('rail');
      // The names stay for screen readers.
      expect(el.querySelector('a[href="/admin/orders"]')!.textContent).toContain('Đơn hàng');
    });

    it('opens a submenu by click, closes it by Escape, a press outside or choosing', () => {
      const { el, books, menu, open } = rail();
      expect(open()).toBe(false);
      books.click();
      expect(open()).toBe(true);
      expect(menu.querySelector('.flyout-title')!.textContent).toBe('Quản lý sách');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(open()).toBe(false);
      books.click();
      expect(open()).toBe(true);
      el.querySelector('.admin-main-wrap')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(open()).toBe(false);
      books.click();
      expect(open()).toBe(true);
      menu.dispatchEvent(new Event('click'));
      expect(open()).toBe(false);
    });

    it('opens the home flyout beside the rail', () => {
      const { fixture, el } = rail();
      document.body.append(el);
      const button = el.querySelector<HTMLButtonElement>('[aria-controls="home-page-submenu"]')!;
      const menu = el.querySelector('#home-page-submenu')!;
      const open = () => { fixture.detectChanges(); return !menu.classList.contains('collapsed'); };
      button.click();
      expect(open()).toBe(true);
      expect(menu.querySelector('.flyout-title')!.textContent).toBe('Trang chủ web');
      expect(el.querySelector('#book-management-submenu')!.classList.contains('collapsed')).toBe(true);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(open()).toBe(false);
      expect(document.activeElement).toBe(button);
      el.remove();
    });

    it('follows the mouse, but a click keeps the submenu open', () => {
      vi.useFakeTimers();
      try {
        const { books, open } = rail();
        const group = books.parentElement!;
        group.dispatchEvent(mouse('pointerenter'));
        expect(open()).toBe(true);
        group.dispatchEvent(mouse('pointerleave'));
        vi.advanceTimersByTime(200);
        expect(open()).toBe(false);
        group.dispatchEvent(mouse('pointerenter'));
        books.click();
        group.dispatchEvent(mouse('pointerleave'));
        vi.advanceTimersByTime(200);
        expect(open()).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('names an icon on hover', () => {
      const { fixture, el } = rail();
      el.querySelector('a[href="/admin/orders"] .nav-icon')!.dispatchEvent(new Event('pointerover', { bubbles: true }));
      fixture.detectChanges();
      expect(el.querySelector('.sidebar-tip')!.textContent).toBe('Đơn hàng');
    });
  });

  it('hides OWNER-only links (Flash sale) when signed in as STAFF', () => {
    const { fixture } = setup({ id: 2, email: 'staff@memay.vn', role: 'STAFF' });
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Tổng quan');
    expect(text).toContain('Quản lý sách');
    expect(text).toContain('Sách');
    expect(text).not.toContain('Flash sale');
    expect(fixture.nativeElement.querySelector('a[href="/admin/orders"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/admin/livestream"]')).toBeNull();
    expect(text).toContain('staff@memay.vn');
    expect(fixture.nativeElement.querySelector('a[href="/admin/cham-cong"]')).toBeNull();
    expect(text).toContain('STAFF');
  });

  it('invokes auth.logout and navigates to login on logout click', () => {
    const { fixture, logoutMock } = setup();
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const btn = fixture.nativeElement.querySelector('.logout-button') as HTMLButtonElement;
    btn.click();

    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith('/admin/dang-nhap');
  });

  it('displays error message if logout fails', () => {
    const userSignal = signal<CurrentAdmin | null>({ id: 1, email: 'owner@memay.vn', role: 'OWNER' });
    const logoutMock = vi.fn(() => throwError(() => new Error('Network error')));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        liveApi(),
        {
          provide: AuthService,
          useValue: {
            user: userSignal,
            logout: logoutMock,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('.logout-button') as HTMLButtonElement;
    btn.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toContain('Chưa đăng xuất được');
    expect(fixture.nativeElement.textContent).toContain('Chưa đăng xuất được');
  });
});

