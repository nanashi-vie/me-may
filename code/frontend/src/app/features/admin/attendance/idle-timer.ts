const ACTIVITY = ['pointerdown', 'keydown'] as const;

/**
 * Calls `onIdle` once after `ms` without a pointer or key press on the document, or a `touch()`.
 * `onActivity` runs on each such press while the timer is running.
 */
export class IdleTimer {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly reset = () => {
    if (this.timer === undefined) return;
    this.touch();
    this.onActivity?.();
  };

  constructor(private readonly ms: number, private readonly onIdle: () => void, private readonly onActivity?: () => void) {}

  start() {
    this.stop();
    for (const type of ACTIVITY) document.addEventListener(type, this.reset, true);
    this.schedule();
  }

  touch() {
    if (this.timer === undefined) return;
    clearTimeout(this.timer);
    this.schedule();
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = undefined;
    for (const type of ACTIVITY) document.removeEventListener(type, this.reset, true);
  }

  private schedule() {
    this.timer = setTimeout(() => {
      this.stop();
      this.onIdle();
    }, this.ms);
  }
}
