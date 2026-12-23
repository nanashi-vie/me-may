import { PublicSkeleton } from '../public-skeleton/public-skeleton';
import {
  Component,
  DestroyRef,
  RESPONSE_INIT,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { PageMetadata } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { BookCard } from '../book-card/book-card';
import {
  countdown,
  countdownDayParts,
  countdownParts,
  saleStartLabel,
} from '../catalogue-state';
import { COMMUNITY_URL } from '../../home/community-dialog/community-dialog';
import { PublicApi } from '../public-api';
import { PublicClock } from '../public-clock';
import { PublicError } from '../public-error';
import { FlashSale } from '../public.models';
import { refreshAtSaleBoundary } from '../sale-refresh';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';

@Component({
  selector: 'app-flash-sale-page',
  imports: [PublicSkeleton, RouterLink, BookCard, PublicError, Breadcrumb],
  templateUrl: './flash-sale-page.html',
  styleUrl: './flash-sale-page.scss',
})
export class FlashSalePage {
  protected readonly i18n = inject(PublicI18n);
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { label: this.i18n.t().layout.navHome, link: '/' },
    { label: this.i18n.t().layout.navFlashSale },
  ]);
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  private readonly meta = inject(PageMetadata);
  private readonly api = inject(PublicApi);
  private readonly destroy = inject(DestroyRef);
  private request?: Subscription;
  readonly clock = inject(PublicClock);
  readonly sale = signal<FlashSale | null>(null);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly countdown = countdown;
  readonly countdownParts = countdownParts;
  readonly countdownDayParts = countdownDayParts;
  readonly saleStartLabel = (iso: string) => saleStartLabel(iso, this.i18n.lang());
  readonly dayUnits = computed(() => this.i18n.t().catalogue.flashDayUnits);
  readonly communityUrl = COMMUNITY_URL;
  /** No book to show: "Sắp mở", the running campaign has none left, or "sẽ sớm quay lại". */
  readonly idle = computed(() => !this.loading() && !this.error() && !this.sale()?.items?.length);
  constructor() {
    this.syncMetadata();
    effect(() => {
      this.i18n.lang();
      this.syncMetadata();
    });
    this.load();
    refreshAtSaleBoundary(this.sale, () => this.load(true));
  }
  private untilMs(iso: string | null | undefined) {
    const s = this.sale();
    return iso && s ? Math.max(0, Date.parse(iso) - (this.clock.now() || Date.parse(s.serverNow))) : 0;
  }
  remaining() {
    return this.untilMs(this.sale()?.endsAt);
  }
  untilStart() {
    return this.untilMs(this.sale()?.upcoming?.startsAt);
  }
  /** `silent` keeps the current state on screen while a countdown boundary re-fetch runs. */
  load(silent = false) {
    if (!silent) this.loading.set(true);
    this.error.set(false);
    this.request?.unsubscribe();
    this.request = this.api
      .sale()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (s) => {
          this.clock.align(s.serverNow);
          this.sale.set(s);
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
  private syncMetadata() {
    if (this.error()) {
      this.meta.unavailable(503);
    } else {
      const c = this.i18n.t().catalogue;
      this.meta.set(c.flashMetaTitle, c.flashMetaDesc, '/flash-sale');
    }
  }
}
