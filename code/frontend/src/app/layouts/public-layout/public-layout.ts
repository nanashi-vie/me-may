import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { PublicApi } from '../../features/catalogue/public-api';
import { DEFAULT_CATEGORIES } from '../../features/catalogue/catalogue-state';
import { CategoryCode, Collection, Taxonomy, TopicSummary } from '../../features/catalogue/public.models';
import { WishlistStore } from '../../features/wishlist/wishlist-store';
import { TaxonomyOption } from '../../features/admin/books/book.models';
import { ThemeSwitch } from './theme-switch';
import { SearchBar } from './search-bar';
import { MetricsBeacon } from '../../core/metrics/metrics-beacon';
import { SHOP_ADDRESS } from '../../features/information/shop-info';
import { FAQ_ANCHOR_ID } from '../../features/home/home-faq/faq-content';

export type UiLang = 'vi' | 'en-US';
export const UI_LANG_KEY = 'memay.uiLang.v1';

interface UiLangOption {
  code: UiLang;
  label: string;
  flagId: string;
}

const UI_LANGS: ReadonlyArray<UiLangOption> = [
  { code: 'vi', label: 'Tiếng Việt', flagId: 'flag-vi' },
  { code: 'en-US', label: 'English (US)', flagId: 'flag-en-us' },
];

@Component({
  selector: 'app-public-layout',
  imports: [RouterLink, RouterOutlet, ThemeSwitch, SearchBar],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.scss',
  host: {
    '[attr.data-theme]': "dark() ? 'dark' : 'light'",
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onDocumentEscape()',
  },
})
export class PublicLayout {
  readonly wishlist = inject(WishlistStore);
  readonly dark = signal(false);
  readonly q = signal('');
  readonly collections = signal<Collection[]>([]);
  readonly topics = signal<TopicSummary[]>([]);
  readonly taxonomy = signal<Taxonomy | null>(null);
  readonly categories = computed<TaxonomyOption<CategoryCode>[]>(() => {
    const list = this.taxonomy()?.categories;
    return list?.length ? list : DEFAULT_CATEGORIES;
  });
  readonly openMenu = signal<'books' | 'collections' | 'topics' | null>(null);
  readonly langs = UI_LANGS;
  readonly currentLang = signal<UiLang>('vi');
  readonly currentLangOption = computed(
    () => this.langs.find((l) => l.code === this.currentLang()) ?? this.langs[0],
  );
  readonly langMenuOpen = signal(false);
  readonly sidebarOpen = signal(false);
  readonly sidebarBooksOpen = signal(false);
  readonly sidebarCollectionsOpen = signal(false);
  readonly sidebarTopicsOpen = signal(false);
  readonly currentPath = signal('/');
  readonly currentCategory = signal('');
  readonly isBookDetail = computed(() => /^\/sach\/[^/]+$/.test(this.currentPath()));
  readonly shopAddress = SHOP_ADDRESS;
  readonly faqAnchorId = FAQ_ANCHOR_ID;
  readonly showBackToTop = signal(false);
  private pointerDown = false;
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly meta = inject(Meta);
  private readonly searchBar = viewChild(SearchBar);
  readonly searchFocused = computed(() => this.searchBar()?.focused() ?? false);
  private readonly sidebarDialog = viewChild<ElementRef<HTMLDialogElement>>('sidebarDialog');
  private readonly menuTrigger = viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');
  private readonly langSwitcher = viewChild<ElementRef<HTMLElement>>('langSwitcher');
  private readonly langTrigger = viewChild<ElementRef<HTMLButtonElement>>('langTrigger');

  constructor() {
    this.meta.updateTag({ name: 'theme-color', content: '#b32635' });
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.meta.updateTag({ name: 'theme-color', content: '#ffffff' }));
    const api = inject(PublicApi);
    api.collections().subscribe({ next: (c) => this.collections.set(c), error: () => {} });
    api.topics().subscribe({ next: (t) => this.topics.set(t), error: () => {} });
    api.taxonomy().subscribe({ next: (t) => this.taxonomy.set(t), error: () => {} });
    const beacon = inject(MetricsBeacon);
    afterNextRender(() => {
      beacon.visit();
      this.loadSavedLang();
      try { this.dark.set(this.doc.defaultView?.localStorage?.getItem('memay.theme.v1') === 'dark'); }
      catch { /* Storage may be denied; the switch still works. */ }
      const win = this.doc.defaultView;
      if (win) {
        const updateBackToTop = () => {
          const threshold = win.innerWidth <= 720 ? 450 : 360;
          this.showBackToTop.set(win.scrollY > threshold);
        };
        updateBackToTop();
        win.addEventListener('scroll', updateBackToTop, { passive: true });
        win.addEventListener('resize', updateBackToTop, { passive: true });
        destroyRef.onDestroy(() => {
          win.removeEventListener('scroll', updateBackToTop);
          win.removeEventListener('resize', updateBackToTop);
        });
      }
    });
    this.syncRoute();
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.syncRoute();
        this.openMenu.set(null);
        this.langMenuOpen.set(false);
        this.searchBar()?.close();
        if (this.sidebarOpen()) this.closeSidebar();
      });
  }

  setDark(dark: boolean) {
    this.dark.set(dark);
    try { this.doc.defaultView?.localStorage?.setItem('memay.theme.v1', dark ? 'dark' : 'light'); }
    catch { /* Keep the in-memory preference when storage is unavailable. */ }
  }

  private loadSavedLang() {
    try {
      const saved = this.doc.defaultView?.localStorage?.getItem(UI_LANG_KEY);
      if (saved === 'vi' || saved === 'en-US') {
        this.currentLang.set(saved);
      }
    } catch {
      // Ignore storage access failures in private browsing.
    }
  }

  toggleLangMenu() {
    this.langMenuOpen.update((open) => !open);
  }

  selectLang(code: UiLang) {
    this.currentLang.set(code);
    try {
      this.doc.defaultView?.localStorage?.setItem(UI_LANG_KEY, code);
    } catch {
      // Ignore storage access failures in private browsing.
    }
    this.langMenuOpen.set(false);
  }

  onDocumentClick(event: MouseEvent) {
    if (!this.langMenuOpen()) return;
    const host = this.langSwitcher()?.nativeElement;
    if (host && event.target instanceof Node && !host.contains(event.target)) {
      this.langMenuOpen.set(false);
    }
  }

  onDocumentEscape() {
    if (!this.langMenuOpen()) return;
    this.langMenuOpen.set(false);
    this.langTrigger()?.nativeElement.focus();
  }

  private syncRoute() {
    const tree = this.router.parseUrl(this.router.url);
    const segments = tree.root.children['primary']?.segments.map((s) => s.path) ?? [];
    this.currentPath.set('/' + segments.join('/'));
    this.currentCategory.set((tree.queryParams['category'] as string) || '');
    this.q.set((tree.queryParams['q'] as string) || '');
  }

  isActive(section: 'home' | 'books' | 'sale' | 'collection' | 'topic' | 'about' | 'wishlist'): boolean {
    const p = this.currentPath();
    switch (section) {
      case 'home':
        return p === '/';
      case 'books':
        return p === '/sach';
      case 'sale':
        return p === '/flash-sale';
      case 'collection':
        return p.startsWith('/bo-suu-tap/');
      case 'topic':
        return p.startsWith('/chu-de/');
      case 'about':
        return p === '/ve-chung-toi';
      case 'wishlist':
        return p === '/quan-tam';
    }
  }

  onDropdownPointerDown() {
    this.pointerDown = true;
  }

  onDropdownFocusIn(menu: 'books' | 'collections' | 'topics') {
    if (!this.pointerDown) this.openMenu.set(menu);
  }

  onDropdownFocusOut(event: FocusEvent, menu: 'books' | 'collections' | 'topics') {
    const container = event.currentTarget as HTMLElement | null;
    const next = event.relatedTarget as Node | null;
    if (container && next && container.contains(next)) return;
    if (this.openMenu() === menu) this.openMenu.set(null);
  }

  toggleDropdown(menu: 'books' | 'collections' | 'topics') {
    this.pointerDown = false;
    this.openMenu.set(this.openMenu() === menu ? null : menu);
  }

  closeDropdown(menu: 'books' | 'collections' | 'topics', trigger: HTMLElement) {
    if (this.openMenu() === menu) {
      this.pointerDown = true;
      trigger.focus();
      this.pointerDown = false;
      this.openMenu.set(null);
    }
  }

  openSidebar() {
    this.sidebarOpen.set(true);
    const dlg = this.sidebarDialog()?.nativeElement;
    if (dlg && !dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
    this.doc.body.style.overflow = 'hidden';
  }

  closeSidebar() {
    const wasOpen = this.sidebarOpen();
    this.sidebarOpen.set(false);
    const dlg = this.sidebarDialog()?.nativeElement;
    if (dlg?.open || dlg?.hasAttribute('open')) {
      if (typeof dlg.close === 'function' && dlg.open) dlg.close();
      else dlg.removeAttribute('open');
    }
    this.doc.body.style.overflow = '';
    if (wasOpen) this.menuTrigger()?.nativeElement.focus();
  }

  onSidebarNativeClose() {
    if (this.sidebarOpen()) {
      this.sidebarOpen.set(false);
      this.doc.body.style.overflow = '';
      this.menuTrigger()?.nativeElement.focus();
    }
  }

  onSidebarBackdropClick(event: MouseEvent) {
    if (event.target === this.sidebarDialog()?.nativeElement) this.closeSidebar();
  }

  focusSearch() {
    this.searchBar()?.focusInput();
  }

  scrollToTop(): void {
    this.doc.defaultView?.scrollTo({
      top: 0,
      behavior: this.prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  onFaqLinkClick(event: MouseEvent): void {
    if (this.currentPath() !== '/') return;
    const section = this.doc.getElementById(FAQ_ANCHOR_ID);
    if (!section) return;
    event.preventDefault();
    section.scrollIntoView?.({
      behavior: this.prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
    section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }

  private prefersReducedMotion(): boolean {
    return this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  }
}
