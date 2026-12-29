/** Why the strip stands still: the mouse, the keyboard, a finger, an open photo, out of sight, or nothing to loop. */
export type Hold = 'hover' | 'focus' | 'touch' | 'zoom' | 'away' | 'still';

const PIXELS_PER_MS = 30 / 1000;
const REST_MS = 2500;
/** After a pause (a slow frame, a hidden tab) go on as if this much time had passed, not all of it. */
const LONGEST_STEP_MS = 100;
/** A difference the visitor made; less is the browser rounding `scrollLeft`. */
const MOVED = 2;

/**
 * Moves a scroll container slowly to the left and starts over after one set of its content.
 * It scrolls for real, so the visitor can swipe at any time. Give it a time from `performance.now()`.
 */
export class StripDrift {
  private readonly holds = new Set<Hold>();
  private position: number;
  private written: number;
  private last: number | null = null;
  private restUntil = -Infinity;

  constructor(private readonly track: { scrollLeft: number }, private readonly setWidth: () => number) {
    this.position = this.written = track.scrollLeft;
  }

  hold(why: Hold, on: boolean) {
    if (on) this.holds.add(why);
    else this.holds.delete(why);
  }

  /** Stands still for a while longer, counted from now. */
  rest(now: number) { this.restUntil = now + REST_MS; }

  /** For the scroll event. Its own steps cause one too, and those do not count. */
  scrolled(now: number) { if (this.moved()) this.rest(now); }

  frame(now: number) {
    const step = this.last === null ? 0 : Math.min(now - this.last, LONGEST_STEP_MS);
    this.last = now;
    const width = this.setWidth();
    if (this.holds.size || now < this.restUntil || !(width > 0)) return;
    if (this.moved()) this.position = this.track.scrollLeft;
    this.position = (this.position + step * PIXELS_PER_MS) % width;
    this.track.scrollLeft = this.position;
    this.written = this.track.scrollLeft;
  }

  private moved() { return Math.abs(this.track.scrollLeft - this.written) > MOVED; }
}
