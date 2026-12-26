import type { BreadcrumbItem } from '../shared/breadcrumb/breadcrumb';

/** The trail above a page, for search engines. The last item is the page itself, at `url`. */
export function breadcrumbList(items: readonly BreadcrumbItem[], origin: string, url: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      item: item.link
        ? origin + item.link + (item.queryParams ? '?' + new URLSearchParams(item.queryParams) : '')
        : url,
    })),
  };
}

/** Replaces this page's block of structured data; without a graph it only removes it. */
export function writeStructuredData(doc: Document, attribute: string, graph?: readonly object[]) {
  doc.head.querySelectorAll(`script[${attribute}]`).forEach((s) => s.remove());
  if (!graph) return;
  const script = doc.createElement('script');
  script.type = 'application/ld+json';
  script.setAttribute(attribute, '');
  script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  doc.head.appendChild(script);
}
