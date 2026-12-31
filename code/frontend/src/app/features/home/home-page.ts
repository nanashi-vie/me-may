import {
  Component,
  inject,
  signal,
  effect,
  RESPONSE_INIT,
  DestroyRef,
  ViewChild,
  computed,
} from '@angular/core';
import { HeroCarousel } from './hero-carousel';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PublicSkeleton } from '../catalogue/public-skeleton/public-skeleton';
import { PublicApi } from '../catalogue/public-api';
import { FlashSale, HomeData } from '../catalogue/public.models';
import { refreshAtSaleBoundary } from '../catalogue/sale-refresh';
import { PublicClock } from '../catalogue/public-clock';
import {
  countdown,
  countdownParts,
} from '../catalogue/catalogue-state';
import { BookCarousel } from '../catalogue/book-carousel/book-carousel';
import { TopicBanner } from '../catalogue/topic-banner/topic-banner';
import { TopicStrip } from './topic-strip/topic-strip';
import { PublicError } from '../catalogue/public-error';
import { PageMetadata } from '../../core/page-metadata';
import { PublicI18n } from '../../core/i18n/public-i18n';
import { KeepDialog } from './keep-dialog/keep-dialog';
import { CommunityDialog, COMMUNITY_URL } from './community-dialog/community-dialog';
import { ShippingPromoDialog } from './shipping-promo-dialog/shipping-promo-dialog';
import { FeedbackStrip } from './feedback-strip/feedback-strip';
import { HomeFaq } from './home-faq/home-faq';
import { LiveFrame } from './live-frame/live-frame';

@Component({
  selector: 'app-home-page',
  imports: [
    HeroCarousel,
    PublicSkeleton,
    RouterLink,
    BookCarousel,
    TopicBanner,
    TopicStrip,
    PublicError,
    KeepDialog,
    ShippingPromoDialog,
    CommunityDialog,
    FeedbackStrip,
    HomeFaq,
    LiveFrame,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage {
  @ViewChild('communityDialog') communityDialog?: CommunityDialog;
  @ViewChild('shippingPromoDialog') shippingPromoDialog?: ShippingPromoDialog;
  @ViewChild('keepDialog') keepDialog?: KeepDialog;
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  private readonly meta = inject(PageMetadata);
  protected readonly i18n = inject(PublicI18n);
  private readonly api = inject(PublicApi);
  private readonly destroy = inject(DestroyRef);
  private homeRequest?: Subscription;
  private saleRequest?: Subscription;
  readonly clock = inject(PublicClock);
  readonly data = signal<HomeData | null>(null);
  readonly sale = signal<FlashSale | null>(null);
  readonly saleError = signal(false);
  readonly error = signal(false);
  readonly loading = signal(true);
  readonly groupUrl = COMMUNITY_URL;
  readonly countdown = countdown;
  readonly countdownParts = countdownParts;
  /** Milliseconds until the next campaign starts when nothing runs and it opens within 24 h. */
  readonly startsSoon = computed(() => {
    const s = this.sale();
    if (!s?.upcoming || s.items?.length) return null;
    const left = Date.parse(s.upcoming.startsAt) - (this.clock.now() || Date.parse(s.serverNow));
    return left <= 24 * 3_600_000 ? Math.max(0, left) : null;
  });
  constructor() {
    this.syncMetadata();
    effect(() => {
      this.i18n.lang();
      this.syncMetadata();
    });
    this.load();
    this.loadSale();
    // Shelves are reloaded too because their book prices depend on the running campaign.
    refreshAtSaleBoundary(this.sale, () => {
      this.loadSale();
      this.load(true);
    });
  }
  /** `silent` keeps the shelves on screen during a countdown boundary refresh. */
  load(silent = false) {
    if (!silent) this.loading.set(true);
    this.error.set(false);
    this.homeRequest?.unsubscribe();
    this.homeRequest = this.api
      .home()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (d) => {
          this.data.set(d);
          this.loading.set(false);
          this.syncMetadata();
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
          if (this.response) this.response.status = 503;
          this.syncMetadata();
        },
      });
  }
  /** The topic behind a shelf that opens `/chu-de/:slug`, described when the topic strip knows it. */
  topicOf(href: string): { slug: string; description: string | null } | null {
    if (!href.startsWith('/chu-de/')) return null;
    const slug = href.slice('/chu-de/'.length);
    const known = this.data()?.topicStrip?.find((t) => t.slug === slug);
    return { slug, description: known?.description ?? null };
  }
  private syncMetadata() {
    if (this.error()) {
      this.meta.unavailable(503);
    } else {
      const h = this.i18n.t().home;
      this.meta.set(h.metaTitle, h.metaDescription, '/');
    }
  }
  loadSale() {
    this.saleRequest?.unsubscribe();
    this.saleRequest = this.api
      .sale()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (s) => {
          this.clock.align(s.serverNow);
          this.sale.set(s);
          this.saleError.set(false);
        },
        error: () => {
          this.sale.set(null);
          this.saleError.set(true);
        },
      });
  }
  remaining() {
    return this.sale()?.endsAt
      ? Math.max(
          0,
          Date.parse(this.sale()!.endsAt!) -
            (this.clock.now() || Date.parse(this.sale()!.serverNow)),
        )
      : 0;
  }
  openCommunity(event: MouseEvent): void {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;

    const trigger = event.currentTarget as HTMLAnchorElement;
    const view = trigger.ownerDocument.defaultView;
    if (!view) return;

    const { userAgent, maxTouchPoints } = view.navigator;
    // iPadOS can advertise itself as a Mac when requesting desktop sites.
    if (
      /Android|iPhone|iPad|iPod/i.test(userAgent) ||
      (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
    )
      return;

    const desktopOs = /Windows NT|Macintosh|X11|Linux|CrOS/i.test(userAgent);
    if (!desktopOs && view.matchMedia?.('(pointer: coarse) and (hover: none)').matches) return;

    if (this.communityDialog?.open(trigger)) event.preventDefault();
  }

  openShippingPromo(trigger?: HTMLElement | null) {
    this.shippingPromoDialog?.open(trigger);
  }

  openKeep(trigger?: HTMLElement | null) {
    this.keepDialog?.open(trigger);
  }
}
