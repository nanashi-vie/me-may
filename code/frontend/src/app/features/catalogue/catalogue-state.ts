import { ParamMap, Params } from '@angular/router';
import { AgeGroup, CategoryCode, CatalogueFilter, FlashSale, PublicBook } from './public.models';
import { AGE_LABELS, CATEGORY_LABELS } from '../admin/books/book-copy';
import { TaxonomyOption } from '../admin/books/book.models';
import { UiLang } from '../../core/i18n/public-i18n.types';
import { formatLocalizedPrice, formatLocalizedPriceRange } from '../../core/i18n/public-i18n';
import { CATEGORY_LABELS_EN } from '../../core/i18n/taxonomy-en';
export const DEFAULT_CATEGORIES: TaxonomyOption<CategoryCode>[] = Object.entries(CATEGORY_LABELS).map(
  ([code, label], sortOrder) => ({ code: code as CategoryCode, label, sortOrder }),
);
export const DEFAULT_AGE_GROUPS: TaxonomyOption<AgeGroup>[] = Object.entries(AGE_LABELS).map(
  ([code, label], sortOrder) => ({ code: code as AgeGroup, label, sortOrder }),
);
export const PRICE_RANGES = ['UNDER_30K', 'FROM_30K_TO_50K', 'FROM_50K_TO_100K', 'FROM_100K'] as const;
const READING_LEVELS = ['PRE_A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export function categoryLabel(
  code: string,
  list: TaxonomyOption<CategoryCode>[] = DEFAULT_CATEGORIES,
  lang: UiLang = 'vi',
) {
  if (lang === 'en-US') {
    return (
      CATEGORY_LABELS_EN[code as CategoryCode] ||
      list.find((c) => c.code === code)?.label ||
      'All Books'
    );
  }
  return list.find((c) => c.code === code)?.label || CATEGORY_LABELS[code as CategoryCode] || 'Tất cả sách';
}
export function readFilters(p: ParamMap): CatalogueFilter {
  const category = (p.get('category') || '') in CATEGORY_LABELS ? p.get('category')! : '';
  const page = Number(p.get('page') || 1);
  const topic = [
    ...new Set(
      p
        .getAll('topic')
        .flatMap((v) => v.split(','))
        .map((v) => v.trim().toLowerCase())
        .filter((v) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v)),
    ),
  ];
  const pick = (key: string, valid: (value: string) => boolean) => [...new Set(p.getAll(key).filter(valid))];
  return {
    q: (p.get('q') || '').trim().slice(0, 200),
    category,
    binding:
      category !== 'BOARD_BOOK' && ['PAPERBACK', 'HARDCOVER'].includes(p.get('binding') || '')
        ? p.get('binding')!
        : '',
    age: pick('age', (a) => a in AGE_LABELS),
    price: pick('price', (v) => (PRICE_RANGES as readonly string[]).includes(v)),
    level: pick('level', (v) => READING_LEVELS.includes(v)),
    feature: pick('feature', (v) => /^[A-Z][A-Z0-9_]*$/.test(v)).slice(0, 20),
    topic,
    sort: ['price_asc', 'price_desc'].includes(p.get('sort') || '') ? p.get('sort')! : 'newest',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}
export function filterParams(f: CatalogueFilter): Params {
  return {
    ...(f.q ? { q: f.q } : {}),
    ...(f.category ? { category: f.category } : {}),
    ...(f.category !== 'BOARD_BOOK' && f.binding ? { binding: f.binding } : {}),
    ...(f.age.length ? { age: f.age } : {}),
    ...(f.price.length ? { price: f.price } : {}),
    ...(f.level.length ? { level: f.level } : {}),
    ...(f.feature.length ? { feature: f.feature } : {}),
    ...(f.topic.length ? { topic: f.topic } : {}),
    ...(f.sort !== 'newest' ? { sort: f.sort } : {}),
    ...(f.page > 1 ? { page: f.page } : {}),
  };
}
export function cleanCredit(value: string | null | undefined): string {
  const trimmed = (value ?? '').trim();
  return !trimmed || /^unknown$/i.test(trimmed) ? '' : trimmed;
}
export function cleanMetaDescription(
  text: string | null | undefined,
  fallback: string,
  max = 160,
): string {
  const normalized = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return fallback;
  if (normalized.length <= max) return normalized;
  const slice = normalized.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > max / 2 ? slice.slice(0, lastSpace) : slice).trimEnd() + '…';
}
export function bookTitle(b: PublicBook) {
  return [
    b.title,
    cleanCredit(b.publisher),
    cleanCredit(b.author),
    b.ageGroups.map((a) => AGE_LABELS[a]).join(', '),
  ]
    .filter(Boolean)
    .join(' | ');
}
export function enquiryText(b: PublicBook, url: string, lang: UiLang = 'vi') {
  if (lang === 'en-US') {
    return `Hi Mẹ Mây, I'd like to ask about this book and see real photos/videos:\n${b.bookCode} | ${b.title}\nReference price: ${bookPrice(b, lang)}\n${url}\nPlease confirm its condition and final price.`;
  }
  return `Tôi muốn hỏi thêm và xem ảnh/video thật của cuốn:\n${b.bookCode} | ${b.title}\nGiá tham khảo: ${bookPrice(b, lang)}\n${url}\nNhờ tiệm xác nhận tình trạng và giá cụ thể.`;
}
export function wishlistEnquiryText(
  books: readonly PublicBook[],
  origin: string,
  pathFn: (b: PublicBook) => string,
  lang: UiLang = 'vi',
) {
  const lines = books
    .map((b) => `${b.bookCode} | ${b.title} | ${bookPrice(b, lang)} | ${origin}${pathFn(b)}`)
    .join('\n');
  if (lang === 'en-US') {
    return `Hi Mẹ Mây, I'd like to enquire about these books:\n${lines}\nPlease confirm availability and final prices. Enquiring does not reserve books.`;
  }
  return `Tôi muốn hỏi mua các cuốn sách sau:\n${lines}\nNhờ tiệm xác nhận còn sách và giá cụ thể. Liên hệ không giữ sách.`;
}
export function countdownParts(ms: number): [string, string, string] {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) =>
    String(n).padStart(2, '0'),
  ) as [string, string, string];
}
export function countdown(ms: number) {
  return countdownParts(ms).join(':');
}
/** Days, hours, minutes, seconds for countdowns that can exceed one day. */
export function countdownDayParts(ms: number): [string, string, string, string] {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const days = String(Math.floor(seconds / 86400)).padStart(2, '0');
  return [days, ...countdownParts((seconds % 86400) * 1000)] as [string, string, string, string];
}
const VI_WEEKDAYS = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Bắt đầu lúc 20:00, thứ Sáu 12/12" (or EN equivalent) in Asia/Ho_Chi_Minh (UTC+7, no DST) for any browser zone. */
export function saleStartLabel(iso: string, lang: UiLang = 'vi') {
  const d = new Date(Date.parse(iso) + 7 * 3_600_000);
  const two = (n: number) => String(n).padStart(2, '0');
  const hhmm = `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
  if (lang === 'en-US') {
    return `Starts at ${hhmm}, ${EN_WEEKDAYS[d.getUTCDay()]}, ${EN_SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  }
  return `Bắt đầu lúc ${hhmm}, ${VI_WEEKDAYS[d.getUTCDay()]} ${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}`;
}
/** Next instant at which the public Flash Sale state changes: running end, else upcoming start. */
export function saleBoundary(s: FlashSale | null) {
  return s?.endsAt ?? s?.upcoming?.startsAt ?? null;
}
/** Random 1–3 s back-off so open pages do not all re-fetch at the same instant. */
export function saleRefreshDelay() {
  return 1000 + Math.floor(Math.random() * 2001);
}
export function discountPercent(b: PublicBook): number | null {
  if (b.salePriceVnd === null || !b.priceMaxVnd || b.salePriceVnd >= b.priceMaxVnd) return null;
  const pct = Math.round((1 - b.salePriceVnd / b.priceMaxVnd) * 100);
  return pct > 0 ? pct : null;
}
export function effectiveBook(b: PublicBook, now: number): PublicBook {
  return b.saleEndsAt && now >= Date.parse(b.saleEndsAt)
    ? { ...b, priceMinVnd: null, priceMaxVnd: null, salePriceVnd: null }
    : b;
}

export function bookPrice(b: PublicBook, lang: UiLang = 'vi') {
  return b.salePriceVnd !== null
    ? formatLocalizedPrice(b.salePriceVnd, lang)
    : formatLocalizedPriceRange(b.priceMinVnd, b.priceMaxVnd, lang);
}

export function publicMediaUrl(media: PublicBook['media'][number], size: 320 | 640, format: 'jpg' | 'webp') {
  const params = new URLSearchParams({ size: String(size), format });
  if (media.cacheKey) params.set('v', media.cacheKey);
  return media.contentPath + '?' + params.toString();
}

/** One 320 px file per format, for covers drawn at thumbnail size; media without a 320 file falls back to the card picture. */
export function publicThumb(media: PublicBook['media'][number]) {
  const url = (format: 'jpg' | 'webp') =>
    media.imageVariants
      ? media.imageVariants.find((v) => v.size === 320 && v.format === format)?.url
      : publicMediaUrl(media, 320, format);
  const src = url('jpg'), webp = url('webp');
  return src && webp ? { src, jpeg: null, webp } : publicPicture(media);
}

export function publicPicture(media: PublicBook['media'][number], detail = false) {
  const localVariants = media.imageVariants;
  if (!localVariants) {
    const sizes = [320, 640] as const;
    return {
      src: publicMediaUrl(media, detail ? 640 : 320, 'jpg'),
      jpeg: sizes.map(size => publicMediaUrl(media, size, 'jpg') + ' ' + size + 'w').join(', '),
      webp: sizes.map(size => publicMediaUrl(media, size, 'webp') + ' ' + size + 'w').join(', '),
    };
  }
  const preferred = detail ? [480, 1400] : [480];
  const pick = (format: 'jpg' | 'webp') => {
    const variants = localVariants.filter(v => v.format === format).sort((a, b) => a.size - b.size);
    const matches = variants.filter(v => preferred.includes(v.size));
    if (matches.length) return [...new Map(matches.map(v => [v.width, v])).values()];
    const fallback = detail ? variants.at(-1) : variants[0];
    return fallback ? [fallback] : [];
  };
  const jpeg = pick('jpg'), webp = pick('webp');
  const srcset = (variants: typeof jpeg) => variants.map(v => v.url + ' ' + v.width + 'w').join(', ') || null;
  const fallback = jpeg.length ? jpeg : webp;
  return { src: (detail ? fallback.at(-1) : fallback[0])?.url, jpeg: srcset(fallback), webp: srcset(webp) };
}
