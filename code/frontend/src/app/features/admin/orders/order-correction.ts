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
  /** The owner chose a quick restock for this row's book, with the stock read then; at is newer for a later reading.
   *  Kept apart from the line so the restock comes back when the book needs copies again. */
  restock?: { stock: number; reserved: number; at: number };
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
  return rebalance([...rows, withReading({ key, original: null, line, view: { ...view, id: key } })]);
}
export function stageUpdate(rows: CorrectionRow[], key: string, line: ItemDraft, view: OrderItem): CorrectionRow[] {
  return rebalance(rows.map((r) => (r.key === key ? withReading({ ...r, line, view: { ...view, id: key } }) : r)));
}
/** A line added in this correction disappears; an old line stays visible, struck through, until undone. */
export function stageRemove(rows: CorrectionRow[], key: string): CorrectionRow[] {
  const gone = rows.find((r) => r.key === key);
  let next = rows.flatMap((r) => (r.key !== key ? [r] : r.original ? [{ ...r, line: null }] : []));
  // The restock goes with the book, not the row: another row of the book keeps it.
  const heir = gone?.restock && !gone.original ? next.find((r) => bookOf(r) === bookOf(gone)) : undefined;
  if (heir && gone?.restock) next = next.map((r) => (r === heir ? { ...r, restock: newer(r.restock, gone.restock) } : r));
  return rebalance(next);
}
export function undoRemove(rows: CorrectionRow[], key: string): CorrectionRow[] {
  return rebalance(rows.map((r) => (r.key === key && r.original ? { ...r, line: draftOf(r.original), view: r.original } : r)));
}

let readings = 0;
const bookOf = (r: CorrectionRow) => r.line?.bookCopyId ?? r.view.bookCopyId ?? null;
const newer = (a: CorrectionRow['restock'], b: CorrectionRow['restock']) => (!a ? b : !b ? a : a.at >= b.at ? a : b);
const withoutRestock = (l: ItemDraft): ItemDraft => {
  const { addStock: _a, expectedStock: _s, expectedReserved: _r, ...rest } = l;
  return rest;
};
/** A line the form sent with a restock records the book's reading on the row; a line sent without one keeps the old. */
function withReading(r: CorrectionRow): CorrectionRow {
  const l = r.line;
  if (!l?.addStock || l.expectedStock == null || l.expectedReserved == null) return r;
  return { ...r, line: withoutRestock(l), restock: { stock: l.expectedStock, reserved: l.expectedReserved, at: ++readings } };
}
/**
 * One quick restock per website book, on the row that chose it (else its first row that still has a line), sized to the copies all its rows miss
 * against the newest reading. A book that needs none for now keeps its reading for when it needs copies again.
 */
function rebalance(rows: CorrectionRow[]): CorrectionRow[] {
  const chosen = new Map<string, NonNullable<CorrectionRow['restock']>>();
  const holders = new Set<string>();
  for (const r of rows) {
    const book = bookOf(r);
    if (book && r.restock) chosen.set(book, newer(chosen.get(book), r.restock)!);
    if (book && r.restock && r.line) holders.add(r.key);
  }
  if (!chosen.size) return rows;
  const result = rows.map((r) => {
    const book = bookOf(r);
    if (!book || !chosen.has(book)) return r;
    const { restock: _drop, ...rest } = r;
    return { ...rest, line: r.line && withoutRestock(r.line) };
  });
  for (const [book, reading] of chosen) {
    const of = (r: CorrectionRow) => !!r.line && bookOf(r) === book;
    const held = result.findIndex((r) => of(r) && holders.has(r.key));
    const at = held >= 0 ? held : result.findIndex(of);
    if (at < 0) continue;
    const add = Math.max(0, stockNeed(result, book, null, 0) - reading.stock);
    const line = result[at].line!;
    result[at] = {
      ...result[at],
      restock: reading,
      line: add ? { ...line, addStock: add, expectedStock: reading.stock, expectedReserved: reading.reserved } : line,
    };
  }
  return result;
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
/** Row key of each change, in the order changesOf sends them; field errors `changes[i]` point here. */
export function changeKeys(rows: CorrectionRow[]): string[] {
  const of = (s: string) => rows.filter((r) => rowState(r) === s).map((r) => r.key);
  return [...of('removed'), ...of('updated'), ...of('added')];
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
  stock: { bookCode: string; title: string; delta: number; restock: number }[];
  totalBefore: number;
  totalAfter: number;
  /** Left to collect; negative means to refund. */
  due: number;
}
export function correctionSummary(d: OrderDetail, rows: CorrectionRow[]): CorrectionSummary {
  const lines: string[] = [];
  const stock = new Map<string, { bookCode: string; title: string; delta: number; restock: number }>();
  const move = (i: Pick<OrderItem, 'bookCopyId' | 'bookCodeSnapshot' | 'titleSnapshot'>, delta: number, restock = 0) => {
    if (!i.bookCopyId || (!delta && !restock)) return;
    const s = stock.get(i.bookCopyId) ?? { bookCode: i.bookCodeSnapshot ?? '', title: i.titleSnapshot, delta: 0, restock: 0 };
    s.delta += delta + restock;
    s.restock += restock;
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
    if (r.line) move(r.view, -r.line.quantity, r.line.addStock ?? 0);
  }
  const totalBefore = d.totals.orderTotal ?? d.totals.goodsTotal;
  const totalAfter = totalBefore - before + after;
  return {
    lines: lines.filter((l) => !l.endsWith(': ')),
    stock: [...stock.values()].filter((s) => s.delta !== 0 || s.restock > 0),
    totalBefore,
    totalAfter,
    due: totalAfter - d.totals.paidAmount,
  };
}
