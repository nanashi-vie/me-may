import { OrderItem } from '../order-models';

export const ORDER_ITEM_CHECKS_KEY = 'memay.order-item-checks.v1';

export interface ItemCheckSnapshot {
  qty: number;
  title: string;
}

export type OrderItemChecks = Record<string, ItemCheckSnapshot>;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readAll(): Record<string, OrderItemChecks> {
  try {
    const raw = globalThis.localStorage?.getItem(ORDER_ITEM_CHECKS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed)) return {};
    const out: Record<string, OrderItemChecks> = {};
    for (const [orderId, entries] of Object.entries(parsed)) {
      if (!isPlainRecord(entries)) continue;
      const valid: OrderItemChecks = {};
      for (const [itemId, snap] of Object.entries(entries)) {
        if (
          isPlainRecord(snap) &&
          typeof snap['qty'] === 'number' &&
          Number.isFinite(snap['qty']) &&
          typeof snap['title'] === 'string'
        ) {
          valid[itemId] = { qty: snap['qty'], title: snap['title'] };
        }
      }
      if (Object.keys(valid).length) out[orderId] = valid;
    }
    return out;
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, OrderItemChecks>): void {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return;
    if (!Object.keys(all).length) {
      storage.removeItem(ORDER_ITEM_CHECKS_KEY);
    } else {
      storage.setItem(ORDER_ITEM_CHECKS_KEY, JSON.stringify(all));
    }
  } catch {
    // Ignore storage quota or private-mode restrictions; in-memory state still works.
  }
}

export function readOrderChecks(orderId: string): OrderItemChecks {
  const stored = readAll()[orderId];
  if (!stored) return {};
  const copy: OrderItemChecks = {};
  for (const [id, snap] of Object.entries(stored)) {
    copy[id] = { qty: snap.qty, title: snap.title };
  }
  return copy;
}

export function writeOrderChecks(orderId: string, checks: OrderItemChecks): void {
  const all = readAll();
  if (!Object.keys(checks).length) {
    delete all[orderId];
  } else {
    all[orderId] = checks;
  }
  writeAll(all);
}

export function clearOrderChecks(orderId: string): void {
  const all = readAll();
  if (!(orderId in all)) return;
  delete all[orderId];
  writeAll(all);
}

/**
 * Keeps checked items across non-quantity/title edits and quantity reductions,
 * unchecks when quantity increases or title changes, and prunes deleted items.
 */
export function reconcileOrderChecks(
  items: readonly OrderItem[],
  stored: OrderItemChecks,
): { next: OrderItemChecks; changed: boolean } {
  const next: OrderItemChecks = {};
  for (const item of items) {
    const snap = stored[item.id];
    if (snap && item.quantity <= snap.qty && item.titleSnapshot === snap.title) {
      next[item.id] = { qty: item.quantity, title: item.titleSnapshot };
    }
  }
  const storedKeys = Object.keys(stored);
  const nextKeys = Object.keys(next);
  let changed = storedKeys.length !== nextKeys.length;
  if (!changed) {
    for (const k of nextKeys) {
      if (
        !stored[k] ||
        stored[k].qty !== next[k].qty ||
        stored[k].title !== next[k].title
      ) {
        changed = true;
        break;
      }
    }
  }
  return { next, changed };
}

export function toggleOrderItemCheck(checks: OrderItemChecks, item: OrderItem): OrderItemChecks {
  const next: OrderItemChecks = { ...checks };
  if (next[item.id]) {
    delete next[item.id];
  } else {
    next[item.id] = { qty: item.quantity, title: item.titleSnapshot };
  }
  return next;
}
