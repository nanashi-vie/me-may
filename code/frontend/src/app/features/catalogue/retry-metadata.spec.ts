import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, Subject, of } from 'rxjs';
import { vi } from 'vitest';
import { Meta, Title } from '@angular/platform-browser';
import { PageMetadata } from '../../core/page-metadata';
import { HomePage } from '../home/home-page';
import { FlashSalePage } from './flash-sale-page/flash-sale-page';
import { PublicApi } from './public-api';
// The home page holds a deferred block, so its metadata resolves asynchronously.
beforeAll(async () => {
  await TestBed.configureTestingModule({ imports: [HomePage] }).compileComponents();
  TestBed.resetTestingModule();
});

describe('Retry restores successful page metadata', () => {
  for (const kind of ['home', 'sale'])
    it(kind + ' clears error title/noindex after retry', () => {
      const pending = new Subject<any>();
      const data =
        kind === 'home'
          ? { shelves: [] }
          : { serverNow: new Date().toISOString(), endsAt: null, items: [] };
      const request = vi.fn().mockReturnValueOnce(pending).mockReturnValueOnce(of(data));
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          {
            provide: PublicApi,
            useValue: {
              live: () => NEVER,
              home: kind === 'home' ? request : () => of({ shelves: [] }),
              sale:
                kind === 'sale'
                  ? request
                  : () => of({ serverNow: new Date().toISOString(), endsAt: null, items: [] }),
            },
          },
        ],
      });
      const f =
        kind === 'home'
          ? TestBed.createComponent(HomePage)
          : TestBed.createComponent(FlashSalePage);
      pending.error({ status: 503 });
      f.componentInstance.load();
      expect(TestBed.inject(Title).getTitle()).toContain(
        kind === 'home' ? 'Mẹ Mây — Sách ngoại văn cho bé' : 'Flash Sale',
      );
      expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
    });
});

describe('Leaving page cancels its metadata updates', () => {
  for (const kind of ['home', 'sale'])
    it(kind + ' ignores a late failure after navigation', () => {
      const pending = new Subject<any>();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          {
            provide: PublicApi,
            useValue: {
              live: () => NEVER,
              home: kind === 'home' ? () => pending : () => of({ shelves: [] }),
              sale:
                kind === 'sale'
                  ? () => pending
                  : () => of({ serverNow: new Date().toISOString(), endsAt: null, items: [] }),
            },
          },
        ],
      });
      const f =
        kind === 'home'
          ? TestBed.createComponent(HomePage)
          : TestBed.createComponent(FlashSalePage);
      f.destroy();
      TestBed.inject(Title).setTitle('Next page');
      pending.error({ status: 503 });
      expect(TestBed.inject(Title).getTitle()).toBe('Next page');
    });
});

describe('PageMetadata unavailable status robots handling', () => {
  it('omits noindex for temporary 503 errors and keeps noindex for 404', () => {
    TestBed.configureTestingModule({});
    const metadata = TestBed.inject(PageMetadata);
    const meta = TestBed.inject(Meta);

    metadata.set('Book | Mẹ Mây', 'Desc', '/sach/book-mm-000001');
    metadata.unavailable(503);
    expect(meta.getTag('name="robots"')).toBeNull();
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();

    metadata.unavailable(404);
    expect(meta.getTag('name="robots"')?.content).toContain('noindex');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
