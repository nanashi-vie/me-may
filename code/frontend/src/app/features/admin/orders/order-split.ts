import { OrderDetail, OrderItem } from './order-models';

/** One chosen line of the order being split: how many of its copies leave. */
export interface SplitLine {
  itemId: string;
  title: string;
  unitPriceVnd: number;
  max: number;
  quantity: number;
}
/** Both orders after the split; a due below zero is money to give back. */
export interface SplitPreview {
  books: number;
  booksLeft: number;
  goods: number;
  goodsLeft: number;
  paidNew: number;
  paidLeft: number;
  dueNew: number;
  dueLeft: number;
}
export const splitLines = (items: OrderItem[], selected: ReadonlySet<string>): SplitLine[] =>
  items
    .filter((i) => selected.has(i.id))
    .map((i) => ({ itemId: i.id, title: i.titleSnapshot, unitPriceVnd: i.unitPriceVnd, max: i.quantity, quantity: i.quantity }));

const goodsOf = (lines: SplitLine[]) => lines.reduce((sum, l) => sum + l.unitPriceVnd * l.quantity, 0);

/** What the old order holds beyond its remaining books and saved shipping fee, never more than the books that leave. */
export function suggestedTransfer(order: OrderDetail, lines: SplitLine[]): number {
  const goods = goodsOf(lines);
  const kept = order.totals.goodsTotal - goods + (order.shippingFee ?? 0);
  return Math.min(goods, Math.max(0, order.totals.paidAmount - kept));
}
export function splitPreview(order: OrderDetail, lines: SplitLine[], transfer: number): SplitPreview {
  const books = lines.reduce((sum, l) => sum + l.quantity, 0);
  const goods = goodsOf(lines);
  const goodsLeft = order.totals.goodsTotal - goods;
  const paidLeft = order.totals.paidAmount - transfer;
  return {
    books,
    booksLeft: order.totalQuantity - books,
    goods,
    goodsLeft,
    paidNew: transfer,
    paidLeft,
    dueNew: goods - transfer,
    dueLeft: goodsLeft + (order.shippingFee ?? 0) - paidLeft,
  };
}
/** Order codes are generated from the id (V34), so the code alone is enough to link to the order. */
export const orderIdOfCode = (code: string) => String(Number(code.replace('DH-', '')));
/** The other order named at the start of a split note. */
export function splitNoteOrder(reason: string | null): { id: string; code: string } | null {
  const code = /^Tách (?:sang|từ) (DH-\d+):/.exec(reason ?? '')?.[1];
  return code ? { id: orderIdOfCode(code), code } : null;
}
