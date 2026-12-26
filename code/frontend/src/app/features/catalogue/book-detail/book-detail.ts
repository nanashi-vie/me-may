import { PublicSkeleton } from '../public-skeleton/public-skeleton';
import { publicPicture } from '../catalogue-state';
import {
  bookPrice,
  bookTitle,
  cleanCredit,
  cleanMetaDescription,
  countdownParts,
  discountPercent,
  effectiveBook,
  enquiryText,
} from '../catalogue-state';
import { firstValueFrom } from 'rxjs';
import {
  Component,
  DestroyRef,
  RESPONSE_INIT,
  inject,
  signal,
  effect,
  TransferState,
  makeStateKey,
  PLATFORM_ID,
  Injector,
  afterNextRender,
} from '@angular/core';
import { DOCUMENT, isPlatformServer, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { bookCodeFromParam, bookPath } from '../book-url';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap, combineLatest, Subject, startWith } from 'rxjs';
import { PublicApi, PUBLIC_SITE_ORIGIN } from '../public-api';
import { PublicBook, ContactConfig } from '../public.models';
import { PageMetadata, siteTitle } from '../../../core/page-metadata';
import { MetricsBeacon } from '../../../core/metrics/metrics-beacon';
import { PublicError } from '../public-error';
import { ContactDialog } from '../contact-dialog/contact-dialog';
import { PublicClock } from '../public-clock';
import { WishlistButton } from '../../wishlist/wishlist-button';
import { BookCarousel } from '../book-carousel/book-carousel';
import { ComboCardView } from '../../combo/combo-card/combo-card';
import { RelatedBooks } from '../public.models';
import {
  AGE_LABELS,
  CATEGORY_LABELS,
  READING_LABELS,
} from '../../admin/books/book-copy';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { ContentProtection } from '../../../shared/content-protection/content-protection';
import { AuthService, hasAdminHint } from '../../../core/auth/auth.service';
@Component({
  selector: 'app-book-detail',
  imports: [PublicSkeleton, RouterLink, PublicError, ContactDialog, WishlistButton, BookCarousel, Breadcrumb, ComboCardView],
  hostDirectives: [ContentProtection],
  templateUrl: './book-detail.html',
  styleUrl: './book-detail.scss',
  host: { '(window:blur)': 'cancelLightboxDrag()' },
})
export class BookDetail {
  readonly picture = publicPicture;
  readonly failedImages = signal<ReadonlySet<string>>(new Set());
  readonly loupeSize = 150;
  readonly loupeZoom = 2.8;
  readonly loupe = signal<{
    visible: boolean;
    x: number;
    y: number;
    lensSize: number;
    popupSize: number;
    bgX: number;
    bgY: number;
    bgW: number;
    bgH: number;
  } | null>(null);
  readonly thumbCanScrollUp = signal(false);
  readonly thumbCanScrollDown = signal(false);
  readonly lightboxOpen = signal(false);
  readonly zoomScale = signal(1);
  readonly zoomPan = signal({ x: 0, y: 0 });
  readonly swipeOffsetX = signal(0);
  readonly lightboxDragging = signal(false);
  private stageTriggerEl: HTMLElement | null = null;
  private viewportBounds = { w: 480, h: 640 };
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private swipeStart: { id: number; x: number; y: number } | null = null;
  private movedDuringPointer = false;
  private suppressNextBackdropClick = false;
  private suppressTimer: ReturnType<typeof setTimeout> | null = null;
  private pinchStartDist = 0;
  private pinchStartScale = 1;
  private lastTapTime = 0;

  imageFailed(src: string | undefined) {
    if (src) {
      this.failedImages.update((failed) => new Set(failed).add(src));
      this.hideLoupe(true);
    }
  }
  readonly api = inject(PublicApi);
  readonly selectedMedia = signal(0);
  readonly related = signal<RelatedBooks | null>(null);
  mainMedia() {
    const m = this.book()?.media ?? [];
    return m[Math.min(this.selectedMedia(), m.length - 1)] ?? null;
  }
  selectMedia(i: number) {
    this.selectedMedia.set(i);
    this.hideLoupe(true);
    this.resetZoom();
  }
  scrollThumbs(listEl: HTMLElement, dir: -1 | 1) {
    const [first, second] = Array.from(listEl.children) as HTMLElement[];
    const step = second?.offsetTop - first?.offsetTop || 104;
    if (typeof listEl.scrollBy === 'function') {
      listEl.scrollBy({ top: dir * step, behavior: 'smooth' });
    } else {
      listEl.scrollTop = Math.max(0, listEl.scrollTop + dir * step);
    }
    this.updateThumbScrollState(listEl);
  }
  updateThumbScrollState(listEl: HTMLElement) {
    if (!listEl.clientHeight) {
      this.thumbCanScrollUp.set(listEl.scrollTop > 2);
      this.thumbCanScrollDown.set((this.book()?.media.length ?? 0) > 5);
      return;
    }
    this.thumbCanScrollUp.set(listEl.scrollTop > 2);
    this.thumbCanScrollDown.set(listEl.scrollTop + listEl.clientHeight < listEl.scrollHeight - 2);
  }
  onStagePointerMove(event: PointerEvent, stageEl: HTMLElement, imgEl: HTMLImageElement) {
    if ((event.pointerType && event.pointerType !== 'mouse') || this.lightboxOpen()) {
      this.hideLoupe(this.lightboxOpen());
      return;
    }
    const rect = imgEl.getBoundingClientRect();
    const stageRect = stageEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.hideLoupe();
      return;
    }
    let renderW = rect.width;
    let renderH = rect.height;
    let offsetX = 0;
    let offsetY = 0;
    if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      const imgRatio = imgEl.naturalWidth / imgEl.naturalHeight;
      const boxRatio = rect.width / rect.height;
      if (imgRatio > boxRatio) {
        renderH = rect.height;
        renderW = rect.height * imgRatio;
        offsetX = (rect.width - renderW) / 2;
      } else {
        renderW = rect.width;
        renderH = rect.width / imgRatio;
        offsetY = (rect.height - renderH) / 2;
      }
    }
    if (
      event.clientX < rect.left ||
      event.clientX > rect.left + rect.width ||
      event.clientY < rect.top ||
      event.clientY > rect.top + rect.height
    ) {
      this.hideLoupe();
      return;
    }
    const visX = event.clientX - rect.left;
    const visY = event.clientY - rect.top;
    const lensSize = Math.min(this.loupeSize, rect.width, rect.height);
    const half = lensSize / 2;
    const clampedX = Math.min(Math.max(visX, half), Math.max(half, rect.width - half));
    const clampedY = Math.min(Math.max(visY, half), Math.max(half, rect.height - half));
    const imgLeft = clampedX - half - offsetX;
    const imgTop = clampedY - half - offsetY;
    const popupSize = Math.round(stageRect.height > 0 ? stageRect.height : lensSize * this.loupeZoom);
    const zoom = lensSize > 0 ? popupSize / lensSize : this.loupeZoom;
    this.loupe.set({
      visible: true,
      x: Math.round(rect.left - stageRect.left + clampedX) || 0,
      y: Math.round(rect.top - stageRect.top + clampedY) || 0,
      lensSize: Math.round(lensSize),
      popupSize,
      bgX: Math.round(-imgLeft * zoom) || 0,
      bgY: Math.round(-imgTop * zoom) || 0,
      bgW: Math.round(renderW * zoom),
      bgH: Math.round(renderH * zoom),
    });
  }
  hideLoupe(immediate = false) {
    const cur = this.loupe();
    if (!cur) return;
    if (immediate) {
      this.loupe.set(null);
    } else if (cur.visible) {
      this.loupe.set({ ...cur, visible: false });
    }
  }
  zoomPercent() {
    return Math.round(this.zoomScale() * 100);
  }
  lightboxTrackTransform() {
    return `translate3d(calc(${-this.selectedMedia()} * (100% + 24px) + ${this.swipeOffsetX()}px), 0, 0)`;
  }
  openLightbox(dialog: HTMLDialogElement, trigger?: HTMLElement) {
    const m = this.mainMedia();
    const src = m ? this.picture(m, true).src : undefined;
    if (!m || !src || this.failedImages().has(src)) return;
    this.stageTriggerEl = trigger ?? null;
    this.hideLoupe(true);
    this.clearSuppressClick();
    this.resetZoom();
    this.activePointers.clear();
    this.swipeStart = null;
    this.lightboxOpen.set(true);
    if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }
  closeLightbox(dialog: HTMLDialogElement) {
    this.lightboxOpen.set(false);
    this.clearSuppressClick();
    this.resetZoom();
    this.activePointers.clear();
    this.swipeStart = null;
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      this.stageTriggerEl?.focus();
      this.stageTriggerEl = null;
    }
  }
  onLightboxNativeClose() {
    this.lightboxOpen.set(false);
    this.clearSuppressClick();
    this.resetZoom();
    this.activePointers.clear();
    this.swipeStart = null;
    this.stageTriggerEl?.focus();
    this.stageTriggerEl = null;
  }
  onLightboxBackdropClick(event: MouseEvent, dialog: HTMLDialogElement) {
    if (this.suppressNextBackdropClick) {
      this.clearSuppressClick();
      return;
    }
    const target = event.target as HTMLElement | null;
    if (!target || target.closest('.lightbox-img, .lightbox-nav, .lightbox-top')) return;
    this.closeLightbox(dialog);
  }
  onLightboxKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.stepLightboxMedia(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.stepLightboxMedia(1);
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      this.stepZoom(0.5);
    } else if (event.key === '-') {
      event.preventDefault();
      this.stepZoom(-0.5);
    } else if (event.key === '0') {
      event.preventDefault();
      this.resetZoom();
    }
  }
  stepLightboxMedia(dir: -1 | 1) {
    const len = this.book()?.media.length ?? 0;
    if (len < 2) return;
    this.selectedMedia.update((i) => (i + dir + len) % len);
    this.resetZoom();
  }
  setZoom(nextScale: number) {
    const clamped = Math.min(3, Math.max(1, Math.round(nextScale * 100) / 100));
    this.zoomScale.set(clamped);
    if (clamped <= 1) {
      this.zoomPan.set({ x: 0, y: 0 });
    } else {
      this.zoomPan.update((p) => this.clampPan(p.x, p.y, clamped));
    }
  }
  stepZoom(delta: number) {
    this.setZoom(this.zoomScale() + delta);
  }
  resetZoom() {
    this.zoomScale.set(1);
    this.zoomPan.set({ x: 0, y: 0 });
    this.swipeOffsetX.set(0);
    this.lightboxDragging.set(false);
  }
  toggleZoom(event?: MouseEvent, viewportEl?: HTMLElement) {
    if (event && !(event.target as HTMLElement | null)?.closest('.lightbox-img')) return;
    if (this.zoomScale() > 1) {
      this.resetZoom();
      return;
    }
    const next = 2.5;
    if (event && viewportEl) {
      const rect = viewportEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.viewportBounds = { w: rect.width, h: rect.height };
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        this.zoomScale.set(next);
        this.zoomPan.set(this.clampPan(-dx * (next - 1), -dy * (next - 1), next));
        return;
      }
    }
    this.zoomScale.set(next);
    this.zoomPan.set({ x: 0, y: 0 });
  }
  onLightboxWheel(event: WheelEvent, viewportEl: HTMLElement) {
    event.preventDefault();
    const rect = viewportEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) this.viewportBounds = { w: rect.width, h: rect.height };
    this.stepZoom(event.deltaY < 0 ? 0.25 : -0.25);
  }
  onLightboxPointerDown(event: PointerEvent, viewportEl: HTMLElement) {
    if ((event.target as HTMLElement | null)?.closest('button')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rect = viewportEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) this.viewportBounds = { w: rect.width, h: rect.height };
    this.clearSuppressClick();
    this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.activePointers.size === 1) {
      this.swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.movedDuringPointer = false;
      this.lightboxDragging.set(false);
    } else if (this.activePointers.size === 2) {
      this.swipeStart = null;
      this.swipeOffsetX.set(0);
      this.lightboxDragging.set(false);
      this.pinchStartDist = this.pointerDistance();
      this.pinchStartScale = this.zoomScale();
    }
  }
  onLightboxPointerMove(event: PointerEvent, viewportEl?: HTMLElement) {
    const prev = this.activePointers.get(event.pointerId);
    if (!prev) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      this.onLightboxPointerUp(event, viewportEl);
      return;
    }
    this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.activePointers.size === 2) {
      this.movedDuringPointer = true;
      this.suppressNextBackdropClick = true;
      const dist = this.pointerDistance();
      if (this.pinchStartDist > 0) this.setZoom(this.pinchStartScale * (dist / this.pinchStartDist));
      return;
    }
    if (this.activePointers.size === 1) {
      const dx = event.clientX - prev.x;
      const dy = event.clientY - prev.y;
      const totalDx = this.swipeStart ? event.clientX - this.swipeStart.x : 0;
      const totalDy = this.swipeStart ? event.clientY - this.swipeStart.y : 0;
      if (Math.hypot(totalDx, totalDy) > 5) {
        this.movedDuringPointer = true;
        this.suppressNextBackdropClick = true;
      }
      if (this.zoomScale() > 1 || (this.swipeStart && Math.abs(totalDx) > 4)) {
        if (
          viewportEl &&
          typeof viewportEl.setPointerCapture === 'function' &&
          !viewportEl.hasPointerCapture?.(event.pointerId)
        ) {
          try {
            viewportEl.setPointerCapture(event.pointerId);
          } catch {}
        }
      }
      if (this.zoomScale() > 1) {
        this.lightboxDragging.set(true);
        this.zoomPan.update((p) => this.clampPan(p.x + dx, p.y + dy, this.zoomScale()));
      } else if (this.swipeStart && Math.abs(totalDx) > 4) {
        this.lightboxDragging.set(true);
        const idx = this.selectedMedia();
        const len = this.book()?.media.length ?? 0;
        const atEdge = len <= 1 || (idx === 0 && totalDx > 0) || (idx === len - 1 && totalDx < 0);
        this.swipeOffsetX.set(atEdge ? Math.round(totalDx * 0.28) : Math.round(totalDx));
      }
    }
  }
  onLightboxPointerUp(event: PointerEvent, viewportEl?: HTMLElement) {
    if (
      viewportEl &&
      typeof viewportEl.releasePointerCapture === 'function' &&
      viewportEl.hasPointerCapture?.(event.pointerId)
    ) {
      try {
        viewportEl.releasePointerCapture(event.pointerId);
      } catch {}
    }
    if (this.activePointers.size === 1 && this.swipeStart?.id === event.pointerId) {
      const totalDx = event.clientX - this.swipeStart.x;
      const totalDy = event.clientY - this.swipeStart.y;
      this.lightboxDragging.set(false);
      this.swipeOffsetX.set(0);
      if (this.zoomScale() === 1 && Math.abs(totalDx) > 48 && Math.abs(totalDx) > Math.abs(totalDy) * 1.2) {
        const idx = this.selectedMedia();
        const len = this.book()?.media.length ?? 0;
        if (totalDx < 0 && idx < len - 1) {
          this.selectedMedia.set(idx + 1);
          this.resetZoom();
        } else if (totalDx > 0 && idx > 0) {
          this.selectedMedia.set(idx - 1);
          this.resetZoom();
        }
      } else if (
        viewportEl &&
        event.pointerType === 'touch' &&
        !this.movedDuringPointer &&
        Math.hypot(totalDx, totalDy) < 12 &&
        (event.target as HTMLElement | null)?.closest('.lightbox-img')
      ) {
        const now = Date.now();
        if (now - this.lastTapTime < 300) {
          this.toggleZoom(event, viewportEl);
          this.lastTapTime = 0;
        } else {
          this.lastTapTime = now;
        }
      }
    }
    this.activePointers.delete(event.pointerId);
    if (this.activePointers.size < 2) this.pinchStartDist = 0;
    if (this.activePointers.size === 0) {
      this.lightboxDragging.set(false);
      this.swipeOffsetX.set(0);
      this.swipeStart = null;
      if (this.suppressNextBackdropClick) {
        this.suppressTimer = setTimeout(() => this.clearSuppressClick(), 60);
      }
    }
  }
  cancelLightboxDrag() {
    if (!this.activePointers.size && !this.lightboxDragging()) return;
    this.activePointers.clear();
    this.pinchStartDist = 0;
    this.swipeStart = null;
    this.lightboxDragging.set(false);
    this.swipeOffsetX.set(0);
    this.clearSuppressClick();
  }
  private clearSuppressClick() {
    this.suppressNextBackdropClick = false;
    if (this.suppressTimer) {
      clearTimeout(this.suppressTimer);
      this.suppressTimer = null;
    }
  }
  private pointerDistance() {
    const pts = [...this.activePointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }
  private clampPan(x: number, y: number, scale: number) {
    const maxX = Math.max(0, ((scale - 1) * this.viewportBounds.w) / 2);
    const maxY = Math.max(0, ((scale - 1) * this.viewportBounds.h) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  }
  onContact(contact: ContactDialog) {
    if(this.canContact()) contact.open();
  }
  canContact() { return !!this.book() && !this.verifying(); }
  readonly verifyContact = async () => {
    const current=this.book();
    if(!current) return '';
    const fresh=await firstValueFrom(this.api.detail(current.slug));
    if(this.book()?.id!==current.id || fresh.id!==current.id ||
       fresh.slug!==this.routeCode()) return '';
    this.accept(fresh);
    return enquiryText(
      effectiveBook(fresh, this.clock.now() || Date.now()),
      this.origin + bookPath(fresh),
      this.i18n.lang(),
    );
  };

  readonly i18n = inject(PublicI18n);
  readonly clock = inject(PublicClock);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  readonly path = bookPath;
  private routeCode() {
    return bookCodeFromParam(this.route.snapshot.paramMap.get('slug'));
  }
  private readonly document = inject(DOCUMENT);
  private readonly meta = inject(PageMetadata);
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  readonly origin = inject(PUBLIC_SITE_ORIGIN);
  readonly book = signal<PublicBook | null>(null);
  readonly loading = signal(true);
  readonly verifying = signal(false);
  private readonly state = inject(TransferState);
  private readonly server = isPlatformServer(inject(PLATFORM_ID));
  private readonly beacon = inject(MetricsBeacon);
  /** True only in a browser with a live admin session; never rendered on the server. */
  readonly admin = signal(false);
  private readonly stateKey = makeStateKey<PublicBook | null>('memay-detail-book');
  readonly error = signal(0);
  readonly config = signal<ContactConfig | null>(null);
  private readonly refreshRequests = new Subject<void>();
  private expiredSlug = '';
  readonly title = bookTitle;
  readonly price = (b: PublicBook) => bookPrice(b, this.i18n.lang());
  readonly range = (min: number | null, max: number | null) => this.i18n.formatPriceRange(min, max);
  readonly countdownParts = countdownParts;
  readonly discount = discountPercent;
  readonly ages = AGE_LABELS;
  readonly levels = READING_LABELS;

  mediaLabel(role: string): string {
    return this.i18n.mediaLabel(role);
  }

  categoryName(code: string | null | undefined): string {
    if (!code || !(code in CATEGORY_LABELS)) return '';
    return this.i18n.categoryLabel(code);
  }

  bindingLabel(binding: string | null | undefined): string {
    return this.i18n.bindingLabel(binding);
  }

  breadcrumbs(b: PublicBook): BreadcrumbItem[] {
    const l = this.i18n.t().layout;
    const cat = this.categoryName(b.categoryCode);
    return [
      { label: l.navHome, link: '/' },
      cat
        ? { label: cat, link: '/sach', queryParams: { category: b.categoryCode } }
        : { label: l.navAllBooks, link: '/sach' },
      { label: b.title },
    ];
  }
  constructor() {
    effect(() => {
      this.i18n.lang();
      this.syncMetadata();
    });
    const injector = inject(Injector);
    inject(DestroyRef).onDestroy(() => this.clearStructuredData());
    afterNextRender(() => {
      if (!hasAdminHint()) return;
      injector.get(AuthService).refresh().subscribe({ next: (u) => this.admin.set(!!u), error: () => this.admin.set(false) });
    });
    const initial = this.state.get(this.stateKey, null);
    this.state.remove(this.stateKey);
    if (initial && initial.slug === this.routeCode()) this.accept(initial);
    this.api
      .contact()
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (c) => this.config.set(c), error: () => {} });
    combineLatest([this.route.paramMap, this.refreshRequests.pipe(startWith(undefined))])
      .pipe(
        switchMap(([p]) => {
          const slug = bookCodeFromParam(p.get('slug'));
          if (!slug) return of({ b: null, rel: null, error: 404 });
          this.loading.set(!this.book() || this.book()?.slug !== slug);
          this.verifying.set(true);
          this.error.set(0);
          return this.api.detail(slug).pipe(
            switchMap((b) =>
              (this.api.related ? this.api.related(slug) : of<RelatedBooks>({ samePublisherBooks: [], sameCategoryBooks: [] })).pipe(
                map((rel) => ({ b, rel, error: 0 })),
                catchError(() => of({ b, rel: { samePublisherBooks: [], sameCategoryBooks: [] }, error: 0 })),
              ),
            ),
            catchError((e) => of({ b: null, rel: null, error: e.status === 404 ? 404 : 503 })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.related.set(r.rel);
        this.accept(r.b, r.error);
      });
    effect(() => {
      const b = this.book(),
        now = this.clock.now();
      if (
        b?.saleEndsAt &&
        now >= Date.parse(b.saleEndsAt) &&
        this.expiredSlug !== b.slug + b.saleEndsAt
      ) {
        this.expiredSlug = b.slug + b.saleEndsAt;
        this.refresh();
      }
    });
  }
  display() {
    return this.book() ? effectiveBook(this.book()!, this.clock.now()) : null;
  }
  saleRemaining() {
    const ends = this.display()?.saleEndsAt;
    return ends ? Math.max(0, Date.parse(ends) - (this.clock.now() || Date.now())) : 0;
  }
  private shareImage(book: PublicBook) {
    const cover = book.media.find(media => media.role === 'FRONT');
    if (!cover) return undefined;
    return cover.imageVariants ? publicPicture(cover).src : cover.contentPath;
  }

  accept(b: PublicBook | null, error = 0) {
    this.loading.set(false);
    this.verifying.set(false);
    if(b) b={...b,conditionNote:null,conditionGrade:null,variants:[]};
    if (this.server && b) this.state.set(this.stateKey, b);
    if (!this.server && b && !error) this.beacon.bookView(b.bookCode);
    this.error.set(error);
    const previous=this.book();
    this.book.set(b);
    if (!b || b.id !== previous?.id) {
      this.selectedMedia.set(0);
      this.failedImages.set(new Set());
      this.hideLoupe();
      this.resetZoom();
      this.thumbCanScrollUp.set(false);
      this.thumbCanScrollDown.set((b?.media.length ?? 0) > 5);
    }
    if (error) {
      this.related.set(null);
      if (this.response) this.response.status = error;
      this.clearStructuredData();
      this.meta.unavailable(error);
      return;
    }
    if (b) {
      this.syncMetadata();
      this.redirectToCanonical(b);
    }
  }
  private syncMetadata() {
    const err = this.error();
    if (err) {
      this.clearStructuredData();
      this.meta.unavailable(err);
      return;
    }
    const b = this.book();
    if (b) {
      this.meta.set(
        siteTitle(bookTitle(b)),
        cleanMetaDescription(b.description, bookTitle(b)),
        bookPath(b),
        this.shareImage(b),
      );
      this.syncStructuredData(b);
    }
  }
  private clearStructuredData() {
    this.document.head.querySelectorAll('script[data-book-ld]').forEach((s) => s.remove());
  }
  private syncStructuredData(b: PublicBook) {
    this.clearStructuredData();
    const url = this.origin + bookPath(b);
    const author = cleanCredit(b.author);
    const publisher = cleanCredit(b.publisher);
    const image = this.shareImage(b);
    const format =
      b.binding === 'HARDCOVER' || b.categoryCode === 'BOARD_BOOK'
        ? 'https://schema.org/Hardcover'
        : b.binding === 'PAPERBACK'
          ? 'https://schema.org/Paperback'
          : undefined;
    const effective = effectiveBook(b, this.clock.now() || Date.now());
    const singlePrice =
      effective.salePriceVnd ??
      (effective.priceMinVnd !== null && effective.priceMinVnd === effective.priceMaxVnd
        ? effective.priceMinVnd
        : null);
    const offers =
      singlePrice !== null
        ? { '@type': 'Offer', priceCurrency: 'VND', price: singlePrice, url }
        : effective.priceMinVnd !== null && effective.priceMaxVnd !== null
          ? {
              '@type': 'AggregateOffer',
              priceCurrency: 'VND',
              lowPrice: effective.priceMinVnd,
              highPrice: effective.priceMaxVnd,
              url,
            }
          : undefined;
    const bookSchema: Record<string, unknown> = {
      // A Product must have an offer, so a book without a price stays a plain Book.
      ...(offers ? { '@type': ['Product', 'Book'], sku: b.bookCode } : { '@type': 'Book' }),
      name: b.title,
      url,
      identifier: b.bookCode,
      description: cleanMetaDescription(b.description, bookTitle(b), 500),
      ...(image ? { image: this.origin + image } : {}),
      ...(author ? { author: { '@type': 'Person', name: author } } : {}),
      ...(publisher ? { publisher: { '@type': 'Organization', name: publisher } } : {}),
      ...(format ? { bookFormat: format } : {}),
      ...(offers ? { offers } : {}),
    };
    const crumbs = this.breadcrumbs(b);
    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((item, idx) => {
        const params = item.queryParams
          ? '?' + new URLSearchParams(item.queryParams as Record<string, string>).toString()
          : '';
        const itemUrl = item.link
          ? this.origin + item.link + params
          : idx === crumbs.length - 1
            ? url
            : undefined;
        return {
          '@type': 'ListItem',
          position: idx + 1,
          name: item.label,
          ...(itemUrl ? { item: itemUrl } : {}),
        };
      }),
    };
    const script = this.document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-book-ld', '');
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [bookSchema, breadcrumbSchema],
    }).replace(/</g, '\\u003c');
    this.document.head.appendChild(script);
  }
  refresh() {
    this.refreshRequests.next();
  }
  /** Old code-only, stale-title or upper-case links move to the readable link: 301 in SSR, replaceState in the browser. */
  private redirectToCanonical(b: PublicBook) {
    const target = bookPath(b);
    const [current, query] = this.router.url.split(/\?(.*)/s);
    if (current === target || b.slug !== this.routeCode()) return;
    const url = target + (query ? '?' + query : '');
    if (this.response) {
      this.response.status = 301;
      const headers = new Headers(this.response.headers);
      headers.set('Location', url);
      this.response.headers = headers;
    } else this.location.replaceState(url);
  }
}
