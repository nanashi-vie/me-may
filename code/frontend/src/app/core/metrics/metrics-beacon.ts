import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { PUBLIC_API_ORIGIN } from '../../features/catalogue/public-api';
import { shopDay } from '../../shared/date-presets/date-presets';
import { BackendStatus } from '../outage/backend-status';

export const VISIT_KEY = 'memay.metrics.visit.v1';
export const VIEWS_KEY = 'memay.metrics.views.v1';
const MAX_CODES = 500;

/**
 * Anonymous public counters: at most one visit and one view per book per shop day
 * and browser. Only a day string and book codes are remembered; no cookie or id.
 * Never throws: the public page must work even if counting fails.
 */
@Injectable({ providedIn: 'root' })
export class MetricsBeacon {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly origin = inject(PUBLIC_API_ORIGIN);
  private readonly status = inject(BackendStatus);
  // Fallback dedupe for this instance when storage is blocked.
  private visitDay = '';
  private views = { day: '', codes: new Set<string>() };

  visit() {
    try {
      const day = shopDay();
      if (!this.canSend() || this.visitDay === day) return;
      this.visitDay = day;
      if (this.read(VISIT_KEY) === day) return;
      this.write(VISIT_KEY, day);
      this.send('/metrics/visit');
    } catch { /* counting is best effort */ }
  }

  bookView(bookCode: string) {
    try {
      const day = shopDay();
      if (!bookCode || !this.canSend()) return;
      if (this.views.day !== day) this.views = { day, codes: new Set() };
      if (this.views.codes.has(bookCode)) return;
      this.views.codes.add(bookCode);
      const stored = this.readViews(day);
      if (stored.includes(bookCode)) return;
      if (stored.length < MAX_CODES) this.write(VIEWS_KEY, JSON.stringify({ day, codes: [...stored, bookCode] }));
      this.send('/metrics/book-views/' + encodeURIComponent(bookCode));
    } catch { /* counting is best effort */ }
  }

  private canSend() {
    return this.browser && !this.status.outage();
  }

  private readViews(day: string): string[] {
    try {
      const v = JSON.parse(this.read(VIEWS_KEY) ?? 'null');
      return v?.day === day && Array.isArray(v.codes) ? v.codes : [];
    } catch {
      return [];
    }
  }

  private read(key: string): string | null {
    try { return globalThis.localStorage.getItem(key); } catch { return null; }
  }

  private write(key: string, value: string) {
    try { globalThis.localStorage.setItem(key, value); } catch { /* blocked storage */ }
  }

  private send(path: string) {
    const url = this.origin + '/api/v1' + path;
    const nav = globalThis.navigator;
    if (typeof nav?.sendBeacon === 'function') {
      nav.sendBeacon(url);
      return;
    }
    fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
  }
}
