/** Public book path: `/sach/<title>-mm-000767` (BOOK-URL-01). The API is still keyed by the code. */
export function bookPath(book: { slug: string; urlSlug?: string }): string {
  return '/sach/' + (book.urlSlug ?? book.slug);
}

/** The book code at the end of a `/sach/:slug` parameter, lowercased like the API slug. */
export function bookCodeFromParam(param: string | null): string | null {
  return param?.match(/(mm-\d+)$/i)?.[1].toLowerCase() ?? null;
}
