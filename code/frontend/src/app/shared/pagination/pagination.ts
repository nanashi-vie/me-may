import { Component, computed, inject, input, output } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { PublicI18n } from '../../core/i18n/public-i18n';

/** Zero-based page indices; work stays bounded even for very large catalogues. */
export function pageTokens(page: number, totalPages: number): (number | 'gap')[] {
  if (totalPages <= 0) return [];
  const start = Math.max(0, Math.min(page - 2, totalPages - 5));
  const nearby = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
  const pages = [...new Set([0, ...nearby, totalPages - 1])];
  const tokens: (number | 'gap')[] = [];
  for (const current of pages) {
    const previous = tokens.at(-1);
    if (typeof previous === 'number' && current - previous > 1) {
      tokens.push(current - previous === 2 ? previous + 1 : 'gap');
    }
    tokens.push(current);
  }
  return tokens;
}

@Component({
  selector: 'app-pagination',
  imports: [RouterLink],
  templateUrl: './pagination.html',
  styleUrl: './pagination.scss',
})
export class Pagination {
  private readonly i18n = inject(PublicI18n);
  readonly page = input(0);
  readonly totalPages = input(0);
  readonly disabled = input(false);
  readonly label = input('Phân trang');
  readonly localized = input(false);
  readonly pageQuery = input<((page: number) => Params) | null>(null);
  readonly nofollow = input(false);
  readonly pageChange = output<number>();
  readonly tokens = computed(() => pageTokens(this.page(), this.totalPages()));
  readonly navLabel = computed(() =>
    this.localized() && this.label() === 'Phân trang'
      ? this.i18n.t().layout.pagination.label
      : this.label(),
  );
  readonly prevLabel = computed(() =>
    this.localized() ? this.i18n.t().layout.pagination.previous : 'Trang trước',
  );
  readonly nextLabel = computed(() =>
    this.localized() ? this.i18n.t().layout.pagination.next : 'Trang sau',
  );
  readonly pagePrefix = computed(() =>
    this.localized() ? this.i18n.t().layout.pagination.pagePrefix : 'Trang ',
  );

  prevRel() {
    return this.nofollow() ? 'nofollow prev' : 'prev';
  }

  nextRel() {
    return this.nofollow() ? 'nofollow next' : 'next';
  }

  pageRel() {
    return this.nofollow() ? 'nofollow' : null;
  }

  select(page: number) {
    if (
      this.disabled() ||
      !Number.isInteger(page) ||
      page < 0 ||
      page >= this.totalPages() ||
      page === this.page()
    )
      return;
    this.pageChange.emit(page);
  }
}
