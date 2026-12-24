import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject } from '@angular/core';

const POLL_MS = 60_000;
/** Each read renews the server session, so reads must stop when nobody is at the computer. */
const IDLE_MS = 10 * 60_000;
const RECENT_MS = 10_000;
const ACTIVITY = ['pointerdown', 'keydown', 'wheel'];

/**
 * In an injection context. Calls `read` every 60 seconds while the tab is visible and someone was active in the last
 * 10 minutes, and once when they come back. `beat` runs on each of those moments even when no read follows, for
 * clocks; `skip` holds back the regular reads only. The first read is up to the caller.
 */
export function pollWhileActive(options: { read(): void; beat?(): void; skip?(): boolean; lastRead(): number }): void {
  const document = inject(DOCUMENT);
  let lastActivity = Date.now();
  const back = () => {
    options.beat?.();
    if (Date.now() - options.lastRead() > RECENT_MS) options.read();
  };
  const active = () => {
    if (Date.now() - lastActivity >= IDLE_MS) back();
    lastActivity = Date.now();
  };
  const shown = () => {
    if (document.visibilityState === 'visible') back();
  };
  const timer = setInterval(() => {
    options.beat?.();
    if (!options.skip?.() && document.visibilityState === 'visible' && Date.now() - lastActivity < IDLE_MS) options.read();
  }, POLL_MS);
  const capture = { capture: true, passive: true };
  for (const type of ACTIVITY) document.addEventListener(type, active, capture);
  document.addEventListener('visibilitychange', shown);
  inject(DestroyRef).onDestroy(() => {
    clearInterval(timer);
    for (const type of ACTIVITY) document.removeEventListener(type, active, capture);
    document.removeEventListener('visibilitychange', shown);
  });
}
