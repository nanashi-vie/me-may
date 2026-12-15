import { OrderDetail, OrderItem, ItemDraft } from './order-models';
import {
  changeKeys,
  changesOf,
  correctionSummary,
  rowState,
  stageAdd,
  stageRemove,
  stageUpdate,
  startRows,
  stockNeed,
  undoRemove,
} from './order-correction';

const item = (id: string, over: Partial<OrderItem> = {}): OrderItem => ({
  id,
  sourceType: 'CATALOG',
  bookCopyId: 'b' + id,
  listingId: 'l' + id,
  bookCodeSnapshot: 'MM-00000' + id,
  titleSnapshot: 'Book ' + id,
  unitPriceVnd: 100000,
  quantity: 1,
  unitWeightGrams: 250,
  addedAt: '2026-12-01T00:00:00Z',
  soldOn: '2026-12-01',
  lotLabel: null,
  flashSaleCampaignId: null,
  flashSaleCampaignName: null,
  categoryCode: null,
  categoryName: null,
  ...over,
});
const draftOf = (i: OrderItem, over: Partial<ItemDraft> = {}): ItemDraft => ({
  sourceType: i.sourceType,
  bookCopyId: i.bookCopyId,
  title: null,
  unitPriceVnd: i.unitPriceVnd,
  quantity: i.quantity,
  unitWeightGrams: i.unitWeightGrams,
  matchConfirmation: null,
  soldOn: i.soldOn,
  lotLabel: i.lotLabel,
  categoryCode: i.categoryCode,
  ...over,
});
const order = (items: OrderItem[], paid = 300000): OrderDetail =>
  ({
    items,
    totals: { goodsTotal: 300000, orderTotal: 300000, paidAmount: paid, subtotal: 300000 },
  }) as unknown as OrderDetail;

describe('order correction rows', () => {
  const a = item('1'),
    b = item('2', { unitPriceVnd: 200000 });

  it('starts with every line unchanged and no changes', () => {
    const rows = startRows(order([a, b]));
    expect(rows.map(rowState)).toEqual(['same', 'same']);
    expect(changesOf(rows)).toEqual([]);
  });

  it('removes an old line until undone, and drops a new line at once', () => {
    let rows = stageRemove(startRows(order([a, b])), '1');
    expect(rowState(rows[0])).toBe('removed');
    expect(changesOf(rows)).toEqual([{ op: 'REMOVE', itemId: '1' }]);
    rows = undoRemove(rows, '1');
    expect(changesOf(rows)).toEqual([]);
    rows = stageAdd(rows, draftOf(item('3')), item('new'));
    const added = rows.at(-1)!;
    expect(rowState(added)).toBe('added');
    rows = stageRemove(rows, added.key);
    expect(rows).toHaveLength(2);
  });

  it('sends an update only when something differs, removals first and additions last', () => {
    let rows = startRows(order([a, b]));
    rows = stageUpdate(rows, '2', draftOf(b), b);
    expect(changesOf(rows)).toEqual([]);
    rows = stageAdd(rows, draftOf(item('3')), item('new'));
    rows = stageUpdate(rows, '2', draftOf(b, { quantity: 2 }), { ...b, quantity: 2 });
    rows = stageRemove(rows, '1');
    expect(rowState(rows[1])).toBe('updated');
    expect(changesOf(rows).map((c) => c.op)).toEqual(['REMOVE', 'UPDATE', 'ADD']);
  });

  it('counts copies beyond what the order held, ignoring the line being edited', () => {
    let rows = startRows(order([a]));
    rows = stageAdd(rows, draftOf(a, { quantity: 2 }), { ...a, id: 'x', quantity: 2 });
    expect(stockNeed(rows, 'b1', null, 1)).toBe(3);
    expect(stockNeed(rows, 'b1', rows[1].key, 3)).toBe(3);
    expect(stockNeed(rows, 'b1', '1', 1)).toBe(2);
    expect(stockNeed(rows, 'b9', null, 1)).toBe(1);
  });

  it('summarises money and stock of a removed line', () => {
    const rows = stageRemove(startRows(order([a, b])), '1');
    const s = correctionSummary(order([a, b]), rows);
    expect(s.totalBefore).toBe(300000);
    expect(s.totalAfter).toBe(200000);
    expect(s.due).toBe(-100000);
    expect(s.stock).toEqual([{ bookCode: 'MM-000001', title: 'Book 1', delta: 1, restock: 0 }]);
    expect(s.lines).toEqual(['Bỏ Book 1 x1']);
  });

  it('describes field changes of an updated line', () => {
    const rows = stageUpdate(startRows(order([a])), '1', draftOf(a, { quantity: 2, unitPriceVnd: 90000 }), {
      ...a,
      quantity: 2,
      unitPriceVnd: 90000,
    });
    const s = correctionSummary(order([a], 100000), rows);
    expect(s.lines).toEqual(['Book 1: Số lượng 1 → 2; Đơn giá 100.000đ → 90.000đ']);
    expect(s.stock).toEqual([{ bookCode: 'MM-000001', title: 'Book 1', delta: -1, restock: 0 }]);
    expect(s.totalAfter).toBe(380000);
    expect(s.due).toBe(280000);
  });

  it('keeps one quick restock per book, sized to what the rows still miss', () => {
    const c = item('5', { bookCopyId: 'b5', bookCodeSnapshot: 'MM-000005', titleSnapshot: 'Book 5' });
    const withRestock = (add: number) => draftOf(c, { addStock: add, expectedStock: 0, expectedReserved: 0 });
    let rows = startRows(order([a]));
    rows = stageAdd(rows, withRestock(1), { ...c, id: '' });
    rows = stageAdd(rows, withRestock(2), { ...c, id: '' });
    const restocks = () => rows.map((r) => r.line?.addStock ?? null);
    expect(restocks()).toEqual([null, 2, null]);
    rows = stageRemove(rows, rows[1].key);
    expect(restocks()).toEqual([null, 1]);
  });

  it('counts a quick restock in the stock summary', () => {
    const c = item('5', { bookCopyId: 'b5', bookCodeSnapshot: 'MM-000005', titleSnapshot: 'Book 5' });
    const rows = stageAdd(startRows(order([a])), draftOf(c, { addStock: 1, expectedStock: 0, expectedReserved: 0 }), { ...c, id: '' });
    expect(correctionSummary(order([a]), rows).stock).toEqual([{ bookCode: 'MM-000005', title: 'Book 5', delta: 0, restock: 1 }]);
  });

  it('names the row behind each change, in the order changes are sent', () => {
    let rows = startRows(order([a, b]));
    rows = stageAdd(rows, draftOf(item('3')), item('new'));
    rows = stageUpdate(rows, '2', draftOf(b, { quantity: 2 }), { ...b, quantity: 2 });
    rows = stageRemove(rows, '1');
    expect(changeKeys(rows)).toEqual(['1', '2', rows[2].key]);
  });

  it('brings a restock back when the need grows again after dropping to nothing', () => {
    const old = item('7', { bookCopyId: 'b5', bookCodeSnapshot: 'MM-000005', quantity: 2 });
    const c = item('5', { bookCodeSnapshot: 'MM-000005', quantity: 3 });
    let rows = startRows(order([old]));
    rows = stageAdd(rows, draftOf(c, { addStock: 2, expectedStock: 1, expectedReserved: 0 }), { ...c, id: '' });
    rows = stageRemove(rows, '7');
    expect(rows[1].line?.addStock ?? null).toBeNull();
    rows = undoRemove(rows, '7');
    expect(rows[1].line).toEqual(expect.objectContaining({ addStock: 2, expectedStock: 1, expectedReserved: 0 }));
  });

  it('keeps a restock when its row is edited again without one', () => {
    const c = item('5');
    let rows = stageAdd(startRows(order([a])), draftOf(c, { addStock: 1, expectedStock: 0, expectedReserved: 0 }), { ...c, id: '' });
    rows = stageUpdate(rows, rows[1].key, draftOf(c, { unitPriceVnd: 90000 }), { ...c, unitPriceVnd: 90000 });
    expect(rows[1].line).toEqual(expect.objectContaining({ unitPriceVnd: 90000, addStock: 1, expectedStock: 0 }));
  });

  it('uses the newest stock reading of a book', () => {
    const c = item('5');
    let rows = stageAdd(startRows(order([a])), draftOf(c, { addStock: 1, expectedStock: 0, expectedReserved: 0 }), { ...c, id: '' });
    rows = stageAdd(rows, draftOf(c, { quantity: 2, addStock: 1, expectedStock: 2, expectedReserved: 1 }), { ...c, id: '' });
    expect(rows.map((r) => r.line?.addStock ?? null)).toEqual([null, 1, null]);
    expect(rows[1].line).toEqual(expect.objectContaining({ expectedStock: 2, expectedReserved: 1 }));
  });
});
