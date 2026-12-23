import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, effect, inject, PLATFORM_ID, Signal } from '@angular/core';
import { saleBoundary, saleRefreshDelay } from './catalogue-state';
import { PublicClock } from './public-clock';
import { FlashSale } from './public.models';

const TRIES = 5;

/**
 * Runs `refresh` 1–3 s after the countdown of `sale` reaches zero. While the answers still name that same moment it runs
 * again, waiting twice as long each time. Call it in a constructor.
 */
export function refreshAtSaleBoundary(sale: Signal<FlashSale | null>, refresh: () => void) {
  const clock = inject(PublicClock);
  const browser = isPlatformBrowser(inject(PLATFORM_ID));
  let boundary = '';
  let tries = 0;
  let used: FlashSale | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  effect(() => {
    const answer = sale();
    const at = saleBoundary(answer);
    if (!browser || !at || answer === used || clock.now() < Date.parse(at)) return;
    if (at !== boundary) {
      boundary = at;
      tries = 0;
    }
    if (tries >= TRIES) return;
    used = answer;
    clearTimeout(timer);
    timer = setTimeout(refresh, saleRefreshDelay() * 2 ** tries++);
  });
}
