import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export const THEME_KEY = 'memay.theme.v1';

/** Light or dark for the public site, remembered on this device. One copy, so clearing the device data shows at once. */
@Injectable({ providedIn: 'root' })
export class PublicTheme {
  private readonly doc = inject(DOCUMENT);
  private readonly current = signal(false);
  readonly dark = this.current.asReadonly();

  /** Only after the first browser render: the server always sends the light theme. */
  restore(): void {
    try {
      this.current.set(this.doc.defaultView?.localStorage?.getItem(THEME_KEY) === 'dark');
    } catch {
      /* Storage may be denied; the switch still works. */
    }
  }

  setDark(dark: boolean): void {
    this.current.set(dark);
    try {
      this.doc.defaultView?.localStorage?.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      /* Keep the in-memory preference when storage is unavailable. */
    }
  }

  /** Back to the light theme; `DeviceData` removes the key. */
  reset(): void {
    this.current.set(false);
  }
}
