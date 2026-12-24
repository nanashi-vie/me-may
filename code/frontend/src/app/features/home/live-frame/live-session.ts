import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { PublicApi } from '../../catalogue/public-api';
import { PublicClock } from '../../catalogue/public-clock';
import { PublicLive } from '../../catalogue/public.models';

const LIVE_POLL_MS = 60000;

/** Whether the shop is live now. It outlives the home page, so the collapsed choice is kept while browsing. */
@Injectable({ providedIn: 'root' })
export class LiveSession {
  private readonly api = inject(PublicApi);
  private readonly clock = inject(PublicClock);
  private readonly doc = inject(DOCUMENT);
  private readonly answer = signal<PublicLive | null>(null);
  private readonly watching = signal(false);

  /** Null when not live, and from `endsAt` on even if no read succeeds any more. */
  readonly current = computed(() => {
    const live = this.answer();
    return live?.live && live.endsAt && this.clock.now() < Date.parse(live.endsAt) ? live : null;
  });
  /** Names the session: another value is another session. Empty when not live. */
  readonly startsAt = computed(() => this.current()?.startsAt ?? '');
  readonly collapsed = signal(false);
  /** The frame or its round button is on screen. */
  readonly showing = computed(() => this.watching() && this.current() !== null);

  constructor() {
    // Also when the shop stopped and started again between two reads.
    effect(() => {
      this.startsAt();
      this.collapsed.set(false);
    });
  }

  /** Browser only. Reads now, every minute while the tab is visible and on coming back to it, until the returned function runs. */
  watch(): () => void {
    let request: Subscription | undefined;
    const read = () => {
      if (this.doc.hidden) return;
      request?.unsubscribe();
      request = this.api.live().subscribe({
        next: (live) => {
          this.clock.align(live.serverNow);
          this.answer.set(live);
        },
        // The last answer stays until the next read or `endsAt`.
        error: () => {},
      });
    };
    const timer = setInterval(read, LIVE_POLL_MS);
    this.doc.addEventListener('visibilitychange', read);
    this.watching.set(true);
    read();
    return () => {
      clearInterval(timer);
      this.doc.removeEventListener('visibilitychange', read);
      request?.unsubscribe();
      this.watching.set(false);
    };
  }
}
