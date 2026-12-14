import { bookCodeFromParam, bookPath } from './book-url';

describe('book url', () => {
  it('prefers the readable slug and falls back to the code slug', () => {
    expect(bookPath({ slug: 'mm-000767', urlSlug: '365-stories-mm-000767' })).toBe('/sach/365-stories-mm-000767');
    expect(bookPath({ slug: 'mm-000767' })).toBe('/sach/mm-000767');
  });
  it('reads the code at the end of new, old and upper-case links', () => {
    expect(bookCodeFromParam('365-stories-and-rhymes-for-girls-mm-000767')).toBe('mm-000767');
    expect(bookCodeFromParam('mm-000767')).toBe('mm-000767');
    expect(bookCodeFromParam('MM-1000000')).toBe('mm-1000000');
    expect(bookCodeFromParam('khong-co-ma')).toBeNull();
    expect(bookCodeFromParam('mm-000767-extra')).toBeNull();
    expect(bookCodeFromParam(null)).toBeNull();
  });
});
