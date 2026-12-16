import { matchesItem } from './order-item-search';

describe('matchesItem', () => {
  const book = { titleSnapshot: 'Đàn kiến nhỏ', bookCodeSnapshot: 'MM-000762', lotLabel: 'gaylord T8' };
  it.each(['dan kien', 'nho dan', '762', 'GAYLORD đàn', 'mm-000762', '', '  '])('finds "%s"', (q) => {
    expect(matchesItem(book, q)).toBe(true);
  });
  it('needs every word', () => {
    expect(matchesItem(book, 'dan meo')).toBe(false);
  });
  it('reads an outside book without a code or a lot', () => {
    const outside = { titleSnapshot: 'Tabby', bookCodeSnapshot: null, lotLabel: null };
    expect(matchesItem(outside, 'tabby')).toBe(true);
    expect(matchesItem(outside, 'null')).toBe(false);
  });
});
