import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { catchError, of, switchMap, tap, throwError, map, Observable, defer, shareReplay, finalize } from 'rxjs';

import { outageCode } from '../outage/backend-status';

export interface CurrentAdmin { id: number; email: string; role: 'OWNER' | 'STAFF'; }
export interface CsrfResponse { headerName: string; token: string; }

/**
 * Marks a browser that has had an admin session, so public pages ask /auth/me only there.
 * Not a security boundary: the backend still checks every admin request.
 */
export const ADMIN_HINT_KEY = 'memay.admin.v1';
export function hasAdminHint(): boolean {
  try { return globalThis.localStorage?.getItem(ADMIN_HINT_KEY) === '1'; } catch { return false; }
}
function setAdminHint(on: boolean) {
  try {
    if (on) globalThis.localStorage?.setItem(ADMIN_HINT_KEY, '1');
    else globalThis.localStorage?.removeItem(ADMIN_HINT_KEY);
  } catch { /* storage may be blocked */ }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platform = inject(PLATFORM_ID);
  private readonly currentUser = signal<CurrentAdmin | null>(null);
  readonly user = this.currentUser.asReadonly();
  private readonly sessionEpoch=signal(0);
  readonly epoch=this.sessionEpoch.asReadonly();
  private csrfToken: CsrfResponse | null = null;
  private csrfPending: Observable<CsrfResponse> | null = null;
  private csrfGeneration = 0;
  private clearCsrf() {
    this.csrfToken = null;
    this.csrfPending = null;
    this.csrfGeneration++;
  }
  invalidateSession() {
    this.clearCsrf();
    this.currentUser.set(null);
    this.sessionEpoch.update(value => value + 1);
    setAdminHint(false);
  }
  private accept(user:CurrentAdmin) {
    const before=this.currentUser();
    if(before?.id!==user.id || before?.role!==user.role) {
      this.clearCsrf();
      this.sessionEpoch.update(value=>value+1);
    }
    this.currentUser.set(user);
    setAdminHint(true);
  }
  private readonly options = { withCredentials: true, transferCache: false } as const;

  refresh() {
    if (!isPlatformBrowser(this.platform)) return of(null);
    const epoch=this.epoch();
    return this.http.get<CurrentAdmin>('/api/v1/auth/me', this.options).pipe(
      map(user => {if(epoch!==this.epoch())return this.currentUser();this.accept(user);return user;}),
      catchError((error: HttpErrorResponse) => {
        if(epoch===this.epoch() && outageCode(error)===null)this.invalidateSession();
        return error.status === 401 ? of(null) : throwError(() => error);
      }),
    );
  }

  login(email: string, password: string) {
    this.invalidateSession();
    const epoch=this.epoch();
    return this.csrf().pipe(switchMap(csrf => this.http.post<CurrentAdmin>(
      '/api/v1/auth/login', new HttpParams().set('username', email).set('password', password),
      { ...this.options, headers: { [csrf.headerName]: csrf.token } },
    )), tap(user => {if(epoch===this.epoch())this.accept(user);}));
  }

  logout() {
    this.invalidateSession();
    return this.csrf().pipe(switchMap(csrf => this.http.post<void>(
      '/api/v1/auth/logout', null,
      { ...this.options, headers: { [csrf.headerName]: csrf.token } },
    )));
  }

  csrf(): Observable<CsrfResponse> {
    return defer(() => {
      if (this.csrfToken) return of(this.csrfToken);
      if (this.csrfPending) return this.csrfPending;
      const epoch = this.epoch(), generation = this.csrfGeneration;
      const pending = this.http.get<CsrfResponse>('/api/v1/auth/csrf', this.options).pipe(
        map(token => {
          if (epoch !== this.epoch() || generation !== this.csrfGeneration)
            throw new Error('Phiên đăng nhập đã thay đổi.');
          this.csrfToken = token;
          return token;
        }),
        finalize(() => { if (this.csrfPending === pending) this.csrfPending = null; }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.csrfPending = pending;
      return pending;
    });
  }

  refreshCsrf(stale: CsrfResponse): Observable<CsrfResponse> {
    if (this.csrfToken && this.csrfToken.token !== stale.token) return this.csrf();
    if (!this.csrfPending) this.clearCsrf();
    return this.csrf();
  }
}
