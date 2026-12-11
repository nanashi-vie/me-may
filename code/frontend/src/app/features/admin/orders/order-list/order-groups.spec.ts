import { convertToParamMap } from '@angular/router';
import { OrderStats } from '../order-models';
import { ORDER_TABS, lotOf, orderQuery, parseOrderQuery, tabOf } from './order-groups';

const parse = (q: Record<string, string>) => parseOrderQuery(convertToParamMap(q));
const stats: OrderStats = {
  draft: 2,
  keeping: 12,
  soon: 3,
  due: 1,
  overdue: 2,
  readyToShip: 5,
  completed: 9,
  cancelled: 4,
  returned: 6,
  readyUnchecked: 3,
};

describe('order groups', () => {
  it('reads book-added dates and keeps sold sorts on every tab', () => {
    const f = parse({ nhom: 'cho-xu-ly', soldFrom: '2026-12-09', soldTo: '2026-12-09', sort: 'sold_asc' });
    expect(f).toMatchObject({ soldFrom: '2026-12-09', soldTo: '2026-12-09', createdFrom: '', completedFrom: '', sort: 'sold_asc' });
    expect(orderQuery(f)).toEqual({ nhom: 'cho-xu-ly', soldFrom: '2026-12-09', soldTo: '2026-12-09', sort: 'sold_asc' });
    expect(parse({ soldFrom: '2026-12-09', createdFrom: '2026-12-01' })).toMatchObject({ soldFrom: '2026-12-09', createdFrom: '' });
  });
  it('round-trips a lot through the URL', () => {
    const symbols = 'T7 100%_+&#';
    const f = parse({ lot: symbols });
    expect(lotOf(f)).toEqual({ lot: symbols });
    expect(orderQuery(f)).toEqual({ lot: symbols });
    const none = parse({ lot: 'Lô A', noLot: 'true' });
    expect(lotOf(none)).toEqual({ noLot: true });
    expect(orderQuery(none)).toEqual({ noLot: 'true' });
    for (const bad of [{ lot: 'x'.repeat(61) }, { lot: '  ' }, { noLot: '1' }] as Record<string, string>[]) {
      expect(lotOf(parse(bad))).toBeNull();
      expect(orderQuery(parse(bad))).toEqual({});
    }
  });
  it.each([
    [{}, 'ALL', 'ALL', 'ALL'],
    [{ nhom: 'cho-xu-ly', status: 'READY_TO_SHIP' }, 'ACTION', 'ALL', 'ALL'],
    [{ nhom: 'dang-dong-goi' }, 'PACKING', 'ALL', 'ALL'],
    [{ status: 'READY_TO_SHIP' }, 'PACKING', 'ALL', 'ALL'],
    [{ status: 'DRAFT' }, 'ACTION', 'ALL', 'ALL'],
    [{ nhom: 'dang-keep', keepWarning: 'OVERDUE' }, 'KEEPING', 'ALL', 'OVERDUE'],
    [{ nhom: 'dang-keep', status: 'KEEPING' }, 'KEEPING', 'ALL', 'ALL'],
    [{ nhom: 'huy-hoan', status: 'DRAFT' }, 'CLOSED', 'ALL', 'ALL'],
    [{ nhom: 'hoan-tat', keepWarning: 'DUE' }, 'COMPLETED', 'ALL', 'ALL'],
    [{ nhom: 'la', status: 'DRAFT' }, 'ALL', 'ALL', 'ALL'],
    [{ status: 'KEEPING', customerId: '3' }, 'KEEPING', 'ALL', 'ALL'],
    [{ status: 'COMPLETED' }, 'COMPLETED', 'ALL', 'ALL'],
    [{ status: 'RETURNED' }, 'CLOSED', 'RETURNED', 'ALL'],
    [{ status: 'UNSUCCESSFUL' }, 'ALL', 'ALL', 'ALL'],
    [{ status: 'COMPLETED', keepWarning: 'SOON' }, 'KEEPING', 'ALL', 'SOON'],
    [{ status: 'LA', keepWarning: 'LA' }, 'ALL', 'ALL', 'ALL'],
    [{ status: 'toString' }, 'ALL', 'ALL', 'ALL'],
  ])('reads %j', (q, group, status, keepWarning) => {
    expect(parse(q as unknown as Record<string, string>)).toMatchObject({ group, status, keepWarning });
  });

  it('splits the packing tab by whether the books were checked', () => {
    expect(parse({ nhom: 'dang-dong-goi', packing: 'UNCHECKED' })).toMatchObject({ group: 'PACKING', packing: 'UNCHECKED' });
    expect(parse({ nhom: 'dang-keep', packing: 'UNCHECKED' })).toMatchObject({ group: 'KEEPING', packing: 'ALL' });
  });

  it('keeps the paging limits of the old list', () => {
    expect(parse({ page: '-1', size: '0' })).toMatchObject({ page: 0, size: 20 });
    expect(parse({ page: 'x', size: '500' })).toMatchObject({ page: 0, size: 20 });
    expect(parse({ page: '3', size: '50', q: '  Lan   Anh ' })).toMatchObject({ page: 3, size: 50, q: 'Lan Anh' });
  });

  it('writes only what differs from the default list', () => {
    expect(orderQuery(parse({}))).toEqual({});
  });

  it('keeps a search that happens to spell a default value', () => {
    expect(orderQuery(parse({ q: 'ALL' }))).toEqual({ q: 'ALL' });
  });

  it('round-trips every tab and sub filter', () => {
    const rest = {
      q: 'Lan',
      createdFrom: '2026-11-01',
      createdTo: '2026-11-20',
      completedFrom: '',
      completedTo: '',
      soldFrom: '',
      soldTo: '',
      lot: '',
      noLot: '',
      sort: '',
      page: 2,
      size: 50,
    };
    let checked = 0;
    for (const tab of ORDER_TABS)
      for (const sub of [null, ...tab.subs]) {
        const filter = {
          ...rest,
          group: tab.group,
          status: 'ALL',
          keepWarning: 'ALL',
          packing: 'ALL',
          ...(sub ? { [sub.key]: sub.value } : {}),
        } as ReturnType<typeof parseOrderQuery>;
        const query = Object.fromEntries(Object.entries(orderQuery(filter)).map(([k, v]) => [k, String(v)]));
        expect(query).not.toHaveProperty('group');
        expect(parse(query), JSON.stringify(query)).toEqual(filter);
        checked++;
      }
    expect(checked).toBe(13);
  });

  it('ignores a customerId in the address', () => {
    expect(parse({ status: 'KEEPING', customerId: '3' })).not.toHaveProperty('customerId');
  });

  it('round-trips handover dates and drops conflicting created dates', () => {
    const handover = parse({ completedFrom: '2026-11-29', completedTo: '2026-11-29' });
    expect(handover).toMatchObject({
      createdFrom: '',
      createdTo: '',
      completedFrom: '2026-11-29',
      completedTo: '2026-11-29',
    });
    expect(orderQuery(handover)).toEqual({
      completedFrom: '2026-11-29',
      completedTo: '2026-11-29',
    });
    const mixed = parse({
      createdFrom: '2026-11-28',
      createdTo: '2026-11-28',
      completedFrom: '2026-11-29',
    });
    expect(mixed).toMatchObject({
      createdFrom: '',
      createdTo: '',
      completedFrom: '2026-11-29',
      completedTo: '',
    });
  });

  it('counts each tab so the five groups add up to all', () => {
    expect(ORDER_TABS.map((t) => [t.label, t.count(stats)])).toEqual([
      ['Tất cả', 38],
      ['Chờ xử lý', 2],
      ['Đang keep', 12],
      ['Đang đóng gói', 5],
      ['Hoàn tất', 9],
      ['Hủy/Hoàn', 10],
    ]);
  });

  it('names and counts the sub filters', () => {
    const subs = (group: 'ALL' | 'ACTION' | 'KEEPING' | 'PACKING' | 'COMPLETED' | 'CLOSED') =>
      tabOf(group).subs.map((s) => [s.label, s.count(stats)]);
    expect(subs('ALL')).toEqual([]);
    expect(subs('ACTION')).toEqual([]);
    expect(subs('PACKING')).toEqual([['Chưa đối chiếu', 3], ['Đã đối chiếu', 2]]);
    expect(subs('KEEPING')).toEqual([['Quá hạn', 2], ['Đến hạn hôm nay', 1], ['Sắp hết hạn', 3]]);
    expect(subs('COMPLETED')).toEqual([]);
    expect(subs('CLOSED')).toEqual([['Đã hủy', 4], ['Đã hoàn đơn', 6]]);
    expect(tabOf(undefined).group).toBe('ALL');
  });

  it('parses valid sorts, drops unknown sorts, and drops handover sorts on non-handover tabs', () => {
    expect(parse({ sort: 'created_desc' }).sort).toBe('created_desc');
    expect(parse({ nhom: 'dang-keep', sort: 'created_asc' }).sort).toBe('created_asc');
    expect(parse({ nhom: 'hoan-tat', sort: 'completed_desc' }).sort).toBe('completed_desc');
    expect(parse({ nhom: 'dang-keep', sort: 'completed_desc' }).sort).toBe('');
    expect(parse({ nhom: 'cho-xu-ly', sort: 'completed_asc' }).sort).toBe('');
    expect(parse({ sort: 'keep_until' }).sort).toBe('');
    expect(orderQuery(parse({ nhom: 'dang-keep', sort: 'created_asc' }))).toEqual({
      nhom: 'dang-keep',
      sort: 'created_asc',
    });
  });
});
