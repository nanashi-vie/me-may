import { Pagination } from '../../../shared/pagination/pagination';
import { PublicSkeleton } from '../public-skeleton/public-skeleton';
import { Component, RESPONSE_INIT, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, startWith, Subject, switchMap, tap } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PublicApi } from '../public-api';
import { AgeGroup, CategoryCode, CatalogueFilter, Page, PublicBook, Taxonomy } from '../public.models';
import {
  categoryLabel,
  DEFAULT_AGE_GROUPS,
  DEFAULT_CATEGORIES,
  filterParams,
  readFilters,
} from '../catalogue-state';
import { BookCard } from '../book-card/book-card';
import { PublicError } from '../public-error';
import { PublicClock } from '../public-clock';
import { PageMetadata } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { TaxonomyOption } from '../../admin/books/book.models';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';

@Component({
  selector: 'app-catalogue-page',
  imports: [Pagination, PublicSkeleton, FormsModule, RouterLink, BookCard, PublicError, Breadcrumb],
  templateUrl: './catalogue-page.html',
  styleUrl: './catalogue-page.scss',
})
export class CataloguePage {
  protected readonly i18n = inject(PublicI18n);
  readonly api = inject(PublicApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly refreshRequests = new Subject<void>();
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  private readonly meta = inject(PageMetadata);
  readonly loading = signal(true);
  readonly error = signal(0);
  readonly page = signal<Page<PublicBook> | null>(null);
  readonly collectionName = signal<string | null>(null);
  readonly topicName = signal<string | null>(null);
  readonly isCollection = signal(false);
  readonly isTopic = signal(false);
  readonly topicDescription = signal<string | null>(null);
  readonly taxonomy = signal<Taxonomy | null>(null);
  readonly categories = computed<TaxonomyOption<CategoryCode>[]>(() => {
    const list = this.taxonomy()?.categories;
    return list?.length ? list : DEFAULT_CATEGORIES;
  });
  readonly ageGroups = computed<TaxonomyOption<AgeGroup>[]>(() => {
    const list = this.taxonomy()?.ageGroups;
    return list?.length ? list : DEFAULT_AGE_GROUPS;
  });
  readonly topics = computed<TaxonomyOption[]>(() => this.taxonomy()?.topics ?? []);
  readonly applied = signal<CatalogueFilter>(readFilters(this.route.snapshot.queryParamMap));
  readonly title = computed(() => {
    if (this.isTopic() && this.topicName()) return this.topicName()!;
    if (this.isCollection() && this.collectionName()) return this.collectionName()!;
    const cat = this.applied().category;
    if (!cat) return this.i18n.t().catalogue.allBooksTitle;
    const match = this.categories().find((c) => c.code === cat);
    return this.i18n.categoryLabel(cat, match?.label ?? categoryLabel(cat, this.categories(), this.i18n.lang()));
  });
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const l = this.i18n.t().layout;
    const c = this.i18n.t().catalogue;
    if (this.isTopic()) {
      return [
        { label: l.navHome, link: '/' },
        { label: c.allBooksTitle, link: '/sach' },
        { label: this.title() },
      ];
    }
    if (this.isCollection()) {
      return [
        { label: l.navHome, link: '/' },
        { label: l.navCollections },
        { label: this.title() },
      ];
    }
    if (this.applied().category) {
      return [
        { label: l.navHome, link: '/' },
        { label: c.allBooksTitle, link: '/sach' },
        { label: this.title() },
      ];
    }
    return [
      { label: l.navHome, link: '/' },
      { label: c.allBooksTitle },
    ];
  });
  readonly now = inject(PublicClock).now;
  readonly isFacetOrSearch = computed(() => {
    const f = this.applied();
    return Boolean(
      f.q ||
        f.binding ||
        f.age.length ||
        f.topic?.length ||
        f.sort !== 'newest' ||
        ((this.isTopic() || this.isCollection()) && f.category),
    );
  });
  readonly pageQuery = (zeroBasedPage: number): Params =>
    filterParams({ ...this.applied(), page: zeroBasedPage + 1 });
  private expired = '';
  draft: CatalogueFilter = readFilters(this.route.snapshot.queryParamMap);

  constructor() {
    effect(() => {
      this.i18n.lang();
      this.syncMetadata();
    });
    effect(() => {
      const p = this.page(),
        now = this.now();
      const key = p?.items
        .filter((b) => b.saleEndsAt && now >= Date.parse(b.saleEndsAt))
        .map((b) => b.slug + b.saleEndsAt)
        .join(',');
      if (key && this.expired !== key) {
        this.expired = key;
        this.retry();
      }
    });
    this.api
      .taxonomy()
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (t) => this.taxonomy.set(t), error: () => {} });
    combineLatest([
      this.route.paramMap,
      this.route.queryParamMap,
      this.refreshRequests.pipe(startWith(undefined)),
    ])
      .pipe(
        tap(([params, p]) => {
          const f = readFilters(p);
          const slug = params.get('slug') || undefined;
          const topicMode = this.route.snapshot.data['mode'] === 'topic';
          this.isTopic.set(Boolean(topicMode && slug));
          this.isCollection.set(Boolean(!topicMode && slug));
          this.applied.set(f);
          this.draft = { ...f, age: [...f.age], topic: [...(f.topic ?? [])] };
          if (!slug) {
            this.topicDescription.set(null);
            this.topicName.set(null);
            this.collectionName.set(null);
          }
          this.loading.set(true);
          this.error.set(0);
        }),
        switchMap(([p]) => {
          const slug = p.get('slug') || undefined;
          const topicMode = this.route.snapshot.data['mode'] === 'topic';
          return this.api
            .books(
              readFilters(this.route.snapshot.queryParamMap),
              !topicMode ? slug : undefined,
              topicMode ? slug : undefined,
            )
            .pipe(
              map((data) => ({ data, error: 0 })),
              catchError((e: HttpErrorResponse) =>
                of({ data: null, error: e.status === 404 ? 404 : 503 }),
              ),
            );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ data, error }) => {
        this.loading.set(false);
        this.error.set(error);
        if (error) {
          if (this.response) this.response.status = error;
          this.syncMetadata();
          return;
        }
        const result = data!;
        if ('topic' in result) {
          this.topicName.set(result.topic.name);
          this.collectionName.set(null);
          this.topicDescription.set(result.topic.description);
          this.page.set(result.books);
        } else if ('collection' in result) {
          this.topicDescription.set(null);
          this.topicName.set(null);
          this.collectionName.set(result.collection.name);
          this.page.set(result.books);
        } else {
          this.topicDescription.set(null);
          this.topicName.set(null);
          this.collectionName.set(null);
          this.page.set(result);
        }
        this.syncMetadata();
      });
  }

  private syncMetadata() {
    const err = this.error();
    if (err) {
      this.meta.unavailable(err);
      return;
    }
    if (this.loading() || !this.page()) return;
    const f = this.applied();
    const slug = this.route.snapshot.paramMap.get('slug') || '';
    const basePath =
      this.isTopic() && slug
        ? '/chu-de/' + encodeURIComponent(slug)
        : this.isCollection() && slug
          ? '/bo-suu-tap/' + encodeURIComponent(slug)
          : f.category
            ? '/sach?category=' + encodeURIComponent(f.category)
            : '/sach';
    const isEmpty = (this.page()?.totalElements ?? 0) === 0;
    const noindex = this.isFacetOrSearch() || isEmpty;
    const canonicalPath =
      noindex || f.page <= 1
        ? basePath
        : basePath.includes('?')
          ? `${basePath}&page=${f.page}`
          : `${basePath}?page=${f.page}`;
    const pageTitle =
      !noindex && f.page > 1
        ? `${this.title()} – ${this.i18n.lang() === 'en-US' ? 'Page' : 'Trang'} ${f.page} | Mẹ Mây`
        : `${this.title()} | Mẹ Mây`;
    const description =
      this.isTopic() && this.topicDescription()
        ? this.topicDescription()!
        : this.isTopic() || this.isCollection() || f.category
          ? `${this.title()} — ${this.i18n.t().catalogue.metaDefaultDesc}`
          : this.i18n.t().catalogue.metaDefaultDesc;
    this.meta.set(
      pageTitle,
      description,
      canonicalPath,
      undefined,
      noindex ? { robots: 'noindex, follow' } : undefined,
    );
  }

  categoryParams(category: string): Params {
    if (this.isCollection()) return category ? { category } : {};
    return filterParams({ ...this.applied(), category, binding: '', page: 1 });
  }

  bindingParams(binding: string): Params {
    return filterParams({ ...this.applied(), binding, page: 1 });
  }

  toggleAge(code: string, event: Event) {
    this.draft.age = (event.target as HTMLInputElement).checked
      ? [...this.draft.age, code]
      : this.draft.age.filter((a) => a !== code);
  }

  toggleTopic(slug: string, event: Event) {
    const current = this.draft.topic ?? [];
    this.draft.topic = (event.target as HTMLInputElement).checked
      ? [...current, slug]
      : current.filter((t) => t !== slug);
  }

  changeSort(sort: string) {
    this.draft.sort = sort;
    const f = { ...this.applied(), sort, page: 1 };
    void this.router.navigate([], { relativeTo: this.route, queryParams: filterParams(f) });
  }

  clearQuery() {
    this.draft.q = '';
    const f = { ...this.applied(), q: '', page: 1 };
    void this.router.navigate([], { relativeTo: this.route, queryParams: filterParams(f) });
  }

  apply(page = 1) {
    const f = { ...this.draft, page };
    if (!f.category || f.category === 'BOARD_BOOK') f.binding = '';
    void this.router.navigate([], { relativeTo: this.route, queryParams: filterParams(f) });
  }

  changePage(page: number) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: filterParams({ ...this.applied(), page: page + 1 }),
    });
  }

  reset() {
    this.draft = readFilters({ get: () => null, getAll: () => [] } as never);
    this.apply();
  }

  retry() {
    this.refreshRequests.next();
  }
}
