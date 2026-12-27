import { Component, DestroyRef, DOCUMENT, RESPONSE_INIT, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, Subject, switchMap, combineLatest } from 'rxjs';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { PageMetadata, siteTitle } from '../../../core/page-metadata';
import { breadcrumbList, writeStructuredData } from '../../../core/structured-data';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { Pagination } from '../../../shared/pagination/pagination';
import { PUBLIC_SITE_ORIGIN, PublicApi } from '../../catalogue/public-api';
import { PublicError } from '../../catalogue/public-error';
import { PublicSkeleton } from '../../catalogue/public-skeleton/public-skeleton';
import { ComboCard, Page } from '../../catalogue/public.models';
import { ComboCardView } from '../combo-card/combo-card';

/** `/combo-sach`: combos on sale, newest first, 20 a page. */
@Component({
  selector: 'app-combo-list-page',
  imports: [Breadcrumb, ComboCardView, Pagination, PublicError, PublicSkeleton, RouterLink],
  templateUrl: './combo-list-page.html',
  styleUrl: './combo-list-page.scss',
})
export class ComboListPage {
  protected readonly i18n = inject(PublicI18n);
  private readonly api = inject(PublicApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly meta = inject(PageMetadata);
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  private readonly document = inject(DOCUMENT);
  private readonly origin = inject(PUBLIC_SITE_ORIGIN);
  private readonly retryRequests = new Subject<void>();
  readonly loading = signal(true);
  readonly error = signal(0);
  readonly page = signal<Page<ComboCard> | null>(null);
  readonly pageNumber = signal(1);

  readonly pageQuery = (zeroBased: number): Params => (zeroBased > 0 ? { page: zeroBased + 1 } : {});

  breadcrumbs(): BreadcrumbItem[] {
    return [{ label: this.i18n.t().layout.navHome, link: '/' }, { label: this.i18n.t().catalogue.combo.listTitle }];
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => writeStructuredData(this.document, 'data-list-ld'));
    effect(() => {
      this.i18n.lang();
      this.syncMetadata();
    });
    combineLatest([this.route.queryParamMap, this.retryRequests.pipe(startWith(undefined))])
      .pipe(
        switchMap(([q]) => {
          const n = Number(q.get('page') || 1);
          const page = Number.isSafeInteger(n) && n > 0 ? n : 1;
          this.pageNumber.set(page);
          this.loading.set(true);
          return this.api.combos(page - 1).pipe(
            map((data) => ({ data, error: 0 })),
            catchError((e) => of({ data: null, error: e?.status === 404 ? 404 : 503 })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ data, error }) => {
        this.loading.set(false);
        this.error.set(error);
        this.page.set(data);
        if (error && this.response) this.response.status = error;
        this.syncMetadata();
      });
  }

  private syncMetadata() {
    const err = this.error();
    if (err) {
      this.meta.unavailable(err);
      writeStructuredData(this.document, 'data-list-ld');
      return;
    }
    const c = this.i18n.t().catalogue.combo;
    const n = this.pageNumber();
    const path = '/combo-sach' + (n > 1 ? '?page=' + n : '');
    this.meta.set(siteTitle(c.listTitle), c.listDescription, path);
    writeStructuredData(this.document, 'data-list-ld', [breadcrumbList(this.breadcrumbs(), this.origin, this.origin + path)]);
  }

  changePage(zeroBased: number) {
    void this.router.navigate([], { relativeTo: this.route, queryParams: this.pageQuery(zeroBased) });
  }

  retry() {
    this.retryRequests.next();
  }
}
