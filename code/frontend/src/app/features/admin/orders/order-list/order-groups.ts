import { ParamMap, Params } from '@angular/router';
import { LotPick, OrderDateField, OrderFilter, OrderGroup, OrderSort, OrderStats, STATUS_LABELS } from '../order-models';
const ORDER_SORTS: readonly OrderSort[] = [
  'created_desc',
  'created_asc',
  'sold_desc',
  'sold_asc',
  'completed_desc',
  'completed_asc',
];
const DATE_KEYS: Record<OrderDateField, readonly [keyof OrderFilter, keyof OrderFilter]> = {
  CREATED: ['createdFrom', 'createdTo'],
  SOLD: ['soldFrom', 'soldTo'],
  COMPLETED: ['completedFrom', 'completedTo'],
};
/** One kind of date at a time: the chosen kind gets the range, the other two are cleared. */
export function dateRange(field: OrderDateField, from: string, to: string): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [kind, [a, b]] of Object.entries(DATE_KEYS)) {
    query[a] = kind === field ? from : '';
    query[b] = kind === field ? to : '';
  }
  return query;
}
/** The kind of date the filter holds, handover first as the API refuses mixing them. */
export function dateKindOf(f: OrderFilter): OrderDateField | null {
  if (f.completedFrom || f.completedTo) return 'COMPLETED';
  if (f.soldFrom || f.soldTo) return 'SOLD';
  if (f.createdFrom || f.createdTo) return 'CREATED';
  return null;
}
export function rangeOf(f: OrderFilter, field: OrderDateField): { from: string; to: string } {
  const [a, b] = DATE_KEYS[field];
  return { from: f[a] as string, to: f[b] as string };
}
/** The lot the filter holds, if any. */
export function lotOf(f: OrderFilter): LotPick | null {
  return f.noLot ? { noLot: true } : f.lot ? { lot: f.lot } : null;
}
/** Filter fields for a lot; null drops it. */
export const lotQuery = (lot: LotPick | null): Pick<OrderFilter, 'lot' | 'noLot'> => ({
  lot: lot && 'lot' in lot ? lot.lot : '',
  noLot: lot && 'noLot' in lot ? 'true' : '',
});
/** The chosen range ends before it starts; the API would refuse it. */
export function datesReversed(f: OrderFilter): boolean {
  const kind = dateKindOf(f);
  const r = kind && rangeOf(f, kind);
  return !!r && !!r.from && !!r.to && r.from > r.to;
}
/** What the sales cards count: the list filter without search, order and page. Nothing set means today. */
export function salesQuery(f: OrderFilter): Record<string, string> {
  const { q, customerId, sort, page, size, ...rest } = f;
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(rest)) if (value && value !== 'ALL') query[key] = value;
  if (!f.soldFrom && !f.soldTo && Object.keys(query).length) query['all'] = 'true';
  return query;
}
export interface OrderSub {
  key: 'status' | 'keepWarning' | 'packing';
  value: string;
  label: string;
  count(s: OrderStats): number;
}
export interface OrderTab {
  group: OrderGroup;
  slug: string;
  label: string;
  subs: readonly OrderSub[];
  count(s: OrderStats): number;
}
const status = (value: keyof typeof STATUS_LABELS, count: OrderSub['count']): OrderSub => ({
  key: 'status',
  value,
  label: STATUS_LABELS[value],
  count,
});
const warning = (value: string, label: string, count: OrderSub['count']): OrderSub => ({
  key: 'keepWarning',
  value,
  label,
  count,
});
const closed = (s: OrderStats) => s.cancelled + s.returned;
export const ORDER_TABS: readonly OrderTab[] = [
  {
    group: 'ALL',
    slug: '',
    label: 'Tất cả',
    subs: [],
    count: (s) => s.draft + s.keeping + s.readyToShip + s.completed + closed(s),
  },
  {
    group: 'ACTION',
    slug: 'cho-xu-ly',
    label: 'Chờ xử lý',
    subs: [],
    count: (s) => s.draft,
  },
  {
    group: 'KEEPING',
    slug: 'dang-keep',
    label: 'Đang keep',
    subs: [
      warning('OVERDUE', 'Quá hạn', (s) => s.overdue),
      warning('DUE', 'Đến hạn hôm nay', (s) => s.due),
      warning('SOON', 'Sắp hết hạn', (s) => s.soon),
    ],
    count: (s) => s.keeping,
  },
  {
    group: 'PACKING',
    slug: 'dang-dong-goi',
    label: 'Đang đóng gói',
    subs: [
      { key: 'packing', value: 'UNCHECKED', label: 'Chưa đối chiếu', count: (s) => s.readyUnchecked },
      { key: 'packing', value: 'CHECKED', label: 'Đã đối chiếu', count: (s) => s.readyToShip - s.readyUnchecked },
    ],
    count: (s) => s.readyToShip,
  },
  {
    group: 'COMPLETED',
    slug: 'hoan-tat',
    label: 'Hoàn tất',
    subs: [],
    count: (s) => s.completed,
  },
  {
    group: 'CLOSED',
    slug: 'huy-hoan',
    label: 'Hủy/Hoàn',
    subs: [status('CANCELLED', (s) => s.cancelled), status('RETURNED', (s) => s.returned)],
    count: closed,
  },
];
export function tabOf(group: OrderGroup | undefined): OrderTab {
  return ORDER_TABS.find((t) => t.group === group) ?? ORDER_TABS[0];
}
/** Statuses that are a whole tab, so old `?status=` links open it. */
const LEGACY_STATUS: Record<string, OrderGroup> = {
  DRAFT: 'ACTION',
  KEEPING: 'KEEPING',
  READY_TO_SHIP: 'PACKING',
  COMPLETED: 'COMPLETED',
};
/** Links from before the tabs carry only status or keepWarning; open the tab that holds them. */
function tabFrom(p: ParamMap): OrderTab {
  const slug = p.get('nhom');
  if (slug) return ORDER_TABS.find((t) => t.slug === slug) ?? ORDER_TABS[0];
  const holding = (key: OrderSub['key']) =>
    ORDER_TABS.find((t) => t.subs.some((s) => s.key === key && s.value === p.get(key)));
  const old = p.get('status') ?? '';
  const whole = Object.hasOwn(LEGACY_STATUS, old) ? tabOf(LEGACY_STATUS[old]) : undefined;
  return holding('keepWarning') ?? holding('status') ?? whole ?? ORDER_TABS[0];
}
export function parseOrderQuery(p: ParamMap): OrderFilter {
  const number = (key: string, fallback: number, max: number) => {
    const n = Number(p.get(key) ?? fallback);
    return Number.isSafeInteger(n) && n >= 0 && n <= max ? n : fallback;
  };
  const tab = tabFrom(p);
  const sub = (key: OrderSub['key']) =>
    tab.subs.find((s) => s.key === key && s.value === p.get(key))?.value ?? 'ALL';
  const completedFrom = p.get('completedFrom') || '',
    completedTo = p.get('completedTo') || '',
    byHandover = !!(completedFrom || completedTo),
    soldFrom = byHandover ? '' : p.get('soldFrom') || '',
    soldTo = byHandover ? '' : p.get('soldTo') || '',
    bySold = !!(soldFrom || soldTo);
  const lot = (p.get('lot') || '').trim(),
    noLot = p.get('noLot') === 'true';
  const rawSort = p.get('sort') || '';
  const handoverTab = ['ALL', 'COMPLETED', 'CLOSED'].includes(tab.group);
  const sort =
    (ORDER_SORTS as readonly string[]).includes(rawSort) && (handoverTab || !rawSort.startsWith('completed_'))
      ? (rawSort as OrderSort)
      : '';
  const f: OrderFilter = {
    group: tab.group,
    q: (p.get('q') || '').trim().replace(/\s+/g, ' '),
    status: sub('status') as OrderFilter['status'],
    keepWarning: sub('keepWarning') as OrderFilter['keepWarning'],
    packing: sub('packing') as OrderFilter['packing'],
    createdFrom: byHandover || bySold ? '' : p.get('createdFrom') || '',
    createdTo: byHandover || bySold ? '' : p.get('createdTo') || '',
    completedFrom,
    completedTo,
    soldFrom,
    soldTo,
    lot: noLot || lot.length > 60 ? '' : lot,
    noLot: noLot ? 'true' : '',
    sort,
    page: number('page', 0, 2147483647),
    size: number('size', 20, 100) || 20,
  };
  return f;
}
export function orderQuery(f: OrderFilter): Params {
  const { group, page, size, status, keepWarning, packing, ...rest } = f;
  const query: Params = {};
  const slug = tabOf(group).slug;
  if (slug) query['nhom'] = slug;
  if (status !== 'ALL') query['status'] = status;
  if (keepWarning !== 'ALL') query['keepWarning'] = keepWarning;
  if (packing && packing !== 'ALL') query['packing'] = packing;
  for (const [key, value] of Object.entries(rest)) if (value) query[key] = value;
  if (page) query['page'] = page;
  if (size !== 20) query['size'] = size;
  return query;
}
