import { inject, Injectable } from '@angular/core';
import { AdminHttp } from '../../../core/auth/admin-http';
import { QuickNote, QuickNoteList, QuickNoteWrite } from './quick-note-models';

@Injectable({ providedIn: 'root' })
export class QuickNoteApi {
  private readonly http = inject(AdminHttp);
  list() {
    return this.http.background<QuickNoteList>('/quick-notes');
  }
  create(body: QuickNoteWrite) {
    return this.http.mutate<QuickNote>('POST', '/quick-notes', body);
  }
  update(id: string, version: number, body: QuickNoteWrite) {
    return this.http.mutate<QuickNote>('PUT', `/quick-notes/${encodeURIComponent(id)}`, { ...body, version });
  }
  setDone(id: string, version: number, done: boolean) {
    return this.http.mutate<QuickNote>('PATCH', `/quick-notes/${encodeURIComponent(id)}/done`, { version, done });
  }
}
