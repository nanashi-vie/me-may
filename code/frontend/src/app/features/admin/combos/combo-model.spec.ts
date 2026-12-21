import { comboTotals, descriptionWarning, ComboBook } from './combo-model';

const book = (referenceVnd: number | null): ComboBook => ({
  bookCopyId: '1', bookCode: 'MM-000001', title: 'A', coverUrl: null, priceMinVnd: referenceVnd,
  priceMaxVnd: referenceVnd, salePriceVnd: null, referenceVnd, weightG: null, stock: 1,
  publication: 'PUBLISHED', trashed: false, sharedWith: [],
});

describe('comboTotals', () => {
  it('computes reference, saving and percent', () => {
    expect(comboTotals([book(250000), book(150000)], 350000)).toEqual({
      reference: 400000, saving: 50000, percent: 12.5,
    });
  });
  it('gives null for all three when a book has no price', () => {
    expect(comboTotals([book(250000), book(null)], 350000)).toEqual({
      reference: null, saving: null, percent: null,
    });
  });
  it('has no saving when the price is not lower', () => {
    expect(comboTotals([book(100000)], 100000).saving).toBeNull();
    expect(comboTotals([book(100000)], null).percent).toBeNull();
  });
});

describe('descriptionWarning', () => {
  it('warns about a book count', () => {
    expect(descriptionWarning('Bộ 5 cuốn về biển', [])).toMatch(/cuốn/);
  });
  it('warns about a source book title', () => {
    expect(descriptionWarning('Có Counting Stars cho bé', ['Counting Stars'])).toMatch(/Counting Stars/);
  });
  it('accepts an ordinary description', () => {
    expect(descriptionWarning('Bộ sách nhẹ nhàng cho bé', ['Counting Stars'])).toBeNull();
  });
});
