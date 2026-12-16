import { orderIdOfCode, splitLines, splitNoteOrder, splitPreview, suggestedTransfer } from './order-split';

const item = (id: string, unitPriceVnd: number, quantity = 1): any => ({ id, titleSnapshot: 'Book ' + id, unitPriceVnd, quantity, unitWeightGrams: 100 });
const order = (paidAmount: number, shippingFee: number | null): any => ({
  shippingFee,
  totalQuantity: 2,
  items: [item('a', 700000), item('b', 500000)],
  totals: { goodsTotal: 1200000, paidAmount },
});
const lines = (o: any) => splitLines(o.items, new Set(['b']));

describe('order split', () => {
  it('takes every copy of the chosen lines in order', () => {
    expect(splitLines([item('a', 1, 2), item('b', 2, 3), item('c', 3)], new Set(['c', 'a']))).toEqual([
      { itemId: 'a', title: 'Book a', unitPriceVnd: 1, max: 2, quantity: 2 },
      { itemId: 'c', title: 'Book c', unitPriceVnd: 3, max: 1, quantity: 1 },
    ]);
  });
  it.each([
    [1200000, null, 500000],
    [1230000, 30000, 500000],
    [1200000, 30000, 470000],
    [100000, null, 0],
    [2000000, null, 500000],
  ])('received %s with shipping %s suggests %s', (paid, fee, expected) => {
    const o = order(paid, fee);
    expect(suggestedTransfer(o, lines(o))).toBe(expected);
  });
  it('previews both orders', () => {
    const o = order(1200000, null);
    expect(splitPreview(o, lines(o), 500000)).toEqual({ books: 1, booksLeft: 1, goods: 500000, goodsLeft: 700000, paidNew: 500000, paidLeft: 700000, dueNew: 0, dueLeft: 0 });
    const shipped = order(1200000, 30000);
    expect(splitPreview(shipped, lines(shipped), 0)).toMatchObject({ dueNew: 500000, dueLeft: -470000 });
  });
  it('reads the other order from a split note only', () => {
    expect(splitNoteOrder('Tách sang DH-000150: A ×1')).toEqual({ id: '150', code: 'DH-000150' });
    expect(splitNoteOrder('Tách từ DH-1000001: A ×1')).toEqual({ id: '1000001', code: 'DH-1000001' });
    expect(splitNoteOrder('Nhắc DH-000150')).toBeNull();
    expect(splitNoteOrder(null)).toBeNull();
    expect(orderIdOfCode('DH-000009')).toBe('9');
  });
});
