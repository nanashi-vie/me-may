import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PageMetadata } from '../../core/page-metadata';
import { TrashIcon } from '../../shared/trash-icon/trash-icon';
import { ToastHost } from '../../shared/toast/toast';
import { TYPE_WHILE_COMPOSING } from '../../shared/typing/typing';
import { AdminNavIcon } from './admin-nav-icon';
import { AuthService } from '../../core/auth/auth.service';
import { AdminLiveStore } from '../../features/admin/live/admin-live-store';
import { LiveControl } from '../../features/admin/live/live-control';
import { QuickNotes } from '../../features/admin/quick-notes/quick-notes';
import { QuickNotesStore } from '../../features/admin/quick-notes/quick-notes-store';

type NavGroup = 'books' | 'home' | 'employees';
const GROUPS: Record<NavGroup, { pages: string[]; submenu: string }> = {
  books: { pages: ['sach', 'chu-de', 'combo'], submenu: 'book-management-submenu' },
  home: { pages: ['sach-noi-bat', 'flash-sale', 'livestream', 'feedback'], submenu: 'home-page-submenu' },
  employees: { pages: ['nhan-vien', 'cham-cong'], submenu: 'employee-submenu' },
};
/** The menu group an admin page is in. */
export const groupOf = (url: string): NavGroup | null => {
  const page = /^\/admin\/([^/?#]+)/.exec(url)?.[1];
  return (Object.keys(GROUPS) as NavGroup[]).find((group) => GROUPS[group].pages.includes(page ?? '')) ?? null;
};
const RAIL_KEY = 'memay.admin-sidebar.v1';
const savedRail = () => {
  try { return globalThis.localStorage?.getItem(RAIL_KEY) === 'rail'; } catch { return false; }
};

@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TrashIcon, AdminNavIcon, ToastHost, QuickNotes, LiveControl],
  providers: [QuickNotesStore, AdminLiveStore, TYPE_WHILE_COMPOSING],
  templateUrl: './admin-layout.html',
  styleUrls: ['./admin-layout.scss', './admin-rail.scss', './admin-phone.scss'],
  host: { '(document:pointerdown)': 'pressOutside($event)', '(document:keydown.escape)': 'escape()' },
})
export class AdminLayout {
  constructor() {
    inject(PageMetadata).admin('Quản trị | Mẹ Mây');
    // Phones and small tablets have the menu in a drawer behind the ☰ button.
    const small = globalThis.matchMedia?.('(max-width: 768px)');
    if (small) {
      const read = () => { this.stacked.set(small.matches); this.closeRailExtras(); };
      this.stacked.set(small.matches);
      small.addEventListener?.('change', read);
      inject(DestroyRef).onDestroy(() => small.removeEventListener?.('change', read));
    }
    inject(DestroyRef).onDestroy(() => clearTimeout(this.leaving));
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      const group = event instanceof NavigationEnd ? groupOf(event.urlAfterRedirects) : null;
      if (group) this.unfolded.set(group);
    });
  }
  readonly auth = inject(AuthService);
  private readonly notes = inject(QuickNotesStore);
  /** The notes are inside the menu, so on phones its button says that one is unseen. */
  protected readonly unseenNote = computed(() => this.notes.unseen().size > 0);
  private readonly router = inject(Router);
  readonly busy = signal(false);
  readonly error = signal('');
  /** One group at a time, so the whole menu fits the window. */
  private readonly unfolded = signal<NavGroup | null>(groupOf(this.router.url) ?? 'books');
  readonly userInitials = computed(() => {
    const email = this.auth.user()?.email || '';
    return email.charAt(0).toUpperCase() || 'A';
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly stacked = signal(false);
  private readonly drawer = signal(false);
  protected readonly menuOpen = computed(() => this.stacked() && this.drawer());
  private readonly collapsed = signal(savedRail());
  /** Icons only; each browser remembers its own choice. */
  readonly rail = computed(() => this.collapsed() && !this.stacked());
  readonly owner = computed(() => this.auth.user()?.role === 'OWNER');
  /** On phones the menu is out of sight, so the live button is in the bar beside ☰. */
  readonly liveBar = computed(() => this.owner() && this.stacked());
  /** The submenu beside the rail. A pressed one stays until it is left on purpose, a hovered one follows the mouse. */
  readonly flyout = signal<{ group: NavGroup; pinned: boolean } | null>(null);
  readonly flyoutTop = signal(0);
  readonly tip = signal<{ text: string; top: number } | null>(null);
  private leaving?: ReturnType<typeof setTimeout>;

  openMenu() {
    this.drawer.set(true);
    this.focusNext('.sidebar-toggle');
  }

  closeMenu() {
    if (!this.menuOpen()) return;
    this.drawer.set(false);
    this.focusNext('.menu-button');
  }

  /** A page was chosen; folding a group keeps the menu open. */
  pressMenu(event: Event) {
    this.tip.set(null);
    if ((event.target as Element).closest('a')) this.closeMenu();
  }

  private focusNext(selector: string) {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }

  toggleSidebar() {
    if (this.stacked()) return this.closeMenu();
    this.closeRailExtras();
    this.collapsed.update((on) => !on);
    try { globalThis.localStorage?.setItem(RAIL_KEY, this.collapsed() ? 'rail' : 'full'); } catch { /* blocked storage */ }
  }

  groupOpen(group: NavGroup) {
    if (this.rail()) return this.flyout()?.group === group;
    return this.unfolded() === group;
  }

  toggleGroup(group: NavGroup) {
    if (!this.rail()) return this.unfolded.update((open) => (open === group ? null : group));
    const now = this.flyout();
    if (now?.group === group && now.pinned) this.closeRailExtras();
    else this.openFlyout(group, true);
  }

  hoverGroup(group: NavGroup, event: PointerEvent) {
    if (!this.rail() || event.pointerType !== 'mouse') return;
    clearTimeout(this.leaving);
    if (this.flyout()?.group !== group) this.openFlyout(group, false);
  }

  /** A short wait lets the mouse cut the corner on its way to the submenu. */
  leaveGroup(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || this.flyout()?.pinned !== false) return;
    clearTimeout(this.leaving);
    this.leaving = setTimeout(() => this.flyout.set(null), 180);
  }

  blurGroup(event: FocusEvent) {
    const next = event.relatedTarget as Node | null;
    if (next && !(event.currentTarget as HTMLElement).contains(next)) this.flyout.set(null);
  }

  pressOutside(event: Event) {
    if (this.flyout() && !(event.target as Element).closest?.('.nav-group')) this.closeRailExtras();
  }

  escape() {
    if (!this.host.nativeElement.querySelector('dialog[open]')) this.closeMenu();
    const open = this.flyout();
    if (!open) return;
    this.closeRailExtras();
    this.groupButton(open.group)?.focus();
  }

  closeRailExtras() {
    clearTimeout(this.leaving);
    this.flyout.set(null);
    this.tip.set(null);
  }

  showTip(event: Event) {
    const el = (event.target as Element).closest<HTMLElement>('[data-tip]');
    const box = el?.getBoundingClientRect();
    this.tip.set(el && box ? { text: el.dataset['tip']!, top: box.top + box.height / 2 } : null);
  }

  private openFlyout(group: NavGroup, pinned: boolean) {
    clearTimeout(this.leaving);
    this.flyoutTop.set(this.groupButton(group)?.getBoundingClientRect().top ?? 0);
    this.flyout.set({ group, pinned });
  }

  private groupButton(group: NavGroup) {
    return this.host.nativeElement.querySelector<HTMLElement>(`[aria-controls="${GROUPS[group].submenu}"]`);
  }

  logout() {
    this.busy.set(true);
    this.auth.logout().subscribe({
      next: () => {
        this.busy.set(false);
        void this.router.navigateByUrl('/admin/dang-nhap');
      },
      error: () => {
        this.busy.set(false);
        this.error.set('Chưa đăng xuất được. Vui lòng thử lại.');
      },
    });
  }
}
