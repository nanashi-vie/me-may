import { comboCodeFromParam, comboEnquiryText, comboPath } from './combo-url';
import { card } from './combo-test-data';

describe('combo urls', () => {
  it('reads the CB code at the end of the slug and ignores book codes', () => {
    expect(comboCodeFromParam('sach-dong-vat-cb-000001')).toBe('cb-000001');
    expect(comboCodeFromParam('CB-000007')).toBe('cb-000007');
    expect(comboCodeFromParam('mm-000001')).toBeNull();
    expect(comboCodeFromParam(null)).toBeNull();
  });
  it('builds the readable path', () => {
    expect(comboPath({ urlSlug: 'combo-bien-xanh-cb-000001' })).toBe('/combo-sach/combo-bien-xanh-cb-000001');
  });
  it('writes the enquiry with code, name, combo price and link in both languages', () => {
    const url = 'https://memay.test/combo-sach/combo-bien-xanh-cb-000001';
    for (const lang of ['vi', 'en-US'] as const) {
      const text = comboEnquiryText(card(), url, lang);
      expect(text).toContain('CB-000001');
      expect(text).toContain('Combo biển xanh');
      expect(text).toContain(url);
      expect(text).toMatch(/350[.,]000/);
      expect(text).not.toMatch(/%|còn hàng|hết hàng|in stock|out of stock/i);
    }
  });
});
