import { inject, Injectable } from '@angular/core';
import { AdminHttp } from '../../../core/auth/admin-http';
import { AdminLive } from './live-models';

@Injectable({ providedIn: 'root' })
export class LiveApi {
  private readonly http = inject(AdminHttp);
  state() {
    return this.http.background<AdminLive>('/live');
  }
  start() {
    return this.http.mutate<AdminLive>('POST', '/live/start');
  }
  extend() {
    return this.http.mutate<AdminLive>('POST', '/live/extend');
  }
  stop() {
    return this.http.mutate<AdminLive>('POST', '/live/stop');
  }
  /** Tells the progress, then the new state. Sent again with the same key it adds no second clip. */
  add(file: File, requestKey: string) {
    return this.http.upload<AdminLive>(`/live/clips?requestKey=${encodeURIComponent(requestKey)}`, file);
  }
  remove(id: string) {
    return this.http.mutate<AdminLive>('DELETE', `/live/clips/${encodeURIComponent(id)}`);
  }
}
