import { describe, expect, it } from 'vitest';
import type { BookInfo, CampaignSummary } from './flash-sale-api';
import {
  defaultCampaignId, discountPercent, parseBookCodes, repriceRows, Row, rowError, sortCampaigns, suggestedPrice,
} from './flash-sale-model';

const book = (over: Partial<BookInfo> = {}): BookInfo => ({
  bookCopyId: 'b1', bookCode: 'MM-1', title: 'A', coverUrl: null, weightG: 450,
  priceMinVnd: 50000, priceMaxVnd: 60000, publication: 'PUBLISHED', availability: 'AVAILABLE', ...over,
});
const row = (over: Partial<Row> = {}, b: Partial<BookInfo> = {}): Row =>
  ({ book: book(b), salePriceVnd: 30000, priceOverridden: false, ...over });
const camp = (id: number, state: CampaignSummary['state'], startsAt: string, endsAt: string): CampaignSummary =>
  ({ id, name: 'c' + id, startsAt, endsAt, state, bookCount: 0, pricePerKgVnd: null, version: 0 });

describe('flash sale model', () => {
  it('suggests price per kg rounded up to 1000', () => {
    expect(suggestedPrice(80000, 450)).toBe(36000);
    expect(suggestedPrice(80000, 451)).toBe(37000);
    expect(suggestedPrice(80000, null)).toBeNull();
    expect(suggestedPrice(null, 450)).toBeNull();
  });

  it('reprices only rows not overridden', () => {
    const rows = [row(), row({ salePriceVnd: 1000, priceOverridden: true })];
    const out = repriceRows(rows, 80000);
    expect(out[0].salePriceVnd).toBe(36000);
    expect(out[1]).toEqual(rows[1]);
    const cleared = repriceRows(rows, null);
    expect(cleared.map(r => r.priceOverridden)).toEqual([true, true]);
    expect(cleared.map(r => r.salePriceVnd)).toEqual([30000, 1000]);
  });

  it('parses codes', () => {
    expect(parseBookCodes('mm-1, MM-2\n\nmm-1  MM-3')).toEqual(['MM-1', 'MM-2', 'MM-3']);
    for (const empty of ['', '  \n\t', ' , ,']) expect(parseBookCodes(empty), JSON.stringify(empty)).toEqual([]);
  });

  it('sorts and picks default campaign', () => {
    const list = [
      camp(1, 'ENDED', '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z'),
      camp(2, 'UPCOMING', '2026-12-20T00:00:00Z', '2026-12-21T00:00:00Z'),
      camp(3, 'ENDED', '2026-02-01T00:00:00Z', '2026-02-02T00:00:00Z'),
      camp(4, 'RUNNING', '2026-12-01T00:00:00Z', '2026-12-30T00:00:00Z'),
      camp(5, 'UPCOMING', '2026-12-10T00:00:00Z', '2026-12-11T00:00:00Z'),
    ];
    expect(sortCampaigns(list).map(c => c.id)).toEqual([4, 5, 2, 3, 1]);
    expect(defaultCampaignId(list)).toBe(4);
    expect(defaultCampaignId(list.filter(c => c.state !== 'RUNNING'))).toBe(5);
    expect(defaultCampaignId([list[0]])).toBeNull();
  });

  it('reports row errors', () => {
    expect(rowError(row(), 'UPCOMING')).toBeNull();
    expect(rowError(row({}, { publication: 'HIDDEN' }), 'RUNNING')).toBe('Sách đang ẩn');
    expect(rowError(row({}, { availability: 'SOLD' }), 'RUNNING')).toBe('Sách đã hết hàng');
    expect(rowError(row({}, { priceMinVnd: null }), 'RUNNING')).toBe('Chưa có giá tham khảo');
    expect(rowError(row({ salePriceVnd: null }, { weightG: null }), 'RUNNING')).toBe('Chưa có trọng lượng — nhập giá tay');
    expect(rowError(row({ salePriceVnd: null }), 'RUNNING')).toBe('Nhập giá sale');
    expect(rowError(row({ salePriceVnd: 50000 }), 'RUNNING')).toBe('Giá sale phải thấp hơn giá gốc');
    expect(rowError(row({}, { publication: 'HIDDEN' }), 'ENDED')).toBeNull();
    expect(rowError(row({}, { availability: 'SOLD' }), 'RUNNING', true)).toBeNull();
    expect(rowError(row({}, { publication: 'HIDDEN' }), 'RUNNING', true)).toBeNull();
    expect(rowError(row({}, { availability: 'SOLD' }), 'UPCOMING', true)).toBe('Sách đã hết hàng');
    expect(rowError(row({ salePriceVnd: 50000 }), 'RUNNING', true)).toBe('Giá sale phải thấp hơn giá gốc');
  });

  it('computes discount percent', () => {
    expect(discountPercent(6000, 10000)).toBe(40);
  });
});
