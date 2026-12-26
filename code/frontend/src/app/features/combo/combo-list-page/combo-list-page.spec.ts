import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicApi } from '../../catalogue/public-api';
import { PageMetadata } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { ComboListPage } from './combo-list-page';
import { card } from '../combo-test-data';

const page = (totalPages = 1) => ({
  items: [card(), card({ code: 'CB-000002', urlSlug: 'combo-nong-trai-cb-000002', name: 'Combo nông trại', itemCount: 3, priceVnd: 190000, referenceVnd: null, savingVnd: null, cover: null })],
  page: 0, size: 20, totalElements: 2, totalPages,
});
const BANNED = /còn hàng|hết hàng|in stock|out of stock|sold out|%/i;

describe('Combo list page', () => {
  afterEach(() => { TestBed.resetTestingModule(); localStorage.clear(); });
  const open = async (combos: unknown, url = '/combo-sach', response?: ResponseInit) => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'combo-sach', component: ComboListPage }]),
      { provide: PublicApi, useValue: { combos } },
      ...(response ? [{ provide: RESPONSE_INIT, useValue: response }] : []),
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl(url, ComboListPage);
    h.detectChanges();
    return h;
  };

  it('shows a card per combo: lazy 800 WebP image, name, count, price, retail and saving only when present', async () => {
    const combos = vi.fn(() => of(page()));
    const el = (await open(combos)).routeNativeElement!;
    expect(combos).toHaveBeenCalledWith(0);
    const cards = el.querySelectorAll('app-combo-card');
    expect(cards.length).toBe(2);
    const first = cards[0];
    const img = first.querySelector('img')!;
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('src')).toContain('size=800&format=webp');
    expect(getComputedStyle(img).objectFit).toBe('contain');
    expect(first.querySelector('a')!.getAttribute('href')).toBe('/combo-sach/combo-bien-xanh-cb-000001');
    expect(first.textContent).toContain('Combo biển xanh');
    expect(first.textContent).toContain('5 cuốn');
    expect(first.textContent).toContain('350.000');
    expect(first.textContent).toContain('Mua lẻ từ');
    expect(first.textContent).toContain('Tiết kiệm');
    expect(cards[1].textContent).not.toContain('Mua lẻ từ');
    expect(cards[1].textContent).not.toContain('Tiết kiệm');
    expect(el.querySelector('h1')!.textContent).toContain('Combo sách');
  });

  it('has neither a percentage nor an availability label, in vi and en-US', async () => {
    const h = await open(() => of(page()));
    expect(h.routeNativeElement!.textContent).not.toMatch(BANNED);
    TestBed.inject(PublicI18n).setLang('en-US');
    h.detectChanges();
    const text = h.routeNativeElement!.textContent!;
    expect(text).toContain('Book Combos');
    expect(text).toContain('5 books');
    expect(text).not.toMatch(BANNED);
  });

  it('pages with real links and asks the API for the zero-based page', async () => {
    const combos = vi.fn(() => of({ ...page(3), page: 1 }));
    const el = (await open(combos, '/combo-sach?page=2')).routeNativeElement!;
    expect(combos).toHaveBeenCalledWith(1);
    expect(el.querySelector('app-pagination a[rel~="next"]')!.getAttribute('href')).toBe('/combo-sach?page=3');
    expect(el.querySelector('app-pagination a[rel~="prev"]')!.getAttribute('href')).toBe('/combo-sach');
  });

  it('describes its breadcrumb to search engines and removes it on leaving', async () => {
    const h = await open(() => of(page()));
    const lists = () => [...document.head.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((s) => JSON.parse(s.textContent!)['@graph'] ?? [])
      .filter((n: { '@type': string }) => n['@type'] === 'BreadcrumbList');
    expect(lists()).toHaveLength(1);
    const items = lists()[0].itemListElement;
    expect(items.map((i: { name: string }) => i.name)).toEqual(['Trang chủ', 'Combo sách']);
    expect(items[1].item).toMatch(/^https?:\/\/[^/]+\/combo-sach$/);
    h.fixture.destroy();
    expect(lists()).toHaveLength(0);
  });

  it('answers 503 and uses the temporary-error metadata when the backend fails', async () => {
    const response: ResponseInit = { status: 200 };
    const spy = vi.spyOn(PageMetadata.prototype, 'temporaryError');
    const h = await open(() => throwError(() => new HttpErrorResponse({ status: 500 })), '/combo-sach', response);
    expect(response.status).toBe(503);
    expect(spy).toHaveBeenCalled();
    expect(h.routeNativeElement!.querySelector('app-public-error')).not.toBeNull();
  });

  it('shows an empty notice without cards when there are no combos', async () => {
    const el = (await open(() => of({ ...page(0), items: [], totalElements: 0 }))).routeNativeElement!;
    expect(el.querySelector('app-combo-card')).toBeNull();
    expect(el.textContent).toContain('Chưa có combo');
  });
});
