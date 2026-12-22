import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_SITE_ORIGIN, PublicApi } from '../../catalogue/public-api';
import { PageMetadata } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { ComboDetailPage } from './combo-detail-page';
import { card, detail } from '../combo-test-data';

const BANNED = /còn hàng|hết hàng|in stock|out of stock|sold out|%/i;
const config = () => of({ hotlineUrl: null, groupUrl: null });

describe('Combo detail page', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    document.head.querySelectorAll('script[data-combo-ld]').forEach((s) => s.remove());
    vi.restoreAllMocks();
  });
  const open = async (combo: unknown, url = '/combo-sach/combo-bien-xanh-cb-000001', response?: ResponseInit) => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'combo-sach/:slug', component: ComboDetailPage }]),
      { provide: PublicApi, useValue: { combo, contact: config } },
      { provide: PUBLIC_SITE_ORIGIN, useValue: 'https://memay.test' },
      ...(response ? [{ provide: RESPONSE_INIT, useValue: response }] : []),
    ] });
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl(url, ComboDetailPage);
    h.detectChanges();
    return h;
  };

  it('shows breadcrumb, name, code and count, price, retail and saving, then the included books and related combos', async () => {
    const combo = vi.fn(() => of(detail()));
    const el = (await open(combo)).routeNativeElement!;
    expect(combo).toHaveBeenCalledWith('cb-000001');
    expect(el.querySelector('app-breadcrumb a[href="/combo-sach"]')).not.toBeNull();
    expect(el.querySelector('h1')!.textContent).toContain('Combo biển xanh');
    expect(el.querySelector('.combo-code')!.textContent).toContain('CB-000001');
    expect(el.querySelector('.combo-code')!.textContent).toContain('5 cuốn');
    expect(el.querySelector('.price')!.textContent).toContain('350.000');
    expect(el.querySelector('.saving')!.textContent).toContain('Mua lẻ từ 400.000');
    expect(el.querySelector('.saving')!.textContent).toContain('Tiết kiệm 50.000');
    expect(el.textContent).toContain('Bộ sách tranh nhẹ nhàng về biển.');
    expect(el.querySelector('.included')!.textContent).toContain('Combo bao gồm');
    expect(el.querySelectorAll('.included li').length).toBe(2);
    expect(el.querySelectorAll('.related app-combo-card').length).toBe(1);
    expect(el.textContent).not.toMatch(BANNED);
  });

  it('links a public book and shows a hidden book as plain title only', async () => {
    const items = [...(await open(() => of(detail()))).routeNativeElement!.querySelectorAll('.included li')];
    const shown = items[0];
    expect(shown.querySelector('a')!.getAttribute('href')).toBe('/sach/ocean-friends-mm-000101');
    expect(shown.textContent).toContain('MM-000101');
    expect(shown.textContent).toContain('120.000');
    const hidden = items[1];
    expect(hidden.textContent).toContain('Sách đang ẩn');
    expect(hidden.querySelector('a')).toBeNull();
    expect(hidden.querySelector('img')).toBeNull();
    expect(hidden.textContent).not.toMatch(/MM-|\d/);
  });

  it('frames photos with object-fit contain and has no sold-out wording for a combo that is out of books', async () => {
    const el = (await open(() => of(detail()))).routeNativeElement!;
    for (const img of el.querySelectorAll<HTMLImageElement>('.stage img, .thumbs img'))
      expect(getComputedStyle(img).objectFit).toBe('contain');
    expect(el.querySelector('.stage img')!.getAttribute('src')).toContain('size=1600&format=webp');
    expect(el.textContent).not.toMatch(BANNED);
  });

  it('prepares the Zalo text with the CB code, name, combo price and link', async () => {
    const el = (await open(() => of(detail()))).routeNativeElement!;
    const text = el.querySelector<HTMLTextAreaElement>('app-contact-dialog textarea')!.value;
    expect(text).toContain('CB-000001');
    expect(text).toContain('Combo biển xanh');
    expect(text).toMatch(/350\.000/);
    expect(text).toContain('https://memay.test/combo-sach/combo-bien-xanh-cb-000001');
    expect(el.querySelector('.contact-bar button')!.textContent).toContain('Liên hệ Mẹ Mây');
  });

  it('opens the large photo in a dialog and steps with previous and next', async () => {
    const h = await open(() => of(detail()));
    const el = h.routeNativeElement!;
    const dialog = el.querySelector<HTMLDialogElement>('dialog.lightbox')!;
    el.querySelector<HTMLButtonElement>('.stage')!.click();
    h.detectChanges();
    expect(dialog.hasAttribute('open')).toBe(true);
    const shown = () => dialog.querySelector('img')!.getAttribute('src');
    const first = shown();
    dialog.querySelector<HTMLButtonElement>('.lightbox-next')!.click();
    h.detectChanges();
    expect(shown()).not.toBe(first);
    dialog.querySelector<HTMLButtonElement>('.lightbox-prev')!.click();
    h.detectChanges();
    expect(shown()).toBe(first);
    dialog.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('writes Product JSON-LD with price and images but no availability, plus a breadcrumb', async () => {
    await open(() => of(detail()));
    const ld = JSON.parse(document.head.querySelector('script[data-combo-ld]')!.textContent!);
    const product = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'Product');
    const crumbs = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'BreadcrumbList');
    expect(product.name).toBe('Combo biển xanh');
    expect(document.title).toBe('Combo biển xanh | Mẹ Mây');
    expect(product.offers).toEqual({ '@type': 'Offer', priceCurrency: 'VND', price: 350000, url: 'https://memay.test/combo-sach/combo-bien-xanh-cb-000001' });
    expect(product.image[0]).toMatch(/^https:\/\/memay\.test\/api\/v1\/combos\/CB-000001\/images\//);
    expect(crumbs.itemListElement.length).toBe(3);
    expect(JSON.stringify(ld)).not.toContain('availability');
    expect(document.querySelector<HTMLLinkElement>('link[rel=canonical]')!.href).toBe('https://memay.test/combo-sach/combo-bien-xanh-cb-000001');
  });

  it('answers a renamed combo link with 301 to the current slug, keeping the query', async () => {
    const response: ResponseInit = { status: 200, headers: new Headers({ 'Content-Type': 'text/html' }) };
    await open(() => of(detail()), '/combo-sach/ten-cu-cb-000001?utm=zalo', response);
    expect(response.status).toBe(301);
    expect(new Headers(response.headers).get('Location')).toBe('/combo-sach/combo-bien-xanh-cb-000001?utm=zalo');
  });

  it('does not redirect when already on the current slug', async () => {
    const response: ResponseInit = { status: 200 };
    await open(() => of(detail()), undefined, response);
    expect(response.status).toBe(200);
  });

  it('answers 404 without calling the API when the link has no CB code, and when the code is unknown', async () => {
    const combo = vi.fn();
    const noCode: ResponseInit = { status: 200 };
    await open(combo, '/combo-sach/mm-000001', noCode);
    expect(combo).not.toHaveBeenCalled();
    expect(noCode.status).toBe(404);
    TestBed.resetTestingModule();
    const unknown: ResponseInit = { status: 200 };
    const h = await open(() => throwError(() => new HttpErrorResponse({ status: 404 })), '/combo-sach/x-cb-000099', unknown);
    expect(unknown.status).toBe(404);
    expect(h.routeNativeElement!.querySelector('app-public-error')).not.toBeNull();
  });

  it('answers 503 with temporaryError() when the backend fails', async () => {
    const spy = vi.spyOn(PageMetadata.prototype, 'temporaryError');
    const response: ResponseInit = { status: 200 };
    await open(() => throwError(() => new HttpErrorResponse({ status: 500 })), undefined, response);
    expect(response.status).toBe(503);
    expect(spy).toHaveBeenCalled();
    expect(document.head.querySelector('script[data-combo-ld]')).toBeNull();
  });

  it('is fully English in en-US, still without availability words or percentages', async () => {
    const h = await open(() => of(detail()));
    TestBed.inject(PublicI18n).setLang('en-US');
    h.detectChanges();
    const text = h.routeNativeElement!.textContent!;
    expect(text).toContain('5 books');
    expect(text).toContain('Included in this combo');
    expect(text).toContain('Related combos');
    expect(text).toContain('Contact');
    expect(text).not.toMatch(BANNED);
    expect(card().name).toBe('Combo biển xanh');
  });

  it('serves book covers as WebP 320 with a JPG fallback, lazily', async () => {
    const path = '/api/v1/books/ocean-friends/media/FRONT';
    const variant = (size: number, format: string) => ({ url: `${path}?size=${size}&format=${format}&v=g`, size, format, width: size * 0.75, height: size });
    const local = { role: 'FRONT', alt: null, contentPath: path, imageVariants: [320, 480, 1400].flatMap((s) => [variant(s, 'jpg'), variant(s, 'webp')]) };
    const legacy = { role: 'FRONT', alt: null, contentPath: path };
    const d = detail();
    const books = [local, legacy].map((cover) => ({ ...d.books[0], cover }));
    const el = (await open(() => of({ ...d, books }))).routeNativeElement!;
    const covers = [...el.querySelectorAll('.included picture')];
    expect(covers.length).toBe(2);
    for (const c of covers) {
      const webp = c.querySelector('source[type="image/webp"]')!.getAttribute('srcset')!;
      expect(webp).toContain('size=320&format=webp');
      expect(webp).not.toMatch(/size=(480|640|1400)/);
      expect(c.querySelector('img')!.getAttribute('src')).toContain('size=320&format=jpg');
      expect(c.querySelector('img')!.getAttribute('loading')).toBe('lazy');
    }
  });

  it('never offers the 3200px photo and gives photos their real size', async () => {
    const d = detail();
    const images = d.images.map((i) => ({ ...i, width: 1600, height: 900 }));
    const el = (await open(() => of({ ...d, images }))).routeNativeElement!;
    for (const img of el.querySelectorAll('.stage img, .lightbox img')) {
      expect(img.getAttribute('srcset')).toContain('1600w');
      expect(img.getAttribute('srcset')).not.toContain('3200');
    }
    for (const img of el.querySelectorAll('.stage img, .thumbs img')) {
      expect(img.getAttribute('width')).toBe('1600');
      expect(img.getAttribute('height')).toBe('900');
    }
  });

  /**
   * jsdom has no showModal/close, and other specs in the same worker leave stubs that never fire `close`.
   * Install a dialog that behaves like a browser's, whatever ran before.
   */
  function browserDialog(dialog: HTMLDialogElement) {
    dialog.showModal = () => dialog.setAttribute('open', '');
    dialog.close = () => {
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    };
  }

  it('closes the large photo with Esc and gives focus back to the photo that opened it', async () => {
    const h = await open(() => of(detail()));
    const el = h.routeNativeElement!;
    document.body.appendChild(h.fixture.nativeElement);
    const dialog = el.querySelector<HTMLDialogElement>('dialog.lightbox')!;
    browserDialog(dialog);
    const stage = el.querySelector<HTMLButtonElement>('.stage')!;
    stage.click();
    const close = dialog.querySelector<HTMLButtonElement>('.lightbox-close')!;
    close.focus();
    expect(document.activeElement).toBe(close);
    close.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(stage);
  });

  it('gives focus back when the browser closes the dialog by itself', async () => {
    const h = await open(() => of(detail()));
    const el = h.routeNativeElement!;
    document.body.appendChild(h.fixture.nativeElement);
    const dialog = el.querySelector<HTMLDialogElement>('dialog.lightbox')!;
    browserDialog(dialog);
    const stage = el.querySelector<HTMLButtonElement>('.stage')!;
    stage.click();
    dialog.querySelector<HTMLButtonElement>('.lightbox-close')!.focus();
    dialog.removeAttribute('open');
    dialog.dispatchEvent(new Event('close'));
    expect(document.activeElement).toBe(stage);
  });
});
