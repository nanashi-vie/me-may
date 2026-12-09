import { inject, Injectable } from '@angular/core';
import { tap } from 'rxjs';
import { AdminHttp } from '../../../core/auth/admin-http';
import { AdminSessionCache } from '../../../core/auth/admin-session-cache';

export function parseBookCodes(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of raw.split(/[\s,;]+/)) {
    const code = token.trim().toUpperCase();
    if (code && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

export interface TopicCreate {
  name: string;
  slug: string | null;
  description: string | null;
  coverBookCode: string | null;
  sortOrder?: number;
  active: boolean;
  featuredOnHome: boolean;
}

export interface TopicUpdate extends TopicCreate {
  version: number;
}

export interface TopicDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  coverBookCopyId: string | null;
  coverBookCode: string | null;
  coverBookTitle: string | null;
  coverUrl: string | null;
  sortOrder: number;
  active: boolean;
  featuredOnHome: boolean;
  visibleOnHome?: boolean;
  bookCount: number;
  publishedBookCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface BatchBooksRequest {
  action: 'ADD' | 'REMOVE';
  codes: string[];
}

export interface BatchBooksResult {
  action: 'ADD' | 'REMOVE';
  requestedCount: number;
  matchedCount: number;
  updatedCount: number;
  notFoundCodes: string[];
  trashedCodes: string[];
}

@Injectable({ providedIn: 'root' })
export class TopicApi {
  private readonly http = inject(AdminHttp);
  private readonly cache = inject(AdminSessionCache);

  list() {
    return this.cache.get('topics', () => this.http.get<TopicDto[]>('/topics'), 60000);
  }

  refresh() {
    this.cache.invalidate('topics');
    return this.list();
  }

  create(body: TopicCreate) {
    return this.http
      .mutate<TopicDto>('POST', '/topics', body)
      .pipe(tap(() => this.cache.invalidate('topics')));
  }

  update(id: string, body: TopicUpdate) {
    return this.http
      .mutate<TopicDto>('PUT', `/topics/${id}`, body)
      .pipe(tap(() => this.cache.invalidate('topics')));
  }

  delete(id: string) {
    return this.http
      .mutate<void>('DELETE', `/topics/${id}`)
      .pipe(tap(() => this.cache.invalidate('topics')));
  }

  batchBooks(id: string, body: BatchBooksRequest) {
    return this.http
      .mutate<BatchBooksResult>('POST', `/topics/${id}/books/batch`, body)
      .pipe(tap(() => this.cache.invalidate('topics')));
  }

  reorder(orderedIds: string[]) {
    return this.http
      .mutate<TopicDto[]>('PUT', '/topics/reorder', { orderedIds: orderedIds.map(Number) })
      .pipe(tap(() => this.cache.invalidate('topics')));
  }
}
