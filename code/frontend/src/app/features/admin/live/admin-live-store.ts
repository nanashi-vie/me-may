import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { pollWhileActive } from '../../../shared/admin-polling/admin-polling';
import { LiveApi } from './live-api';
import { AdminLive } from './live-models';

/** What TikTok said is not repeated for longer than this. The server ends and extends the live by itself meanwhile. */
const TIKTOK_VALID_MS = 12 * 60_000;

/** Provided by AdminLayout, so reading starts and stops with the layout. Asks nothing unless an OWNER is signed in. */
@Injectable()
export class AdminLiveStore {
  private readonly api = inject(LiveApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly user = inject(AuthService).user;
  private readonly owner = computed(() => this.user()?.role === 'OWNER');

  private readonly answer = signal<AdminLive | null>(null);
  private readonly pressing = signal(false);
  private readonly failure = signal('');
  private readonly clock = signal(Date.now());
  /** Server time minus the time of this computer. */
  private offset = 0;

  private read?: Subscription;
  private lastRead = -Infinity;
  /** The server no longer knows this session. The next read that is asked for tries again. */
  private signedOut = false;
  /** Tells whether the press that failed got its way after all. */
  private wish?: (state: AdminLive) => boolean;

  /** The last answer of the server; null until the first one. Its `live` and `tiktok` can be out of date: use those here. */
  readonly state = this.answer.asReadonly();
  readonly live = computed(() => {
    const state = this.answer();
    return !!state?.live && !!state.endsAt && this.clock() < Date.parse(state.endsAt);
  });
  readonly tiktok = computed(() => {
    const state = this.answer();
    return state && this.clock() - Date.parse(state.serverNow) <= TIKTOK_VALID_MS ? state.tiktok : 'UNKNOWN';
  });
  readonly busy = this.pressing.asReadonly();
  readonly error = this.failure.asReadonly();

  constructor() {
    pollWhileActive({
      read: () => this.load(),
      beat: () => this.setClock(),
      skip: () => this.signedOut || (!!this.read && !this.read.closed),
      lastRead: () => this.lastRead,
    });
    this.destroyRef.onDestroy(() => this.read?.unsubscribe());
    effect(() => {
      if (this.owner()) untracked(() => this.load());
      else {
        this.read?.unsubscribe();
        this.answer.set(null);
        this.failure.set('');
      }
    });
    effect((onCleanup) => {
      this.clock(); // a timer that fires a moment early sets the next one
      const endsAt = this.live() && this.answer()?.endsAt;
      if (!endsAt) return;
      const timer = setTimeout(() => this.setClock(), Date.parse(endsAt) - this.serverTime());
      onCleanup(() => clearTimeout(timer));
    });
  }

  /** Reads now, replacing a read still on its way. */
  load() {
    // The answer of a press is on its way and says the same.
    if (!this.owner() || this.pressing() || this.destroyRef.destroyed) return;
    this.read?.unsubscribe();
    this.lastRead = Date.now();
    this.signedOut = false;
    this.read = this.api.state().subscribe({
      next: (state) => this.apply(state),
      // The outage banner already tells; the old state stays until the next beat.
      error: (error: HttpErrorResponse) => (this.signedOut = error.status === 401),
    });
  }

  start() {
    this.press(this.api.start, 'Chưa bật được. Thử lại.', (now) => now.live);
  }

  extend() {
    const before = Date.parse(this.answer()?.endsAt ?? '');
    this.press(this.api.extend, 'Chưa thêm giờ được. Thử lại.', (now) => Date.parse(now.endsAt ?? '') > before);
  }

  stop() {
    this.press(this.api.stop, 'Chưa tắt được. Thử lại.', (now) => !now.live);
  }

  /** Takes in the answer of any call under /admin/live. The server time in it tells which of two is newer. */
  apply(state: AdminLive) {
    const last = this.answer();
    if (last && Date.parse(state.serverNow) < Date.parse(last.serverNow)) return;
    this.read?.unsubscribe();
    this.offset = Date.parse(state.serverNow) - Date.now();
    this.setClock();
    this.answer.set(state);
    if (this.wish?.(state)) this.settle('');
  }

  private press(send: () => Observable<AdminLive>, message: string, wish: (state: AdminLive) => boolean) {
    if (!this.owner() || this.pressing()) return;
    this.read?.unsubscribe();
    this.settle('');
    this.pressing.set(true);
    send.call(this.api).subscribe({
      next: (state) => {
        this.pressing.set(false);
        this.apply(state);
      },
      error: () => {
        this.pressing.set(false);
        this.settle(message, wish);
        this.load();
      },
    });
  }

  private settle(message: string, wish?: (state: AdminLive) => boolean) {
    this.failure.set(message);
    this.wish = wish;
  }

  private serverTime() {
    return Date.now() + this.offset;
  }

  private setClock() {
    this.clock.set(this.serverTime());
  }
}
