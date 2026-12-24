import { HttpClient, HttpEvent, HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { ADMIN_UPLOAD_HTTP } from '../../../core/auth/admin-http';
import { AuthService } from '../../../core/auth/auth.service';
import { LiveApi } from './live-api';
import { AdminLive } from './live-models';

const reply = { live: false, tiktok: 'UNKNOWN', autoStoppedAt: null, clips: [] };

function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ADMIN_UPLOAD_HTTP, useExisting: HttpClient }],
  });
  const http = TestBed.inject(HttpTestingController);
  const write = (url: string) => {
    http.match('/api/v1/auth/csrf').forEach((r) => r.flush({ token: 't', headerName: 'X-CSRF-TOKEN' }));
    return http.expectOne('/api/v1/admin' + url);
  };
  return { api: TestBed.inject(LiveApi), http, write };
}

it('a read that gets 401 leaves the session alone, so forms on other pages keep their words', () => {
  const { api, http } = setup();
  const auth = TestBed.inject(AuthService);
  auth.refresh().subscribe();
  http.expectOne('/api/v1/auth/me').flush({ id: 1, email: 'a@b', role: 'OWNER' });
  let status = 0;
  api.state().subscribe({ error: (e) => (status = e.status) });
  http.expectOne('/api/v1/admin/live').flush({}, { status: 401, statusText: 'x' });
  expect(status).toBe(401);
  expect(auth.user()?.id).toBe(1);
});

it.each(['start', 'extend', 'stop'] as const)('%s is a POST without a body', (action) => {
  const { api, write } = setup();
  api[action]().subscribe();
  const { request } = write('/live/' + action);
  expect(request.method).toBe('POST');
  expect(request.body).toBeNull();
  expect(request.headers.get('X-CSRF-TOKEN')).toBe('t');
});

it.each([['video/quicktime', 'video/quicktime'], ['', 'application/octet-stream']])(
  'sends the file itself and tells the progress (type "%s")',
  (type, sent) => {
    const { api, write } = setup();
    const file = new File(['abcd'], 'live.mov', { type });
    const events: HttpEvent<AdminLive>[] = [];
    api.add(file, 'k-1').subscribe((e) => events.push(e));
    const call = write('/live/clips?requestKey=k-1');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toBe(file);
    expect(call.request.headers.get('Content-Type')).toBe(sent);
    expect(call.request.reportProgress).toBe(true);
    call.event({ type: HttpEventType.UploadProgress, loaded: 2, total: 4 });
    call.flush(reply);
    expect(events).toContainEqual({ type: HttpEventType.UploadProgress, loaded: 2, total: 4 });
    expect(events.at(-1)).toMatchObject({ type: HttpEventType.Response, body: reply });
  },
);

it('removes one clip', () => {
  const { api, write } = setup();
  api.remove('82dd0453').subscribe();
  expect(write('/live/clips/82dd0453').request.method).toBe('DELETE');
});
