import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { VIEWS_KEY, VISIT_KEY } from './metrics/metrics-beacon';
import { LIVE_SOUND_KEY } from '../features/home/live-frame/live-sound';
import { WISHLIST_KEY, WishlistStore } from '../features/wishlist/wishlist-store';
import { SEARCH_HISTORY_KEY } from '../layouts/public-layout/search-bar';
import { PublicI18n, UI_LANG_KEY } from './i18n/public-i18n';
import { PublicTheme, THEME_KEY } from './public-theme';

/** Customer data the public site keeps in this browser. The staff hint `memay.admin.v1` is not customer data. */
export const DEVICE_DATA_KEYS = [
  WISHLIST_KEY,
  SEARCH_HISTORY_KEY,
  VISIT_KEY,
  VIEWS_KEY,
  UI_LANG_KEY,
  THEME_KEY,
  LIVE_SOUND_KEY,
] as const;

@Injectable({ providedIn: 'root' })
export class DeviceData {
  private readonly document = inject(DOCUMENT);
  private readonly wishlist = inject(WishlistStore);
  private readonly i18n = inject(PublicI18n);
  private readonly theme = inject(PublicTheme);

  /** Removes every key; returns false when the browser refused any of them. */
  clear(): boolean {
    this.wishlist.clear();
    this.i18n.reset();
    this.theme.reset();
    let ok = true;
    for (const key of DEVICE_DATA_KEYS) {
      try {
        this.document.defaultView?.localStorage.removeItem(key);
      } catch {
        ok = false;
      }
    }
    return ok;
  }
}
