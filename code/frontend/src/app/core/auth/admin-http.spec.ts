import { AuthService } from './auth.service';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { AdminHttp, ADMIN_UPLOAD_HTTP } from './admin-http';
describe('AdminHttp', () => {
  let api: AdminHttp;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ADMIN_UPLOAD_HTTP, useExisting: HttpClient },
      ],
    });
    api = TestBed.inject(AdminHttp);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('uses credentials and excludes SSR transfer cache', () => {
    api.get('/books').subscribe();
    const r = http.expectOne('/api/v1/admin/books');
    expect(r.request.withCredentials).toBe(true);
    expect(r.request.transferCache).toBe(false);
    r.flush({});
  });
  it('fetches a fresh token for each mutation and propagates 401 without retry', () => {
    let failures = 0;
    api.mutate('POST', '/books', {}).subscribe({ error: () => failures++ });
    const csrf = http.expectOne('/api/v1/auth/csrf');
    csrf.flush({ token: 'new', headerName: 'X-CSRF-TOKEN' });
    const r = http.expectOne('/api/v1/admin/books');
    expect(r.request.headers.get('X-CSRF-TOKEN')).toBe('new');
    r.flush({ error: 'unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    expect(failures).toBe(1);
    http.expectNone('/api/v1/auth/csrf');
    http.expectNone('/api/v1/admin/books');
  });
  it('uses multipart progress without setting Content-Type', () => {
    const data = new FormData();
    data.set('version', '0');
    api.upload('/books/1/media/FRONT', data).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const r = http.expectOne('/api/v1/admin/books/1/media/FRONT');
    expect(r.request.body).toBe(data);
    expect(r.request.headers.has('Content-Type')).toBe(false);
    expect(r.request.reportProgress).toBe(true);
    expect(r.request.withCredentials).toBe(true);
    r.flush({});
  });
  it('sends a file as the body, named as plain bytes when its type is unknown', () => {
    const file = new File(['x'], 'live.mov');
    api.upload('/live/clips', file).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const r = http.expectOne('/api/v1/admin/live/clips');
    expect(r.request.body).toBe(file);
    expect(r.request.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(r.request.headers.get('X-CSRF-TOKEN')).toBe('t');
    r.flush({});
  });
 it('invalidates current auth on 401 but ignores an old request failure after a new boundary',()=>{
   const auth=TestBed.inject(AuthService);const initial=auth.epoch();
   api.get('/taxonomy').subscribe({error:()=>{}});http.expectOne('/api/v1/admin/taxonomy').flush({}, {status:401,statusText:'Unauthorized'});
   expect(auth.epoch()).toBeGreaterThan(initial);
   api.get('/taxonomy').subscribe({error:()=>{}});const old=http.expectOne('/api/v1/admin/taxonomy');
   auth.invalidateSession();const changed=auth.epoch();old.flush({}, {status:401,statusText:'Unauthorized'});expect(auth.epoch()).toBe(changed);
 });
  it('shares one CSRF fetch for concurrent mutations and reuses it', () => {
    api.mutate('POST','/books',{}).subscribe();
    api.mutate('PATCH','/books/1',{}).subscribe();
    const csrf=http.match('/api/v1/auth/csrf');
    expect(csrf).toHaveLength(1);
    csrf.forEach(request=>request.flush({token:'shared',headerName:'X-CSRF-TOKEN'}));
    http.expectOne('/api/v1/admin/books').flush({});
    http.expectOne('/api/v1/admin/books/1').flush({});
    api.mutate('POST','/books',{}).subscribe();
    http.expectNone('/api/v1/auth/csrf');
    http.expectOne('/api/v1/admin/books').flush({});
  });
  it('refreshes once only for an identified CSRF failure', () => {
    let failed=0;
    api.mutate('POST','/books',{}).subscribe({error:()=>failed++});
    http.expectOne('/api/v1/auth/csrf').flush({token:'old',headerName:'X-CSRF-TOKEN'});
    http.expectOne('/api/v1/admin/books').flush({error:'csrf_invalid'},{status:403,statusText:'Forbidden'});
    http.expectOne('/api/v1/auth/csrf').flush({token:'new',headerName:'X-CSRF-TOKEN'});
    const retry=http.expectOne('/api/v1/admin/books');
    expect(retry.request.headers.get('X-CSRF-TOKEN')).toBe('new');
    retry.flush({error:'csrf_invalid'},{status:403,statusText:'Forbidden'});
    expect(failed).toBe(1);
    http.expectNone('/api/v1/auth/csrf');
  });
  it('does not retry role errors or network errors', () => {
    api.mutate('POST','/books',{}).subscribe({error:()=>{}});
    http.expectOne('/api/v1/auth/csrf').flush({token:'cached',headerName:'X-CSRF-TOKEN'});
    http.expectOne('/api/v1/admin/books').flush({error:'forbidden'},{status:403,statusText:'Forbidden'});
    http.expectNone('/api/v1/auth/csrf');
    api.mutate('POST','/books',{}).subscribe({error:()=>{}});
    http.expectOne('/api/v1/admin/books').error(new ProgressEvent('network'));
    http.expectNone('/api/v1/auth/csrf');
  });
  it('discards a late token after logout and never starts the old mutation', () => {
    api.mutate('POST','/books',{}).subscribe({error:()=>{}});
    const old=http.expectOne('/api/v1/auth/csrf');
    TestBed.inject(AuthService).invalidateSession();
    old.flush({token:'stale',headerName:'X-CSRF-TOKEN'});
    http.expectNone('/api/v1/admin/books');
    api.mutate('POST','/books',{}).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({token:'current',headerName:'X-CSRF-TOKEN'});
    http.expectOne('/api/v1/admin/books').flush({});
  });

});
