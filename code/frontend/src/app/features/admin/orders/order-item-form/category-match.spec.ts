import { TaxonomyOption } from '../../books/book.models';
import { matchCategories } from './category-match';

const labels = [
  'Board book',
  'Picture book',
  'Bách khoa toàn thư & khoa học',
  'Lịch sử',
  'Chapter',
  'Tuyển tập truyện',
  'Tập đọc',
  'Nấu ăn - thủ công - activity book',
  'Kinh Thánh',
];
const options = labels.map((label, sortOrder) => ({ code: `C${sortOrder}`, label, sortOrder })) as TaxonomyOption[];
const names = (q: string) => matchCategories(options, q).map((o) => o.label);

describe('matchCategories', () => {
  it('lists everything in the original order for an empty query', () => {
    expect(names('')).toEqual(labels);
    expect(names('  ')).toEqual(labels);
  });
  it('matches word prefixes ignoring case and accents', () => {
    expect(names('pic')).toEqual(['Picture book']);
    expect(names('lich')).toEqual(['Lịch sử']);
    expect(names('LỊCH')).toEqual(['Lịch sử']);
    expect(names('kinh th')).toEqual(['Kinh Thánh']);
    expect(names('nau an')).toEqual(['Nấu ăn - thủ công - activity book']);
  });
  it('matches the initials of a label', () => {
    expect(names('bb')).toEqual(['Board book']);
    expect(names('bk')).toEqual(['Bách khoa toàn thư & khoa học']);
  });
  it('returns nothing for text that matches no label', () => {
    expect(names('zzz')).toEqual([]);
  });
});
