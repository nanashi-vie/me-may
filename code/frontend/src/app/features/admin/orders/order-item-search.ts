import { fold } from './order-item-form/category-match';
import { OrderItem } from './order-models';

/** Every typed word is somewhere in the title, the book code or the lot; accents and case do not matter. */
export function matchesItem(
  item: Pick<OrderItem, 'titleSnapshot' | 'bookCodeSnapshot' | 'lotLabel'>,
  query: string,
): boolean {
  const text = fold([item.titleSnapshot, item.bookCodeSnapshot, item.lotLabel].filter(Boolean).join(' '));
  return fold(query).split(/\s+/).every((word) => text.includes(word));
}
