import { TaxonomyOption } from '../../books/book.models';

export function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}
function words(text: string) {
  return fold(text).split(/[\s\-&]+/).filter(Boolean);
}
/** Type-to-filter: every query word starts a label word, or one word is the label's initials. */
export function matchCategories(options: TaxonomyOption[], query: string): TaxonomyOption[] {
  const q = words(query);
  if (!q.length) return options;
  return options.filter((o) => {
    const w = words(o.label);
    return (
      q.every((t) => w.some((x) => x.startsWith(t))) ||
      (q.length === 1 && w.map((x) => x[0]).join('').startsWith(q[0]))
    );
  });
}
