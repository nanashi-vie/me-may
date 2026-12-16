import { inject, Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { AdminHttp } from '../../../core/auth/admin-http';
import {
  CatalogCandidate,
  ExcelExportQuery,
  ReconcilePreview,
  ReconcileResult,
  CorrectionWrite,
  ItemWrite,
  JntQuote,
  JntQuoteQuery,
  LotPick,
  ManualTitle,
  MatchResult,
  MutationResult,
  OrderAction,
  OrderDetail,
  OrderFilter,
  OrderStats,
  OrderSummary,
  Page,
  PaymentWrite,
  ReasonRequest,
  SalesSummary,
  SplitWrite,
} from './order-models';
@Injectable({ providedIn: 'root' })
export class OrderApi {
  private readonly http = inject(AdminHttp);
  list(f: OrderFilter) {
    return this.http.get<Page<OrderSummary>>('/orders', this.params(f));
  }
  stats(f: OrderFilter) {
    return this.http.get<OrderStats>('/orders/stats', this.params(f));
  }
  /** Day sales cards; empty dates mean today on the server's clock, or every date when one lot is asked for. */
  salesSummary(from: string, to: string, lot: LotPick | null = null) {
    let p = new HttpParams();
    if (lot) p = 'lot' in lot ? p.set('lot', lot.lot) : p.set('noLot', 'true');
    if (lot && !from && !to) p = p.set('all', 'true');
    if (from) p = p.set('soldFrom', from);
    if (to) p = p.set('soldTo', to);
    return this.http.get<SalesSummary>('/orders/sales-summary', p);
  }
  /** Order lines as an Excel file by sale date (yyyy-MM-dd, both ends included) or all dates. */
  excelExport(q: ExcelExportQuery) {
    let p = new HttpParams().set('statuses', q.statuses.join(','));
    if (q.all) p = p.set('all', 'true');
    else p = p.set('from', q.from ?? '').set('to', q.to ?? '');
    if (q.customerId) p = p.set('customerId', q.customerId);
    return this.http.downloadResponse('/orders/sales-export', p);
  }
  /** Checks an edited order Excel file; writes nothing. */
  reconcilePreview(file: File) {
    const body = new FormData();
    body.set('file', file);
    return this.http.mutate<ReconcilePreview>('POST', '/orders/reconcile-import/preview', body);
  }
  /** Applies the checked file; fingerprint and the ticked rows must come from the latest preview of the same file. */
  reconcileConfirm(file: File, fingerprint: string, removeItemIds: number[], addRows: number[]) {
    const body = new FormData();
    body.set('file', file);
    body.set('fingerprint', fingerprint);
    // One field per list: the server limits the number of form parts.
    if (removeItemIds.length) body.set('removeItemIds', removeItemIds.join(','));
    if (addRows.length) body.set('addRows', addRows.join(','));
    return this.http.mutate<ReconcileResult>('POST', '/orders/reconcile-import/confirm', body);
  }
  detail(id: string) {
    return this.http.get<OrderDetail>(this.path(id));
  }
  /** J&T fees, suggested customer fee and COD for what the bill form is typing. */
  shippingQuote(id: string, q: JntQuoteQuery) {
    let p = new HttpParams();
    for (const [key, value] of Object.entries(q))
      if (value !== null && value !== undefined) p = p.set(key, String(value));
    return this.http.get<JntQuote>(this.path(id) + '/shipping-quote', p);
  }
  catalog(q: string, page = 0, size = 20) {
    return this.http.get<Page<CatalogCandidate>>(
      '/orders/catalog',
      new HttpParams({ fromObject: { q, page, size } }),
    );
  }
  /** Outside books entered before, newest first; empty text gives the last ten. */
  manualTitles(q: string) {
    return this.http.get<ManualTitle[]>('/orders/manual-titles', new HttpParams().set('q', q));
  }
  /** Lot names newest first: the last ten, or every one for the filter. */
  lots(all = false) {
    return this.http.get<string[]>('/orders/lots', all ? new HttpParams().set('all', 'true') : undefined);
  }
  matches(title: string) {
    return this.http.get<MatchResult>(
      '/orders/catalog-match',
      new HttpParams().set('title', title),
    );
  }
  create(body: { customerId: string; requestId: string }) {
    return this.send('POST', '/orders', body);
  }
  update(id: string, body: object) {
    return this.send('PUT', this.path(id), body);
  }
  addItem(id: string, body: ItemWrite) {
    return this.send('POST', this.path(id) + '/items', body);
  }
  updateItem(id: string, itemId: string, body: ItemWrite) {
    return this.send('PATCH', this.path(id) + '/items/' + encodeURIComponent(itemId), body);
  }
  /** Books of a completed order corrected in one save with one reason. */
  correct(id: string, body: CorrectionWrite) {
    return this.send('POST', this.path(id) + '/corrections', body);
  }
  /** Moves chosen books, and their part of the money, to a new order of the same customer. */
  split(id: string, body: SplitWrite) {
    return this.send('POST', this.path(id) + '/split', body);
  }
  /** Ticks a book as found; the order version stays the same. */
  checkItem(id: string, itemId: string, version: number, checked: boolean) {
    return this.http.mutate<void>('PUT', this.path(id) + '/items/' + encodeURIComponent(itemId) + '/check', { version, checked });
  }
  removeItem(id: string, itemId: string, body: ReasonRequest) {
    return this.send('DELETE', this.path(id) + '/items/' + encodeURIComponent(itemId), body);
  }
  command(id: string, action: OrderAction, body: object) {
    return this.send(
      action === 'shipping' || action === 'bill' ? 'PATCH' : 'POST',
      this.path(id) + '/' + action,
      body,
    );
  }
  /** One multipart request: the JSON command and its transfer receipt, if there is one. */
  recordPayment(id: string, body: PaymentWrite, proof: File | null) {
    const form = new FormData();
    form.append('payment', new Blob([JSON.stringify(body)], { type: 'application/json' }));
    if (proof) form.append('proof', proof);
    return this.http.mutate<MutationResult>('POST', this.path(id) + '/payments', form);
  }
  proofUrl(id: string, paymentId: string) {
    return '/api/v1/admin' + this.path(id) + '/payments/' + encodeURIComponent(paymentId) + '/proof';
  }
  voidPayment(id: string, paymentId: string, body: ReasonRequest) {
    return this.send(
      'POST',
      this.path(id) + '/payments/' + encodeURIComponent(paymentId) + '/void',
      body,
    );
  }
  private send(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body: object) {
    const frozen = JSON.parse(JSON.stringify(body));
    return this.http.mutate<MutationResult>(method, path, frozen);
  }
  private path(id: string) {
    return '/orders/' + encodeURIComponent(id);
  }
  private params(f: OrderFilter) {
    let p = new HttpParams();
    for (const [key, value] of Object.entries(f))
      if (value !== undefined && value !== null && value !== '') p = p.set(key, String(value));
    return p;
  }
}
