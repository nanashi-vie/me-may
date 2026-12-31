import { Pagination } from '../../../shared/pagination/pagination';
import { PublicSkeleton } from '../public-skeleton/public-skeleton';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, RESPONSE_INIT, computed, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, startWith, Subject, switchMap, tap } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PUBLIC_SITE_ORIGIN, PublicApi } from '../public-api';
import { AgeGroup, CategoryCode, CatalogueFilter, Page, PublicBook, Taxonomy } from '../public.models';
import {
  categoryLabel,
  DEFAULT_AGE_GROUPS,
  DEFAULT_CATEGORIES,
  filterParams,
  PRICE_RANGES,
  readFilters,
} from '../catalogue-state';
import { BookCard } from '../book-card/book-card';
import { PublicError } from '../public-error';
import { PublicClock } from '../public-clock';
import { SHOP_ZALO_URL } from '../../../core/outage/outage-page';
import { breadcrumbList, writeStructuredData } from '../../../core/structured-data';
import { PageMetadata, siteTitle } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { TaxonomyOption } from '../../admin/books/book.models';
import { TopicBanner } from '../topic-banner/topic-banner';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';

type GroupKey = 'price' | 'age' | 'level' | 'feature' | 'topic';
interface FilterGroup {
  key: GroupKey;
  label: string;
  options: { code: string; label: string }[];
}

@Component({
  selector: 'app-catalogue-page',
  imports: [NgTemplateOutlet, Pagination, PublicSkeleton, RouterLink, BookCard, PublicError, Breadcrumb, TopicBanner],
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
  private readonly document = inject(DOCUMENT);
  private readonly origin = inject(PUBLIC_SITE_ORIGIN);
  protected readonly zaloUrl = SHOP_ZALO_URL;
  readonly loading = signal(true);
  readonly error = signal(0);
  readonly page = signal<Page<PublicBook> | null>(null);
  readonly topicSlug = signal('');
  readonly topicName = signal<string | null>(null);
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
  /** A search on /sach takes over the page title; a topic keeps its name and shows the words below it. */
  readonly searching = computed(() => !this.isTopic() && !!this.applied().q);
  readonly title = computed(() => {
    if (this.searching()) {
      const t = this.i18n.t().catalogue;
      return t.resultsForPrefix + this.applied().q + t.resultsForSuffix;
    }
    if (this.isTopic()) {
      const name = this.topicName() ?? this.topics().find((o) => o.code === this.topicSlug())?.label;
      if (name || this.loading()) return name ?? '';
    }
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
    if (this.applied().category || this.searching()) {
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
        f.price.length ||
        f.level.length ||
        f.feature.length ||
        f.topic.length ||
        f.sort !== 'newest' ||
        (this.isTopic() && f.category),
    );
  });
  readonly pageQuery = (zeroBasedPage: number): Params =>
    filterParams({ ...this.applied(), page: zeroBasedPage + 1 });
  private expired = '';
  /** What the checkboxes show: the applied filter plus ticks whose navigation is pending or, in the dialog, unconfirmed. */
  readonly draft = signal<CatalogueFilter>(this.applied());
  private readonly filterDialog = viewChild<ElementRef<HTMLDialogElement>>('filterDialog');
  private readonly openGroups = signal<ReadonlySet<string>>(
    new Set(['category', 'binding', 'price', 'age', 'level', 'feature', 'topic']),
  );
  readonly groups = computed<FilterGroup[]>(() => {
    const t = this.i18n.t().catalogue;
    const groups: FilterGroup[] = [
      { key: 'price', label: t.priceHeading, options: PRICE_RANGES.map((code) => ({ code, label: t.priceRanges[code] })) },
      { key: 'age', label: t.ageHeading, options: this.ageGroups().map((a) => ({ code: a.code, label: a.label + t.ageSuffix })) },
      { key: 'level', label: t.levelHeading, options: this.taxonomy()?.readingLevels ?? [] },
      {
        key: 'feature',
        label: t.featureHeading,
        options: (this.taxonomy()?.features ?? []).map((f) => ({ code: f.code, label: this.i18n.featureLabel(f.code, f.label) })),
      },
    ];
    if (!this.isTopic()) groups.push({ key: 'topic', label: t.topicsHeading, options: this.topics() });
    return groups.filter((g) => g.options.length);
  });
  readonly bindings = computed(() => {
    const t = this.i18n.t().catalogue;
    return [
      { code: '', label: t.bindingAll },
      { code: 'PAPERBACK', label: t.bindingPaperback },
      { code: 'HARDCOVER', label: t.bindingHardcover },
    ];
  });
  readonly filterCount = computed(() => {
    const f = this.applied();
    const topics = this.isTopic() ? 0 : f.topic.length;
    return (f.binding ? 1 : 0) + f.price.length + f.age.length + f.level.length + f.feature.length + topics;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => writeStructuredData(this.document, 'data-list-ld'));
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
          this.applied.set(f);
          this.draft.set(f);
          this.openSelected(f);
          if (this.topicSlug() !== (slug ?? '')) {
            this.topicSlug.set(slug ?? '');
            this.topicDescription.set(null);
            this.topicName.set(null);
          }
          this.loading.set(true);
          this.error.set(0);
        }),
        switchMap(([p]) => {
          const slug = p.get('slug') || undefined;
          const topicMode = this.route.snapshot.data['mode'] === 'topic';
          return this.api
            .books(readFilters(this.route.snapshot.queryParamMap), topicMode ? slug : undefined)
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
          this.topicDescription.set(result.topic.description);
          this.page.set(result.books);
        } else {
          this.topicDescription.set(null);
          this.topicName.set(null);
          this.page.set(result);
        }
        this.syncMetadata();
      });
  }

  private syncMetadata() {
    const err = this.error();
    if (err) {
      writeStructuredData(this.document, 'data-list-ld');
      this.meta.unavailable(err);
      return;
    }
    if (this.loading() || !this.page()) return;
    const f = this.applied();
    const slug = this.route.snapshot.paramMap.get('slug') || '';
    const basePath =
      this.isTopic() && slug
        ? '/chu-de/' + encodeURIComponent(slug)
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
        ? siteTitle(`${this.title()} – ${this.i18n.lang() === 'en-US' ? 'Page' : 'Trang'} ${f.page}`)
        : siteTitle(this.title());
    const description =
      this.isTopic() && this.topicDescription()
        ? this.topicDescription()!
        : this.isTopic() || f.category
          ? `${this.title()} — ${this.i18n.t().catalogue.metaDefaultDesc}`
          : this.i18n.t().catalogue.metaDefaultDesc;
    this.meta.set(
      pageTitle,
      description,
      canonicalPath,
      undefined,
      noindex ? { robots: 'noindex, follow' } : undefined,
    );
    writeStructuredData(this.document, 'data-list-ld', [
      breadcrumbList(this.breadcrumbs(), this.origin, this.origin + canonicalPath),
    ]);
  }

  categoryParams(category: string): Params {
    return filterParams({ ...this.applied(), category, page: 1 });
  }

  bindingParams(binding: string): Params {
    return filterParams({ ...this.applied(), binding, page: 1 });
  }

  isOpen(key: string) {
    return this.openGroups().has(key) ? '' : null;
  }

  onToggle(key: string, event: Event) {
    const open = (event.target as HTMLDetailsElement).open;
    if (open === this.openGroups().has(key)) return;
    this.openGroups.update((keys) => {
      const next = new Set(keys);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  private openSelected(f: CatalogueFilter) {
    const used = (['price', 'age', 'level', 'feature', 'topic'] as const).filter((key) => f[key].length);
    if (used.some((key) => !this.openGroups().has(key))) this.openGroups.update((keys) => new Set([...keys, ...used]));
  }

  /** Sidebar ticks filter at once; dialog ticks wait for applyDraft(). */
  toggle(key: GroupKey, code: string, event: Event, live: boolean) {
    const checked = (event.target as HTMLInputElement).checked;
    this.draft.update((f) => ({ ...f, [key]: checked ? [...f[key], code] : f[key].filter((v) => v !== code) }));
    if (live) this.navigate(this.draft());
  }

  chooseBinding(binding: string) {
    this.draft.update((f) => ({ ...f, binding }));
  }

  clearGroups() {
    this.clearDraft();
    this.navigate(this.draft());
  }

  clearDraft() {
    this.draft.update((f) => ({ ...f, binding: '', price: [], age: [], level: [], feature: [], topic: [] }));
  }

  resetDraft() {
    this.draft.set(this.applied());
  }

  openFilters() {
    this.resetDraft();
    this.filterDialog()?.nativeElement.showModal();
  }

  closeFilters() {
    this.filterDialog()?.nativeElement.close();
  }

  applyDraft() {
    this.navigate(this.draft());
    this.closeFilters();
  }

  private navigate(f: CatalogueFilter, page = 1) {
    void this.router.navigate([], { relativeTo: this.route, queryParams: filterParams({ ...f, page }) });
  }

  changeSort(sort: string) {
    this.navigate({ ...this.applied(), sort });
  }

  clearQuery() {
    this.navigate({ ...this.applied(), q: '' });
  }

  changePage(page: number) {
    this.navigate(this.applied(), page + 1);
  }

  /** Drops every filter and keeps the search words. */
  reset() {
    const { q } = this.applied();
    void this.router.navigate([], { relativeTo: this.route, queryParams: q ? { q } : {} });
  }

  retry() {
    this.refreshRequests.next();
  }
}
