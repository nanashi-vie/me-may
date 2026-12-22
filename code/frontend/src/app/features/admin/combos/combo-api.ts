import { inject, Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { AdminHttp } from '../../../core/auth/admin-http';
import { Page } from '../orders/order-models';
import { ComboBook, ComboDetail, ComboStatus, ComboSummary, ComboWrite } from './combo-model';

export interface ComboFilter { q: string; status: string; stock: string; page: number; size: number }

@Injectable({ providedIn: 'root' })
export class ComboApi {
  private readonly http = inject(AdminHttp);
  list(f: ComboFilter) {
    let p = new HttpParams().set('page', f.page).set('size', f.size);
    if (f.q.trim()) p = p.set('q', f.q.trim());
    if (f.status) p = p.set('status', f.status);
    if (f.stock) p = p.set('stock', f.stock);
    return this.http.get<Page<ComboSummary>>('/combos', p);
  }
  detail(id: string) { return this.http.get<ComboDetail>('/combos/' + encodeURIComponent(id)); }
  create(body: ComboWrite) { return this.http.mutate<ComboDetail>('POST', '/combos', body); }
  update(id: string, body: ComboWrite) {
    return this.http.mutate<ComboDetail>('PUT', '/combos/' + encodeURIComponent(id), body);
  }
  setStatus(id: string, version: number, status: ComboStatus) {
    return this.http.mutate<ComboDetail>('PATCH', `/combos/${encodeURIComponent(id)}/status`, { version, status });
  }
  /** Live data of the chosen books; exclude is the combo being edited, so it does not share with itself. */
  books(ids: string[], exclude: string | null) {
    let p = new HttpParams();
    for (const id of ids) p = p.append('ids', id);
    if (exclude) p = p.set('exclude', exclude);
    return this.http.get<ComboBook[]>('/combos/books', p);
  }
}
