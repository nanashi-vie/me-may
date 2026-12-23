import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, expect, it, vi } from 'vitest';
import { PublicApi } from '../../catalogue/public-api';
import { FlashSaleApi } from './flash-sale-api';

describe('FlashSaleApi', () => {
  it('keeps the public metadata when it only looks codes up, and drops it after a change', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const api = TestBed.inject(FlashSaleApi);
    const http = TestBed.inject(HttpTestingController);
    const dropped = vi.spyOn(TestBed.inject(PublicApi), 'invalidateMetadata');
    const answer = { books: [], notFound: ['MM-1'] };
    const looked = api.books(['MM-1']);
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const request = http.expectOne({ method: 'POST', url: '/api/v1/admin/flash-sales/books' });
    expect(request.request.headers.get('X-CSRF-TOKEN')).toBe('t');
    expect(request.request.body).toEqual({ codes: ['MM-1'] });
    request.flush(answer);
    expect(await looked).toEqual(answer);
    expect(dropped).not.toHaveBeenCalled();
    const ended = api.end(1, 2);
    http.expectOne('/api/v1/admin/flash-sales/1/end').flush({});
    await ended;
    expect(dropped).toHaveBeenCalledTimes(1);
    http.verify();
  });
});
