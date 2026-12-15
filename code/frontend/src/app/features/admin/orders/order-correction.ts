import { CorrectionChange, ItemDraft, OrderDetail, OrderItem } from './order-models';
import { vnd } from './order-values';

/**
 * One book line while a completed order is being corrected (owner 14/12/2026). Nothing is saved until the owner
 * confirms: `line` null marks an old line removed; `original` null marks a line added during this correction.
 */
export interface CorrectionRow {
  key: string;
  original: OrderItem | null;
  line: ItemDraft | null;
  view: OrderItem;
}

let added = 0;

const draftOf = (i: OrderItem): ItemDraft => ({
  sourceType: i.sourceType,
  bookCopyId: i.bookCopyId,
  title: i.sourceType === 'MANUAL' ? i.titleSnapshot : null,
  unitPriceVnd: i.unitPriceVnd,
  quantity: i.quantity,
  unitWeightGrams: i.unitWeightGrams,
  matchConfirmation: null,
  soldOn: i.soldOn,
  lotLabel: i.lotLabel,
  categoryCode: i.categoryCode,
});

export function startRows(d: OrderDetail): CorrectionRow[] {
  return d.items.map((i) => ({ key: i.id, original: i, line: draftOf(i), view: i }));
}
export function stageAdd(rows: CorrectionRow[], line: ItemDraft, view: OrderItem): CorrectionRow[] {
  const key = `new-${++added}`;
  return [...rows, { key, original: null, line, view: { ...view, id: key } }];
}
export function stageUpdate(rows: CorrectionRow[], key: string, line: ItemDraft, view: OrderItem): CorrectionRow[] {
  return rows.map((r) => (r.key === key ? { ...r, line, view: { ...view, id: key } } : r));
}
/** A line added in this correction disappears; an old line stays visible, struck through, until undone. */
export function stageRemove(rows: CorrectionRow[], key: string): CorrectionRow[] {
  return rows.flatMap((r) => (r.key !== key ? [r] : r.original ? [{ ...r, line: null }] : []));
}
export function undoRemove(rows: CorrectionRow[], key: string): CorrectionRow[] {
  return rows.map((r) => (r.key === key && r.original ? { ...r, line: draftOf(r.original), view: r.original } : r));
}

function differs(i: OrderItem, l: ItemDraft) {
  return (
    l.unitPriceVnd !== i.unitPriceVnd ||
    l.quantity !== i.quantity ||
    l.unitWeightGrams !== i.unitWeightGrams ||
    (l.soldOn ?? i.soldOn) !== i.soldOn ||
    (l.lotLabel ?? null) !== (i.lotLabel ?? null) ||
    (l.categoryCode ?? null) !== (i.categoryCode ?? null) ||
    (i.sourceType === 'MANUAL' && (l.title ?? '') !== i.titleSnapshot) ||
    !!l.addStock
  );
}
export function rowState(r: CorrectionRow): 'same' | 'added' | 'updated' | 'removed' {
  if (!r.original) return 'added';
  if (!r.line) return 'removed';
  return differs(r.original, r.line) ? 'updated' : 'same';
}
export function changesOf(rows: CorrectionRow[]): CorrectionChange[] {
  const state = (r: CorrectionRow) => rowState(r);
  return [
    ...rows.filter((r) => state(r) === 'removed').map((r) => ({ op: 'REMOVE' as const, itemId: r.original!.id })),
    ...rows
      .filter((r) => state(r) === 'updated')
      .map((r) => ({ op: 'UPDATE' as const, itemId: r.original!.id, line: r.line! })),
    ...rows.filter((r) => state(r) === 'added').map((r) => ({ op: 'ADD' as const, line: r.line! })),
  ];
}

/** Copies of one website book this order would need beyond what it held before the correction. */
export function stockNeed(rows: CorrectionRow[], bookId: string, exceptKey: string | null, quantity: number): number {
  let held = 0,
    others = 0;
  for (const r of rows) {
    if (r.original?.bookCopyId === bookId) held += r.original.quantity;
    if (r.key !== exceptKey && r.line?.bookCopyId === bookId) others += r.line.quantity;
  }
  return Math.max(0, quantity + others - held);
}

const shorten = (v: string) => (v.length <= 80 ? v : v.slice(0, 79) + '…');
const day = (v: string | null | undefined) => (v ? v.split('-').reverse().join('/') : null);

function fieldChanges(i: OrderItem, v: OrderItem): string {
  const list: string[] = [];
  const change = (label: string, from: string | null, to: string | null, changed: boolean) => {
    if (changed) list.push(`${label} ${from ?? '(trống)'} → ${to ?? '(trống)'}`);
  };
  change('Số lượng', String(i.quantity), String(v.quantity), i.quantity !== v.quantity);
  change('Tên', shorten(i.titleSnapshot), shorten(v.titleSnapshot), i.titleSnapshot !== v.titleSnapshot);
  change('Đơn giá', vnd(i.unitPriceVnd), vnd(v.unitPriceVnd), i.unitPriceVnd !== v.unitPriceVnd);
  change(
    'Trọng lượng',
    i.unitWeightGrams == null ? null : `${i.unitWeightGrams} g`,
    `${v.unitWeightGrams} g`,
    i.unitWeightGrams !== v.unitWeightGrams,
  );
  change('Ngày bán', day(i.soldOn), day(v.soldOn), i.soldOn !== v.soldOn);
  change('Lô hàng', i.lotLabel, v.lotLabel, (i.lotLabel ?? null) !== (v.lotLabel ?? null));
  change('Thể loại', i.categoryName, v.categoryName, (i.categoryCode ?? null) !== (v.categoryCode ?? null));
  return list.join('; ');
}

export interface CorrectionSummary {
  lines: string[];
  /** Change of each website book's sellable stock: positive goes back to the shop. */
  stock: { bookCode: string; title: string; delta: number }[];
  totalBefore: number;
  totalAfter: number;
  /** Left to collect; negative means to refund. */
  due: number;
}
export function correctionSummary(d: OrderDetail, rows: CorrectionRow[]): CorrectionSummary {
  const lines: string[] = [];
  const stock = new Map<string, { bookCode: string; title: string; delta: number }>();
  const move = (i: Pick<OrderItem, 'bookCopyId' | 'bookCodeSnapshot' | 'titleSnapshot'>, delta: number) => {
    if (!i.bookCopyId || !delta) return;
    const s = stock.get(i.bookCopyId) ?? { bookCode: i.bookCodeSnapshot ?? '', title: i.titleSnapshot, delta: 0 };
    s.delta += delta;
    stock.set(i.bookCopyId, s);
  };
  let before = 0,
    after = 0;
  for (const r of rows) {
    const state = rowState(r);
    if (r.original) before += r.original.unitPriceVnd * r.original.quantity;
    if (r.line) after += r.line.unitPriceVnd * r.line.quantity;
    if (state === 'removed') lines.push(`Bỏ ${shorten(r.original!.titleSnapshot)} x${r.original!.quantity}`);
    if (state === 'updated') lines.push(`${shorten(r.original!.titleSnapshot)}: ${fieldChanges(r.original!, r.view)}`);
    if (state === 'added') lines.push(`Thêm ${shorten(r.view.titleSnapshot)} x${r.line!.quantity} ${vnd(r.line!.unitPriceVnd)}`);
    if (r.original) move(r.original, r.original.quantity);
    if (r.line) move(r.view, -r.line.quantity);
  }
  const totalBefore = d.totals.orderTotal ?? d.totals.goodsTotal;
  const totalAfter = totalBefore - before + after;
  return {
    lines: lines.filter((l) => !l.endsWith(': ')),
    stock: [...stock.values()].filter((s) => s.delta !== 0),
    totalBefore,
    totalAfter,
    due: totalAfter - d.totals.paidAmount,
  };
}
