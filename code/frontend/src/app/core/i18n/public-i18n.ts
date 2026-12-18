import { DOCUMENT } from '@angular/common';
import { Injectable, afterNextRender, computed, inject, signal } from '@angular/core';
import {
  CATEGORY_LABELS,
  MEDIA_LABELS,
  formatPrice as formatViPrice,
  formatPriceRange as formatViPriceRange,
} from '../../features/admin/books/book-copy';
import { CategoryCode } from '../../features/admin/books/book.models';
import { PublicBook } from '../../features/catalogue/public.models';
import { SHOP_ADDRESS, SHOP_ADDRESS_EN } from '../../features/information/shop-info';
import { EN_CATALOGUE_MESSAGES, VI_CATALOGUE_MESSAGES } from './messages-catalogue';
import { EN_HOME_MESSAGES, VI_HOME_MESSAGES } from './messages-home';
import { EN_INFO_MESSAGES, VI_INFO_MESSAGES } from './messages-info';
import { EN_LAYOUT_MESSAGES, VI_LAYOUT_MESSAGES } from './messages-layout';
import { UI_LANG_KEY, UiLang } from './public-i18n.types';
import {
  BINDING_LABELS_EN,
  BINDING_LABELS_VI,
  CATEGORY_LABELS_EN,
  FEATURE_LABELS_EN,
  MEDIA_LABELS_EN,
} from './taxonomy-en';

export { UI_LANG_KEY } from './public-i18n.types';
export type { UiLang } from './public-i18n.types';

export const VI_MESSAGES = {
  layout: VI_LAYOUT_MESSAGES,
  home: VI_HOME_MESSAGES,
  catalogue: VI_CATALOGUE_MESSAGES,
  info: VI_INFO_MESSAGES,
} as const;

export const EN_MESSAGES = {
  layout: EN_LAYOUT_MESSAGES,
  home: EN_HOME_MESSAGES,
  catalogue: EN_CATALOGUE_MESSAGES,
  info: EN_INFO_MESSAGES,
} as const;

const enNumberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function formatLocalizedPrice(value: number | null, lang: UiLang = 'vi'): string {
  if (lang !== 'en-US') return formatViPrice(value);
  return value === null ? '—' : enNumberFormat.format(value) + ' VND';
}

export function formatLocalizedPriceRange(
  min: number | null,
  max: number | null,
  lang: UiLang = 'vi',
): string {
  if (lang !== 'en-US') return formatViPriceRange(min, max);
  if (min === null || max === null) return '—';
  return (
    (min === max
      ? enNumberFormat.format(min)
      : enNumberFormat.format(min) + ' – ' + enNumberFormat.format(max)) + ' VND'
  );
}

@Injectable({ providedIn: 'root' })
export class PublicI18n {
  private readonly doc = inject(DOCUMENT);
  private readonly current = signal<UiLang>('vi');

  readonly lang = this.current.asReadonly();
  readonly isEn = computed(() => this.current() === 'en-US');
  readonly t = computed(() => (this.current() === 'en-US' ? EN_MESSAGES : VI_MESSAGES));

  constructor() {
    afterNextRender(() => this.loadSaved());
  }

  private loadSaved(): void {
    try {
      const saved = this.doc.defaultView?.localStorage?.getItem(UI_LANG_KEY);
      if (saved === 'vi' || saved === 'en-US') {
        this.current.set(saved);
      }
    } catch {
      // Ignore storage access failures in private browsing.
    }
  }

  setLang(code: UiLang): void {
    this.current.set(code);
    try {
      this.doc.defaultView?.localStorage?.setItem(UI_LANG_KEY, code);
    } catch {
      // Ignore storage access failures in private browsing.
    }
  }

  reset(): void {
    this.current.set('vi');
    try {
      this.doc.defaultView?.localStorage?.removeItem(UI_LANG_KEY);
    } catch {
      // Ignore storage access failures.
    }
  }

  formatPrice(value: number | null): string {
    return formatLocalizedPrice(value, this.current());
  }

  formatPriceRange(min: number | null, max: number | null): string {
    return formatLocalizedPriceRange(min, max, this.current());
  }

  bookPrice(book: Pick<PublicBook, 'salePriceVnd' | 'priceMinVnd' | 'priceMaxVnd'>): string {
    return book.salePriceVnd !== null
      ? this.formatPrice(book.salePriceVnd)
      : this.formatPriceRange(book.priceMinVnd, book.priceMaxVnd);
  }

  categoryLabel(code: string | null | undefined, fallback?: string): string {
    if (!code) return this.t().catalogue.allBooksTitle;
    if (this.current() === 'en-US') {
      return CATEGORY_LABELS_EN[code as CategoryCode] ?? (fallback || code);
    }
    return fallback || CATEGORY_LABELS[code as CategoryCode] || this.t().catalogue.allBooksTitle;
  }

  bindingLabel(code: string | null | undefined): string {
    if (!code) return '';
    return this.current() === 'en-US'
      ? (BINDING_LABELS_EN[code] ?? '')
      : (BINDING_LABELS_VI[code] ?? '');
  }

  featureLabel(code: string, fallback: string): string {
    return this.current() === 'en-US' ? (FEATURE_LABELS_EN[code] ?? fallback) : fallback;
  }

  mediaLabel(role: string): string {
    if (this.current() === 'en-US') return MEDIA_LABELS_EN[role] ?? role;
    return MEDIA_LABELS[role as keyof typeof MEDIA_LABELS] ?? role;
  }

  shelfTitle(shelf: { title: string; href: string }): string {
    if (this.current() !== 'en-US') return shelf.title;
    if (shelf.href === '/sach') return 'New Arrivals';
    if (shelf.href.startsWith('/sach?')) {
      const cat = new URLSearchParams(shelf.href.split('?')[1]).get('category');
      if (cat) return this.categoryLabel(cat, shelf.title);
    }
    return shelf.title;
  }

  formatPolicyDate(ddMmYyyy: string): string {
    if (this.current() !== 'en-US') return ddMmYyyy;
    const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ddMmYyyy.trim());
    if (!match) return ddMmYyyy;
    const day = Number(match[1]);
    const monthName = EN_MONTHS[Number(match[2]) - 1];
    return monthName ? `${monthName} ${day}, ${match[3]}` : ddMmYyyy;
  }

  shopAddress(): string {
    return this.current() === 'en-US' ? SHOP_ADDRESS_EN : SHOP_ADDRESS;
  }
}
