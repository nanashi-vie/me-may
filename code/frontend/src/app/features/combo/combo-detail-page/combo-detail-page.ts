import { DOCUMENT, Location } from '@angular/common';
import { Component, DestroyRef, RESPONSE_INIT, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, startWith, Subject, switchMap } from 'rxjs';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { PageMetadata, siteTitle } from '../../../core/page-metadata';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { cleanMetaDescription, publicThumb } from '../../catalogue/catalogue-state';
import { ContactDialog } from '../../catalogue/contact-dialog/contact-dialog';
import { PUBLIC_SITE_ORIGIN, PublicApi } from '../../catalogue/public-api';
import { PublicError } from '../../catalogue/public-error';
import { PublicSkeleton } from '../../catalogue/public-skeleton/public-skeleton';
import { ContactConfig, ComboDetail, ComboPageBook } from '../../catalogue/public.models';
import { ComboCardView } from '../combo-card/combo-card';
import { comboCodeFromParam, comboEnquiryText, comboPath, comboSmallSrc, comboSrcset } from '../combo-url';

/** `/combo-sach/:slug`: one published combo. Sold-out combos stay open and carry no availability wording. */
@Component({
  selector: 'app-combo-detail-page',
  imports: [Breadcrumb, ComboCardView, ContactDialog, PublicError, PublicSkeleton, RouterLink],
  templateUrl: './combo-detail-page.html',
  styleUrl: './combo-detail-page.scss',
})
export class ComboDetailPage {
  protected readonly i18n = inject(PublicI18n);
  private readonly api = inject(PublicApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);
  private readonly meta = inject(PageMetadata);
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  protected readonly origin = inject(PUBLIC_SITE_ORIGIN);
  private readonly retryRequests = new Subject<void>();
  readonly loading = signal(true);
  readonly error = signal(0);
  readonly data = signal<ComboDetail | null>(null);
  readonly config = signal<ContactConfig | null>(null);
  readonly selected = signal(0);
  readonly small = comboSmallSrc;
  readonly srcset = comboSrcset;
  readonly url = computed(() => {
    const d = this.data();
    return d ? this.origin + comboPath(d.combo) : '';
  });
  readonly enquiry = computed(() => {
    const d = this.data();
    return d ? comboEnquiryText(d.combo, this.url(), this.i18n.lang()) : null;
  });
  readonly showSaving = computed(() => {
    const d = this.data();
    return !!d && d.referenceVnd !== null && !!d.combo.savingVnd && d.combo.savingVnd > 0;
  });

  constructor() {
    effect(() => {
      this.i18n.lang();
      this.syncMetadata();
    });
    inject(DestroyRef).onDestroy(() => this.clearStructuredData());
    this.api.contact().pipe(takeUntilDestroyed()).subscribe({ next: (c) => this.config.set(c), error: () => {} });
    combineLatest([this.route.paramMap, this.retryRequests.pipe(startWith(undefined))])
      .pipe(
        switchMap(([p]) => {
          const code = comboCodeFromParam(p.get('slug'));
          if (!code) return of({ data: null, error: 404 });
          this.loading.set(this.data()?.combo.code.toLowerCase() !== code);
          return this.api.combo(code).pipe(
            map((data) => ({ data, error: 0 })),
            catchError((e) => of({ data: null, error: e?.status === 404 ? 404 : 503 })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ data, error }) => this.accept(data, error));
  }

  retry() {
    this.retryRequests.next();
  }

  private accept(data: ComboDetail | null, error: number) {
    this.loading.set(false);
    this.error.set(error);
    if (data?.combo.code !== this.data()?.combo.code) this.selected.set(0);
    this.data.set(data);
    if (error) {
      if (this.response) this.response.status = error;
      this.syncMetadata();
      return;
    }
    this.syncMetadata();
    if (data) this.redirectToCanonical(data);
  }

  breadcrumbs(d: ComboDetail): BreadcrumbItem[] {
    return [
      { label: this.i18n.t().layout.navHome, link: '/' },
      { label: this.i18n.t().catalogue.combo.listTitle, link: '/combo-sach' },
      { label: d.combo.name },
    ];
  }

  /** Link to the book page, only for a book the public can see. */
  bookLink(b: ComboPageBook): string | null {
    return b.urlSlug ? '/sach/' + b.urlSlug : null;
  }

  bookPrice(b: ComboPageBook): string {
    return b.salePriceVnd !== null
      ? this.i18n.formatPrice(b.salePriceVnd)
      : this.i18n.formatPriceRange(b.priceMinVnd, b.priceMaxVnd);
  }

  bookCover(b: ComboPageBook) {
    return b.cover ? publicThumb(b.cover) : null;
  }

  select(i: number) {
    this.selected.set(i);
  }

  openLightbox(dialog: HTMLDialogElement) {
    if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  /** The dialog's own `close` event gives focus back; Safari does not focus a clicked button, so the browser alone may not. */
  closeLightbox(dialog: HTMLDialogElement, opener: HTMLElement) {
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else {
      dialog.removeAttribute('open');
      opener.focus();
    }
  }

  step(dir: -1 | 1) {
    const n = this.data()?.images.length ?? 0;
    if (n > 1) this.selected.update((i) => (i + dir + n) % n);
  }

  onKeydown(event: KeyboardEvent, dialog: HTMLDialogElement, opener: HTMLElement) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeLightbox(dialog, opener);
    } else if (event.key === 'ArrowLeft') this.step(-1);
    else if (event.key === 'ArrowRight') this.step(1);
  }

  onBackdrop(event: MouseEvent, dialog: HTMLDialogElement, opener: HTMLElement) {
    if (event.target === dialog) this.closeLightbox(dialog, opener);
  }

  private syncMetadata() {
    const err = this.error();
    const d = this.data();
    if (err) {
      this.clearStructuredData();
      this.meta.unavailable(err);
      return;
    }
    if (!d) return;
    const c = this.i18n.t().catalogue.combo;
    const fallback = `${d.combo.name} · ${d.combo.itemCount} ${c.countSuffix}`;
    this.meta.set(
      siteTitle(d.combo.name),
      cleanMetaDescription(d.description, fallback),
      comboPath(d.combo),
      d.images[0]?.src,
    );
    this.syncStructuredData(d);
  }

  private clearStructuredData() {
    this.document.head.querySelectorAll('script[data-combo-ld]').forEach((s) => s.remove());
  }

  /** Product with price and photos; no availability, because a combo never says Còn/Hết. */
  private syncStructuredData(d: ComboDetail) {
    this.clearStructuredData();
    const url = this.url();
    const crumbs = this.breadcrumbs(d);
    const product = {
      '@type': 'Product',
      name: d.combo.name,
      url,
      sku: d.combo.code,
      description: cleanMetaDescription(d.description, d.combo.name, 500),
      ...(d.images.length ? { image: d.images.map((i) => this.origin + i.src) } : {}),
      offers: { '@type': 'Offer', priceCurrency: 'VND', price: d.combo.priceVnd, url },
    };
    const breadcrumb = {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.label,
        item: item.link ? this.origin + item.link : url,
      })),
    };
    const script = this.document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-combo-ld', '');
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': [product, breadcrumb] }).replace(/</g, '\\u003c');
    this.document.head.appendChild(script);
  }

  /** A renamed combo's old link moves to the current one: 301 in SSR, replaceState in the browser. */
  private redirectToCanonical(d: ComboDetail) {
    const target = comboPath(d.combo);
    const [current, query] = this.router.url.split(/\?(.*)/s);
    if (current === target) return;
    const url = target + (query ? '?' + query : '');
    if (this.response) {
      this.response.status = 301;
      const headers = new Headers(this.response.headers);
      headers.set('Location', url);
      this.response.headers = headers;
    } else this.location.replaceState(url);
  }
}
