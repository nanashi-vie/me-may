import { OrderDetail, OrderItem, OrderSummary } from './order-models';

/** One chosen line of the order being split: how many of its copies leave. */
export interface SplitLine {
  itemId: string;
  title: string;
  unitPriceVnd: number;
  max: number;
  quantity: number;
  /** The draft does not hold every copy of this book. */
  short?: boolean;
}
/** Both orders after the split, "New" being the one that takes the books; a due below zero is money to give back. */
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
    .map((i) => ({ itemId: i.id, title: i.titleSnapshot, unitPriceVnd: i.unitPriceVnd, max: i.quantity, quantity: i.quantity, short: i.stockShort }));

const goodsOf = (lines: SplitLine[]) => lines.reduce((sum, l) => sum + l.unitPriceVnd * l.quantity, 0);

/** What the old order holds beyond its remaining books and saved shipping fee, never more than the books that leave. */
export function suggestedTransfer(order: OrderDetail, lines: SplitLine[]): number {
  const goods = goodsOf(lines);
  const kept = order.totals.goodsTotal - goods + (order.shippingFee ?? 0);
  return Math.min(goods, Math.max(0, order.totals.paidAmount - kept));
}
/** target is the order already there that takes the books; without one they start a new order. */
export function splitPreview(order: OrderDetail, lines: SplitLine[], transfer: number, target?: OrderDetail | null): SplitPreview {
  const books = lines.reduce((sum, l) => sum + l.quantity, 0);
  const moved = goodsOf(lines);
  const goods = moved + (target?.totals.goodsTotal ?? 0);
  const paidNew = transfer + (target?.totals.paidAmount ?? 0);
  const goodsLeft = order.totals.goodsTotal - moved;
  const paidLeft = order.totals.paidAmount - transfer;
  return {
    books,
    booksLeft: order.totalQuantity - books,
    goods,
    goodsLeft,
    paidNew,
    paidLeft,
    dueNew: goods + (target?.shippingFee ?? 0) - paidNew,
    dueLeft: goodsLeft + (order.shippingFee ?? 0) - paidLeft,
  };
}
/** Ids only go up, so the highest is the order made last. */
export const splitTargets = (orders: OrderSummary[], currentId: string) =>
  orders.filter((o) => o.id !== currentId).sort((a, b) => Number(b.id) - Number(a.id));
/** Why an order cannot take the books now; empty when it can. */
export function targetBlock(o: Pick<OrderSummary, 'status'>, short: boolean): string {
  if (o.status === 'READY_TO_SHIP') return 'mở lại đơn này trước';
  return short && o.status === 'KEEPING' ? 'có sách thiếu tồn, không vào đơn keep được' : '';
}
type Recipient = Pick<OrderDetail, 'recipientName' | 'recipientPhone' | 'shippingAddress'>;
const plain = (value: string | null) => (value ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
/** Whether both parcels go to the same person and place; a box left empty on either order says nothing. */
export function sameRecipient(a: Recipient, b: Recipient): boolean {
  const same = (x: string, y: string) => !x || !y || x === y;
  return (
    same(plain(a.recipientName), plain(b.recipientName)) &&
    same(plain(a.recipientPhone).replace(/\D/g, ''), plain(b.recipientPhone).replace(/\D/g, '')) &&
    same(plain(a.shippingAddress), plain(b.shippingAddress))
  );
}
/** Order codes are generated from the id (V34), so the code alone is enough to link to the order. */
export const orderIdOfCode = (code: string) => String(Number(code.replace('DH-', '')));
/** The other order named at the start of a split note. */
export function splitNoteOrder(reason: string | null): { id: string; code: string } | null {
  const code = /^Tách (?:sang|từ) (DH-\d+):/.exec(reason ?? '')?.[1];
  return code ? { id: orderIdOfCode(code), code } : null;
}
