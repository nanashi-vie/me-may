import { calculatedBookPrices } from '../books/book-pricing';
import type { BookInfo, CampaignSummary } from './flash-sale-api';

export type CampaignState = 'UPCOMING' | 'RUNNING' | 'ENDED';
export interface Row {
  book: BookInfo;
  salePriceVnd: number | null;
  priceOverridden: boolean;
}

export function sortCampaigns(list: CampaignSummary[]): CampaignSummary[] {
  const rank = { RUNNING: 0, UPCOMING: 1, ENDED: 2 } as const;
  const time = (value: string) => Date.parse(value);
  return [...list].sort((a, b) =>
    rank[a.state] - rank[b.state] ||
    (a.state === 'ENDED' ? time(b.endsAt) - time(a.endsAt) : time(a.startsAt) - time(b.startsAt)));
}

export function defaultCampaignId(list: CampaignSummary[]): number | null {
  const sorted = sortCampaigns(list);
  return (sorted.find(c => c.state === 'RUNNING') ?? sorted.find(c => c.state === 'UPCOMING'))?.id ?? null;
}

export function parseBookCodes(text: string): string[] {
  const codes = text.split(/[\s,]+/).map(code => code.trim().toUpperCase()).filter(Boolean);
  return [...new Set(codes)];
}

/** Server errors name rows by position: drops those of the removed row and moves the later ones up. */
export function errorsWithoutRow(errors: Record<string, string[]>, index: number): Record<string, string[]> {
  return Object.fromEntries(Object.entries(errors).flatMap(([key, value]) => {
    const [, at, field] = /^items\[(\d+)\](.*)$/.exec(key) ?? [];
    if (at === undefined || Number(at) < index) return [[key, value]];
    return Number(at) === index ? [] : [[`items[${Number(at) - 1}]${field}`, value]];
  }));
}

export function suggestedPrice(pricePerKg: number | null, weightG: number | null): number | null {
  if (pricePerKg === null || weightG === null) return null;
  return calculatedBookPrices(pricePerKg, weightG)?.priceMinVnd ?? null;
}

export function repriceRows(rows: Row[], pricePerKg: number | null): Row[] {
  if (pricePerKg === null) return rows.map(row => ({ ...row, priceOverridden: true }));
  return rows.map(row => row.priceOverridden
    ? row
    : { ...row, salePriceVnd: suggestedPrice(pricePerKg, row.book.weightG) });
}

/** `kept`: the row was already saved in this running campaign, so sold or hidden books stay allowed. */
export function rowError(row: Row, state: CampaignState, kept = false): string | null {
  if (state === 'ENDED') return null;
  const { book, salePriceVnd } = row;
  const exempt = kept && state === 'RUNNING';
  if (!exempt && book.publication !== 'PUBLISHED') return 'Sách đang ẩn';
  if (!exempt && book.availability !== 'AVAILABLE') return 'Sách đã hết hàng';
  if (book.priceMinVnd === null) return 'Chưa có giá tham khảo';
  if (salePriceVnd === null) return book.weightG === null ? 'Chưa có trọng lượng — nhập giá tay' : 'Nhập giá sale';
  if (salePriceVnd >= book.priceMinVnd) return 'Giá sale phải thấp hơn giá gốc';
  return null;
}

export function discountPercent(sale: number, priceMin: number): number {
  return Math.floor((1 - sale / priceMin) * 100);
}
