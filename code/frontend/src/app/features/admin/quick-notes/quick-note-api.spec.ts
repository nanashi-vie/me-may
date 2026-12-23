import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { expect, it } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { QuickNoteApi } from './quick-note-api';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const write = (url: string) => {
    http.match('/api/v1/auth/csrf').forEach((r) => r.flush({ token: 't', headerName: 'X-CSRF-TOKEN' }));
    return http.expectOne('/api/v1/admin' + url).request;
  };
  return { api: TestBed.inject(QuickNoteApi), http, write };
}

it('reads the list', () => {
  const { api, http } = setup();
  let items: unknown;
  api.list().subscribe((r) => (items = r.items));
  const r = http.expectOne('/api/v1/admin/quick-notes');
  expect(r.request.method).toBe('GET');
  r.flush({ serverTime: '2026-12-22T00:00:00Z', items: [] });
  expect(items).toEqual([]);
});

it('a read that gets 401 leaves the session alone, so forms on other pages keep their words', () => {
  const { api, http } = setup();
  const auth = TestBed.inject(AuthService);
  auth.refresh().subscribe();
  http.expectOne('/api/v1/auth/me').flush({ id: 1, email: 'a@b', role: 'OWNER' });
  const epoch = auth.epoch();
  let status = 0;
  api.list().subscribe({ error: (e) => (status = e.status) });
  http.expectOne('/api/v1/admin/quick-notes').flush({}, { status: 401, statusText: 'x' });
  expect(status).toBe(401);
  expect(auth.user()?.id).toBe(1);
  expect(auth.epoch()).toBe(epoch);
});

it('creates, edits and finishes with the version', () => {
  const { api, write } = setup();
  const mention = { customerId: '12', label: 'Leo' };
  api.create({ text: '@Leo', mention, ttlHours: 24 }).subscribe();
  let r = write('/quick-notes');
  expect([r.method, r.body]).toEqual(['POST', { text: '@Leo', mention, ttlHours: 24 }]);
  api.update('7', 3, { text: 'Một', mention: null }).subscribe();
  r = write('/quick-notes/7');
  expect([r.method, r.body]).toEqual(['PUT', { text: 'Một', mention: null, version: 3 }]);
  expect('ttlHours' in (r.body as object)).toBe(false);
  api.setDone('7', 4, true).subscribe();
  r = write('/quick-notes/7/done');
  expect([r.method, r.body]).toEqual(['PATCH', { version: 4, done: true }]);
});
