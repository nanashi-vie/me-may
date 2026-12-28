import { Component, computed, Injectable, inject, signal } from '@angular/core';

const HIDE_AFTER_MS = 5000;
/** A list of what is missing takes longer to read. */
const HIDE_ERROR_AFTER_MS = 8000;

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastItem {
  id: number;
  text: string;
  action?: ToastAction;
  /** Red: something is missing or did not work. */
  tone?: 'error';
}

/** Admin-wide messages, green for done and red for missing or failed. Each has its own time, so an action such as "Hoàn tác" outlives the next message. */
@Injectable({ providedIn: 'root' })
export class Toast {
  /** Newest first: one that runs out then never moves the buttons of the others. */
  private readonly stack = signal<ToastItem[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private lastId = 0;
  readonly items = this.stack.asReadonly();
  /** The newest one. */
  readonly message = computed(() => this.stack()[0]?.text ?? null);

  show(text: string, action?: ToastAction) {
    this.add({ text, action }, HIDE_AFTER_MS);
  }
  /** Something is missing or did not work. */
  error(text: string) {
    this.add({ text, tone: 'error' }, HIDE_ERROR_AFTER_MS);
  }
  private add(item: Omit<ToastItem, 'id'>, hideAfter: number) {
    // The same plain words twice say nothing new.
    if (!item.action) this.stack().filter((t) => !t.action && t.text === item.text).forEach((t) => this.dismiss(t.id));
    const id = ++this.lastId;
    this.stack.update((items) => [{ id, ...item }, ...items]);
    this.timers.set(id, setTimeout(() => this.dismiss(id), hideAfter));
  }

  /** Without an id every message goes. */
  dismiss(id?: number) {
    for (const [key, timer] of this.timers) {
      if (id !== undefined && key !== id) continue;
      clearTimeout(timer);
      this.timers.delete(key);
    }
    this.stack.update((items) => (id === undefined ? [] : items.filter((t) => t.id !== id)));
  }
}

@Component({
  selector: 'app-toast-host',
  host: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'false' },
  template: `
    @for (t of toast.items(); track t.id) {
      <div class="toast" [class.error]="t.tone === 'error'">
        <span class="toast-icon" aria-hidden="true">{{ t.tone === 'error' ? '!' : '✓' }}</span>
        <span class="toast-text">{{ t.text }}</span>
        @if (t.action; as action) {
          <button type="button" class="toast-action" [attr.aria-label]="action.label + ': ' + t.text" (click)="act(t.id, action)">{{ action.label }}</button>
        }
        <button type="button" class="toast-close" aria-label="Đóng thông báo" (click)="toast.dismiss(t.id)">×</button>
      </div>
    }
  `,
  styles: `
    :host {
      position: fixed;
      top: var(--toast-top, 1rem);
      left: var(--toast-left, 0);
      right: 0;
      z-index: 50;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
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
    .toast.error { background: var(--admin-danger-hover, #b42318); }
    .toast-icon { font-weight: 700; }
    .toast-action {
      min-height: 32px;
      padding: 0 0.4rem;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: inherit;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 3px;
      white-space: nowrap;
      cursor: pointer;
    }
    .toast-action:hover { background: rgb(255 255 255 / 0.15); }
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

  /** Closes first, so a message shown by the action itself stays. */
  act(id: number, action: ToastAction) {
    this.toast.dismiss(id);
    action.run();
  }
}
