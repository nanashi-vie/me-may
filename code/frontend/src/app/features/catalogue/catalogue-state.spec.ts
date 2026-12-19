import { convertToParamMap } from '@angular/router';
import {
  readFilters,
  saleStartLabel,
  countdownDayParts,
  filterParams,
  bookTitle,
  cleanMetaDescription,
  enquiryText,
  countdown,
  countdownParts,
  discountPercent,
  effectiveBook,
} from './catalogue-state';
import { PublicBook } from './public.models';
it.each(['READING_PRACTICE','COOKING_CRAFT_ACTIVITY','BIBLE'])('preserves the new category %s through URL filters',(category)=>{
  const filters=readFilters(convertToParamMap({category,binding:'HARDCOVER'}));
  expect(filters.category).toBe(category);expect(filters.binding).toBe('HARDCOVER');
  expect(filterParams(filters)['category']).toBe(category);
});
const book: PublicBook = {
  id: '1',
  bookCode: 'MM-000001',
  slug: 'mm-000001',
  title: 'A book',
  publisher: null,
  author: 'Author',
  ageGroups: ['AGE_4_6'],
  categoryCode: 'BOARD_BOOK',
  binding: null,
  conditionGrade: null,
  conditionNote: 'Thực tế',
  priceMinVnd:10000,priceMaxVnd:10000,weightG:250,salePriceVnd:7000,
  saleEndsAt: '2026-10-23T13:00:00Z',
  description: null,
  readingLevel: null,
  readingVideoUrl: null,
  availability: 'AVAILABLE',
  variants: [{id:'default',name:null,available:true}],
  media: [],
};
describe('Public catalogue state', () => {
  it('normalizes invalid filters and drops binding for an invalid category', () => {
    expect(
      readFilters(
        convertToParamMap({
          category: 'BOARD_BOOK',
          binding: 'HARDCOVER',
          age: ['AGE_4_6', 'BAD', 'AGE_4_6'],
          page: '-2',
          sort: 'bad',
        }),
      ),
    ).toEqual({
      q: '',
      category: 'BOARD_BOOK',
      binding: '',
      age: ['AGE_4_6'],
      price: [],
      level: [],
      feature: [],
      topic: [],
      sort: 'newest',
      page: 1,
    });
    expect(
      readFilters(convertToParamMap({ topic: ['the-thao,cong-chua', 'the-thao', 'BAD!'] })).topic,
    ).toEqual(['the-thao', 'cong-chua']);
    expect(
      filterParams({ ...readFilters(convertToParamMap({})), topic: ['the-thao', 'khung-long'] }),
    ).toEqual({ topic: ['the-thao', 'khung-long'] });
    expect(readFilters(convertToParamMap({ page: '2.5', category: 'INVALID' })).page).toBe(1);
    expect(
      filterParams({ ...readFilters(convertToParamMap({})), q: 'MM-000001', page: 2 }),
    ).toEqual({ q: 'MM-000001', page: 2 });
  });
  it('round-trips price, level and feature, and keeps binding without a category', () => {
    const params = { binding: 'HARDCOVER', price: ['UNDER_30K', 'FROM_100K'], level: ['A1'], feature: ['FLAP', 'POP_UP'] };
    expect(filterParams(readFilters(convertToParamMap(params)))).toEqual(params);
    expect(
      filterParams(readFilters(convertToParamMap({ price: ['CHEAP', 'UNDER_30K', 'UNDER_30K'], level: 'Z9', feature: "x'--" }))),
    ).toEqual({ price: ['UNDER_30K'] });
  });
  it('joins only populated title fields without excess separators', () => {
    expect(bookTitle(book)).toBe('A book | Author | 4–6');
    expect(bookTitle({ ...book, publisher: 'Unknown', author: ' unknown ' })).toBe('A book | 4–6');
  });
  it('cleans meta descriptions by collapsing whitespace and truncating at word boundaries', () => {
    expect(cleanMetaDescription('  Line 1\n\nLine 2  ', 'Fallback')).toBe('Line 1 Line 2');
    expect(cleanMetaDescription('   ', 'Fallback')).toBe('Fallback');
    const longText = 'One two three four five six seven eight nine ten';
    expect(cleanMetaDescription(longText, 'Fallback', 20)).toBe('One two three four…');
  });
  it('uses the confirmed price and the same wording whether or not the book is in stock', () => {
    expect(enquiryText(book, 'http://localhost:4200/sach/mm-000001')).toContain('7.000 đ');
    expect(enquiryText(book, 'http://localhost:4200/sach/mm-000001', 'en-US')).toContain('7,000 VND');
    expect(enquiryText(book, 'http://localhost:4200/sach/mm-000001', 'en-US')).toContain('Reference price:');
    expect(
      enquiryText({ ...book, availability: 'SOLD' }, 'http://localhost:4200/sach/mm-000001'),
    ).toBe(enquiryText(book, 'http://localhost:4200/sach/mm-000001'));
  });
  it('does not claim sale prices after expiry while awaiting server refresh', () => {
    expect(effectiveBook(book, Date.parse('2026-10-23T13:00:00Z')).priceMinVnd).toBeNull();
    expect(effectiveBook(book, Date.parse('2026-10-23T12:00:00Z')).salePriceVnd).toBe(7000);
    expect(countdown(90061000)).toBe('25:01:01');
    expect(countdown(-1)).toBe('00:00:00');
    expect(countdownParts(90061000)).toEqual(['25', '01', '01']);
    expect(countdownParts(-1)).toEqual(['00', '00', '00']);
  });
  it('calculates rounded discount percentage against priceMaxVnd and hides invalid or expired discounts', () => {
    expect(discountPercent({ ...book, priceMinVnd: 20000, priceMaxVnd: 40000, salePriceVnd: 18000 })).toBe(55);
    expect(discountPercent({ ...book, priceMinVnd: 59000, priceMaxVnd: 59000, salePriceVnd: 15000 })).toBe(75);
    expect(discountPercent({ ...book, salePriceVnd: null })).toBeNull();
    expect(discountPercent({ ...book, priceMaxVnd: 10000, salePriceVnd: 10000 })).toBeNull();
    expect(discountPercent(effectiveBook(book, Date.parse('2026-10-23T13:00:00Z')))).toBeNull();
  });
});

describe('Flash Sale countdown helpers', () => {
  it('formats the start line in Asia/Ho_Chi_Minh regardless of the browser zone', () => {
    expect(saleStartLabel('2025-12-12T13:00:00Z')).toBe('Bắt đầu lúc 20:00, thứ Sáu 12/12');
    expect(saleStartLabel('2025-12-13T17:30:00Z')).toBe('Bắt đầu lúc 00:30, Chủ nhật 14/12');
    expect(saleStartLabel('2025-12-12T13:00:00Z', 'en-US')).toBe('Starts at 20:00, Fri, Dec 12');
  });
  it('splits long countdowns into days, hours, minutes, seconds', () => {
    expect(countdownDayParts(((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000)).toEqual(['02', '03', '04', '05']);
    expect(countdownDayParts(-1)).toEqual(['00', '00', '00', '00']);
  });
});
