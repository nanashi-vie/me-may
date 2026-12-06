import { OrderItem } from '../order-models';
import {
  ORDER_ITEM_CHECKS_KEY,
  clearOrderChecks,
  readOrderChecks,
  reconcileOrderChecks,
  toggleOrderItemCheck,
  writeOrderChecks,
} from './order-item-checks';

const item = (id: string, titleSnapshot: string, quantity = 1): OrderItem => ({
  id,
  sourceType: 'MANUAL',
  bookCopyId: null,
  listingId: null,
  bookCodeSnapshot: null,
  titleSnapshot,
  unitPriceVnd: 100000,
  quantity,
  unitWeightGrams: 300,
  manualMatchOverrideReason: null,
  addedAt: '2026-12-01T00:00:00Z',
  coverUrl: null,
  soldOn: '2026-12-01',
  lotLabel: null,
  flashSaleCampaignId: null,
  flashSaleCampaignName: null,
  categoryCode: null,
  categoryName: null,
});

describe('order-item-checks', () => {
  beforeEach(() => localStorage.removeItem(ORDER_ITEM_CHECKS_KEY));
  afterEach(() => localStorage.removeItem(ORDER_ITEM_CHECKS_KEY));

  it('reads, writes, and clears checks per order while surviving malformed JSON', () => {
    localStorage.setItem(ORDER_ITEM_CHECKS_KEY, '{bad-json');
    expect(readOrderChecks('1')).toEqual({});

    writeOrderChecks('1', { a: { qty: 1, title: 'Book A' } });
    writeOrderChecks('2', { b: { qty: 2, title: 'Book B' } });
    expect(readOrderChecks('1')).toEqual({ a: { qty: 1, title: 'Book A' } });
    expect(readOrderChecks('2')).toEqual({ b: { qty: 2, title: 'Book B' } });

    clearOrderChecks('1');
    expect(readOrderChecks('1')).toEqual({});
    expect(readOrderChecks('2')).toEqual({ b: { qty: 2, title: 'Book B' } });

    clearOrderChecks('2');
    expect(localStorage.getItem(ORDER_ITEM_CHECKS_KEY)).toBeNull();
  });

  it('toggles individual items cleanly', () => {
    const a = item('10', 'French', 2);
    const checked = toggleOrderItemCheck({}, a);
    expect(checked).toEqual({ '10': { qty: 2, title: 'French' } });
    expect(toggleOrderItemCheck(checked, a)).toEqual({});
  });

  it('reconciles checks: unchecks on qty increase or title change, keeps on qty decrease/same, prunes removed', () => {
    const stored = {
      a: { qty: 2, title: 'Book A' },
      b: { qty: 1, title: 'Book B' },
      c: { qty: 1, title: 'Book C' },
      removed: { qty: 1, title: 'Old' },
    };

    // a reduced from 2 -> 1 (kept + snapshot updated to 1), b increased 1 -> 2 (unchecked),
    // c renamed (unchecked), d newly added (unchecked), removed dropped.
    const first = reconcileOrderChecks(
      [item('a', 'Book A', 1), item('b', 'Book B', 2), item('c', 'Book C2', 1), item('d', 'Book D', 1)],
      stored,
    );
    expect(first.changed).toBe(true);
    expect(first.next).toEqual({ a: { qty: 1, title: 'Book A' } });

    // Since a's snapshot lowered to 1, increasing a back to 2 now unchecks it too.
    const second = reconcileOrderChecks([item('a', 'Book A', 2)], first.next);
    expect(second.changed).toBe(true);
    expect(second.next).toEqual({});

    // Identical items report changed: false.
    const stable = reconcileOrderChecks([item('a', 'Book A', 1)], { a: { qty: 1, title: 'Book A' } });
    expect(stable.changed).toBe(false);
  });
});
