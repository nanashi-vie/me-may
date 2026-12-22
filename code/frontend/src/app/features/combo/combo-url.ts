import { UiLang } from '../../core/i18n/public-i18n.types';
import { formatLocalizedPrice } from '../../core/i18n/public-i18n';
import { ComboCard } from '../catalogue/public.models';

/** Public combo path: `/combo-sach/<name>-cb-000001`. The API is keyed by the code. */
export function comboPath(c: { urlSlug: string }): string {
  return '/combo-sach/' + c.urlSlug;
}

/** The combo code at the end of a `/combo-sach/:slug` parameter, lowercased; a book code gives null. */
export function comboCodeFromParam(param: string | null): string | null {
  return param?.match(/(cb-\d+)$/i)?.[1].toLowerCase() ?? null;
}

export function comboEnquiryText(c: ComboCard, url: string, lang: UiLang = 'vi'): string {
  const price = formatLocalizedPrice(c.priceVnd, lang);
  if (lang === 'en-US') {
    return `Hi Mẹ Mây, I'd like to ask about this combo and see real photos:\n${c.code} | ${c.name}\nCombo price: ${price}\n${url}\nPlease confirm the books and the final price.`;
  }
  return `Tôi muốn hỏi thêm và xem ảnh thật của combo:\n${c.code} | ${c.name}\nGiá combo: ${price}\n${url}\nNhờ tiệm xác nhận sách trong combo và giá cụ thể.`;
}

/** Widths up to 1600: the 3200px file is several MB, too heavy for the little extra detail on very dense screens. */
export function comboSrcset(image: { srcset: string }): string {
  return image.srcset.split(', ').filter((entry) => !entry.endsWith(' 3200w')).join(', ');
}

/** The 800px WebP of a combo photo, for cards and thumbnails. */
export function comboSmallSrc(image: { src: string }): string {
  return image.src.replace('size=1600', 'size=800');
}
