import { inject, Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { AdminHttp } from '../../../core/auth/admin-http';
import { Dashboard } from './dashboard-models';

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(AdminHttp);
  load(from: string, to: string) {
    return this.http.get<Dashboard>('/dashboard', new HttpParams().set('from', from).set('to', to));
  }
}
