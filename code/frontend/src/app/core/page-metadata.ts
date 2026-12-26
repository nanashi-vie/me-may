import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { PUBLIC_SITE_ORIGIN } from '../features/catalogue/public-api';
import { PublicI18n } from './i18n/public-i18n';

/** Browser title of a public page named after its content: `<name> | Mẹ Mây`. */
export function siteTitle(name: string): string {
  return name + ' | Mẹ Mây';
}

/** Shared for a page that has no photo of its own; messaging apps show no picture without one. */
const SHOP_IMAGE = { path: '/og-default.jpg', width: '1200', height: '630' };

@Injectable({ providedIn: 'root' })
export class PageMetadata {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly i18n = inject(PublicI18n);

  private readonly origin = inject(PUBLIC_SITE_ORIGIN);

  unavailable(status: number) {
    const l = this.i18n.t().layout;
    if (status === 404) this.admin(l.metaNotFound);
    else this.temporaryError(l.metaUnavailable);
  }

  temporaryError(title: string) {
    this.title.setTitle(title);
    this.meta.removeTag('name="robots"');
    this.clearPublicTags();
  }

  admin(title: string) {
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow, nosnippet' });
    this.clearPublicTags();
  }

  private clearPublicTags() {
    for (const selector of [
      'name="description"',
      'property="og:title"',
      'property="og:description"',
      'property="og:type"',
      'property="og:image"',
      'property="og:image:width"',
      'property="og:image:height"',
      'property="og:url"',
      'property="og:site_name"',
      'property="og:locale"',
      'name="twitter:card"',
    ])
      this.meta.removeTag(selector);
    this.document.querySelector('link[rel="canonical"]')?.remove();
  }

  set(
    title: string,
    description: string,
    path: string,
    image?: string,
    options?: { robots?: string },
  ) {
    if (options?.robots) this.meta.updateTag({ name: 'robots', content: options.robots });
    else this.meta.removeTag('name="robots"');
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    let canonical = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = this.origin + path;
    this.meta.updateTag({ property: 'og:url', content: canonical.href });
    this.meta.updateTag({ property: 'og:site_name', content: 'Mẹ Mây' });
    this.meta.updateTag({ property: 'og:locale', content: 'vi_VN' });
    this.meta.updateTag({ property: 'og:image', content: this.origin + (image ?? SHOP_IMAGE.path) });
    // A book or combo photo stands upright, so the wide card would crop it.
    this.meta.updateTag({ name: 'twitter:card', content: image ? 'summary' : 'summary_large_image' });
    if (image) {
      this.meta.removeTag('property="og:image:width"');
      this.meta.removeTag('property="og:image:height"');
    } else {
      this.meta.updateTag({ property: 'og:image:width', content: SHOP_IMAGE.width });
      this.meta.updateTag({ property: 'og:image:height', content: SHOP_IMAGE.height });
    }
  }
}
