import { Component, Injectable, inject, signal } from '@angular/core';

const HIDE_AFTER_MS = 5000;

/** Admin-wide success message; a new message replaces the old one and restarts the timer. */
@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly text = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  readonly message = this.text.asReadonly();

  show(text: string) {
    clearTimeout(this.timer);
    this.text.set(text);
    this.timer = setTimeout(() => this.dismiss(), HIDE_AFTER_MS);
  }

  dismiss() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.text.set(null);
  }
}

@Component({
  selector: 'app-toast-host',
  host: { role: 'status', 'aria-live': 'polite' },
  template: `
    @if (toast.message(); as text) {
      <div class="toast">
        <span class="toast-icon" aria-hidden="true">✓</span>
        <span class="toast-text">{{ text }}</span>
        <button type="button" class="toast-close" aria-label="Đóng thông báo" (click)="toast.dismiss()">×</button>
      </div>
    }
  `,
  styles: `
    :host {
      position: fixed;
      top: 1rem;
      left: var(--toast-left, 0);
      right: 0;
      z-index: 50;
      display: flex;
      justify-content: center;
      pointer-events: none;
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 0.6rem;
      max-width: min(36rem, calc(100vw - 2rem));
      padding: 0.6rem 0.75rem 0.6rem 1rem;
      border-radius: 8px;
      background: var(--admin-success-active, #166534);
      color: #fff;
      box-shadow: 0 6px 20px rgb(0 0 0 / 0.2);
      animation: toast-in 160ms ease-out;
    }
    .toast-icon { font-weight: 700; }
    .toast-close {
      border: 0;
      background: transparent;
      color: inherit;
      font-size: 1.25rem;
      line-height: 1;
      padding: 0 0.25rem;
      cursor: pointer;
    }
    @keyframes toast-in {
      from { opacity: 0; transform: translateY(-8px); }
      to { opacity: 1; transform: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .toast { animation: none; }
    }
  `,
})
export class ToastHost {
  readonly toast = inject(Toast);
}
