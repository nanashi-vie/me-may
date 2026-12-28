import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { PublicApi } from '../../catalogue/public-api';
import { OrderApi } from './order-api';
describe('OrderApi', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return { api: TestBed.inject(OrderApi), http: TestBed.inject(HttpTestingController) };
  }
  it('sends private paged filters with string customer ID', () => {
    const { api, http } = setup();
    api
      .list({
        q: '+84901234567',
        status: 'ALL',
        page: 1,
        size: 20,
        customerId: '9007199254740993',
        createdFrom: '',
        createdTo: '',
        completedFrom: '2026-11-29',
        completedTo: '2026-11-29',
        soldFrom: '',
        soldTo: '',
        keepWarning: 'ALL',
      })
      .subscribe();
    const r = http.expectOne((r) => r.url === '/api/v1/admin/orders');
    expect(r.request.params.get('q')).toBe('+84901234567');
    expect(r.request.params.get('customerId')).toBe('9007199254740993');
    expect(r.request.params.get('completedFrom')).toBe('2026-11-29');
    expect(r.request.params.get('completedTo')).toBe('2026-11-29');
    expect(r.request.params.get('page')).toBe('1');
    expect(r.request.withCredentials).toBe(true);
    expect(r.request.transferCache).toBe(false);
    r.flush({ items: [], page: 1, size: 20, totalElements: 0, totalPages: 0 });
    http.verify();
  });
  it('sends the sales filter as it is', () => {
    const { api, http } = setup();
    const params = () => {
      const r = http.expectOne((r) => r.url === '/api/v1/admin/orders/sales-summary');
      r.flush({});
      return r.request.urlWithParams.split('?')[1] ?? '';
    };
    api.salesSummary({}).subscribe();
    expect(params()).toBe('');
    api.salesSummary({ lot: 'T7 100%_+&#', all: 'true' }).subscribe();
    expect(params()).toBe('lot=T7%20100%25_%2B%26%23&all=true');
    api.salesSummary({ noLot: 'true', soldFrom: '2026-12-01' }).subscribe();
    expect(params()).toBe('noLot=true&soldFrom=2026-12-01');
  });
  it('asks for outside titles entered before', () => {
    const { api, http } = setup();
    api.manualTitles('bé & 100%').subscribe();
    const r = http.expectOne((r) => r.url === '/api/v1/admin/orders/manual-titles');
    expect(r.request.params.get('q')).toBe('bé & 100%');
    r.flush([]);
  });
  it('DELETE sends reason in body and retry keeps the same immutable command', () => {
    const { api, http } = setup();
    const body = {
      version: 2,
      requestId: '11111111-1111-4111-8111-111111111111',
      reason: 'Customer removed book',
    };
    api.removeItem('5', '9', body).subscribe({ error: () => {} });
    body.reason = 'Edited while csrf pending';
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const first = http.expectOne('/api/v1/admin/orders/5/items/9');
    expect(first.request.method).toBe('DELETE');
    expect(first.request.body.reason).toBe('Customer removed book');
    expect(first.request.body.requestId).toBe('11111111-1111-4111-8111-111111111111');
    first.error(new ProgressEvent('error'));
    api.removeItem('5', '9', { ...body, reason: 'Customer removed book' }).subscribe();
    const retry = http.expectOne('/api/v1/admin/orders/5/items/9');
    expect(retry.request.body.requestId).toBe(first.request.body.requestId);
    retry.flush({ id: '5', orderCode: 'DH-000005', version: 3, status: 'KEEPING' });
    http.verify();
  });
  it('sends a completed-order correction in one request', () => {
    const { api, http } = setup();
    const body = {
      version: 7,
      requestId: '22222222-2222-4222-8222-222222222222',
      reason: 'Forgot one book',
      changes: [{ op: 'REMOVE' as const, itemId: '9' }],
    };
    api.correct('5', body).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const request = http.expectOne('/api/v1/admin/orders/5/corrections');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ id: '5', orderCode: 'DH-000005', version: 8, status: 'COMPLETED' });
    http.verify();
  });
  it('ticks one book line with the version on screen', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const api = TestBed.inject(OrderApi), http = TestBed.inject(HttpTestingController);
    api.checkItem('5', '9', 2, true).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const request = http.expectOne('/api/v1/admin/orders/5/items/9/check');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ version: 2, checked: true });
    request.flush(null);
    http.verify();
  });
  it('sends ticked lines and rows of a re-import as one form field each', () => {
    const { api, http } = setup();
    api.reconcileConfirm(new File(['x'], 'don.xlsx'), 'fp', [1, 2], [8]).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const request = http.expectOne('/api/v1/admin/orders/reconcile-import/confirm');
    const form = request.request.body as FormData;
    expect(form.get('fingerprint')).toBe('fp');
    // One field per list: the server limits the number of form parts.
    expect(form.getAll('removeItemIds')).toEqual(['1,2']);
    expect(form.getAll('addRows')).toEqual(['8']);
    request.flush({ orders: 0, added: 0, updated: 0, removed: 0, links: [] });
    http.verify();
  });
  it('csrf refresh retries the exact requestId and body', () => {
    const { api, http } = setup();
    const body = {
      version: 2,
      requestId: '22222222-2222-4222-8222-222222222222',
      reason: 'Customer cancelled',
    };
    api.command('5', 'cancel', body).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 'old', headerName: 'X-CSRF-TOKEN' });
    const first = http.expectOne('/api/v1/admin/orders/5/cancel');
    first.flush({ error: 'csrf_invalid' }, { status: 403, statusText: 'Forbidden' });
    body.reason = 'Edited later';
    http.expectOne('/api/v1/auth/csrf').flush({ token: 'new', headerName: 'X-CSRF-TOKEN' });
    const retry = http.expectOne('/api/v1/admin/orders/5/cancel');
    expect(retry.request.body.reason).toBe('Customer cancelled');
    expect(retry.request.body.requestId).toBe('22222222-2222-4222-8222-222222222222');
    retry.flush({ id: '5', orderCode: 'DH-000005', version: 3, status: 'DRAFT' });
    http.verify();
  });
  it('records a payment as multipart with the JSON part and one receipt file', () => {
    const { api, http } = setup();
    const proof = new File([new Uint8Array([137, 80, 78, 71])], 'bill.png', { type: 'image/png' });
    let result: any;
    api
      .recordPayment('5', { transactionType: 'DEPOSIT', amount: 100000, note: '', version: 2, requestId: 'r-1' }, proof)
      .subscribe((r) => (result = r));
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const r = http.expectOne('/api/v1/admin/orders/5/payments');
    expect(r.request.method).toBe('POST');
    const form = r.request.body as FormData;
    expect(form.get('proof')).toBe(proof);
    expect((form.get('payment') as Blob).type).toBe('application/json');
    r.flush({ id: '5', version: 3, status: 'KEEPING' });
    expect(result).toEqual({ id: '5', version: 3, status: 'KEEPING' });
    http.verify();
  });
  it('sends a payment without a receipt part when there is no image', () => {
    const { api, http } = setup();
    api.recordPayment('5', { transactionType: 'DEPOSIT', amount: 1000, note: 'Tiền mặt', version: 2, requestId: 'r-2' }, null).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const form = http.expectOne('/api/v1/admin/orders/5/payments').request.body as FormData;
    expect(form.has('proof')).toBe(false);
    http.verify();
  });
  it('sends one receipt to have its amount read, and leaves the public cache alone', () => {
    const { api, http } = setup();
    const invalidate = vi.spyOn(TestBed.inject(PublicApi), 'invalidateMetadata');
    const proof = new File([new Uint8Array([137, 80, 78, 71])], 'bill.png', { type: 'image/png' });
    let result: any;
    api.readBillAmount(proof).subscribe((r) => (result = r));
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const r = http.expectOne('/api/v1/admin/orders/payment-proofs/amount');
    expect(r.request.method).toBe('POST');
    expect(r.request.headers.get('X-CSRF-TOKEN')).toBe('t');
    expect([...(r.request.body as FormData).entries()]).toEqual([['proof', proof]]);
    r.flush({ status: 'READ', amount: 250000 });
    expect(result).toEqual({ status: 'READ', amount: 250000 });
    expect(invalidate).not.toHaveBeenCalled();
    http.verify();
  });
  it('points receipt images at the private admin path', () => {
    const { api } = setup();
    expect(api.proofUrl('5', '9')).toBe('/api/v1/admin/orders/5/payments/9/proof');
  });
  it('sends PATCH for saving a draft bill', () => {
    const { api, http } = setup();
    api.command('5', 'bill', { version: 1, requestId: 'r-bill', shippingFee: 25000 }).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ token: 't', headerName: 'X-CSRF-TOKEN' });
    const req = http.expectOne('/api/v1/admin/orders/5/bill');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body.shippingFee).toBe(25000);
    req.flush({ id: '5', orderCode: 'DH-000005', version: 2, status: 'DRAFT' });
    http.verify();
  });
  it('creates, renames and merges lots', () => {
    const { api, http } = setup();
    const sent = (path: string) => {
      http.match('/api/v1/auth/csrf').forEach((r) => r.flush({ headerName: 'X-CSRF-TOKEN', token: 't' }));
      const r = http.expectOne('/api/v1/admin/orders/lots' + path);
      return [r.request.method, r.request.body];
    };
    api.lotRows().subscribe();
    expect(sent('/manage')).toEqual(['GET', null]);
    api.createLot('T9').subscribe();
    expect(sent('')).toEqual(['POST', { name: 'T9', confirmSimilar: false }]);
    api.renameLot('2', 'T9', true).subscribe();
    expect(sent('/2')).toEqual(['PUT', { name: 'T9', confirmSimilar: true }]);
    api.deleteLot('2', 3, '1').subscribe();
    expect(sent('/2')).toEqual(['DELETE', { expectedBooks: 3, mergeIntoId: '1' }]);
  });
  it('posts a split of the order', () => {
    const { api, http } = setup();
    const body = { version: 3, requestId: 'r', items: [{ itemId: '9', quantity: 1 }], transferAmount: 0 };
    api.split('1', body).subscribe();
    http.expectOne('/api/v1/auth/csrf').flush({ headerName: 'X-CSRF-TOKEN', token: 't' });
    const r = http.expectOne('/api/v1/admin/orders/1/split');
    expect([r.request.method, r.request.body]).toEqual(['POST', body]);
  });
});
