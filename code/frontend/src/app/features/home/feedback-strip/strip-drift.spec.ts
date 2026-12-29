import { StripDrift } from './strip-drift';

describe('StripDrift', () => {
  /** Runs frames 16 ms apart for a while and returns the time of the last one. */
  function run(drift: StripDrift, from: number, ms: number) {
    let now = from;
    while (now < from + ms) drift.frame((now += 16));
    return now;
  }
  function setup(width = 1000) {
    const track = { scrollLeft: 0 };
    const set = { width };
    const drift = new StripDrift(track, () => set.width);
    drift.frame(0);
    return { track, set, drift };
  }

  it('drifts 30px a second and starts over after one set', () => {
    const { track, drift } = setup(100);
    const now = run(drift, 0, 1000);
    expect(track.scrollLeft).toBeGreaterThan(29.5);
    expect(track.scrollLeft).toBeLessThan(30.8);
    run(drift, now, 3000);
    expect(track.scrollLeft).toBeGreaterThan(20 - 1);
    expect(track.scrollLeft).toBeLessThan(20 + 2);
  });

  it('adds up steps smaller than a pixel', () => {
    let left = 0;
    const track = { get scrollLeft() { return left; }, set scrollLeft(v: number) { left = Math.floor(v); } };
    const drift = new StripDrift(track, () => 1000);
    drift.frame(0);
    run(drift, 0, 1000);
    expect(left).toBeGreaterThanOrEqual(29);
    expect(left).toBeLessThanOrEqual(31);
  });

  it('waits for every reason to end', () => {
    const { track, drift } = setup();
    drift.hold('hover', true);
    drift.hold('focus', true);
    let now = run(drift, 0, 500);
    drift.hold('hover', false);
    now = run(drift, now, 500);
    expect(track.scrollLeft).toBe(0);
    drift.hold('focus', false);
    run(drift, now, 500);
    expect(track.scrollLeft).toBeGreaterThan(10);
    expect(track.scrollLeft).toBeLessThan(20);
  });

  it('leaves the visitor in control for 2.5 seconds after a swipe', () => {
    const { track, drift } = setup(300);
    const now = run(drift, 0, 500);
    track.scrollLeft = 400;
    drift.scrolled(now);
    run(drift, now, 2450);
    expect(track.scrollLeft).toBe(400);
    drift.frame(now + 2500);
    run(drift, now + 2500, 1000);
    expect(track.scrollLeft).toBeGreaterThan(100 + 29);
    expect(track.scrollLeft).toBeLessThan(100 + 34);
  });

  it('waits from now on when it is asked to rest', () => {
    const { track, drift } = setup();
    drift.rest(0);
    run(drift, 0, 2450);
    expect(track.scrollLeft).toBe(0);
    run(drift, 2500, 500);
    expect(track.scrollLeft).toBeGreaterThan(10);
  });

  it('does not take its own scrolling for a swipe', () => {
    const { track, drift } = setup();
    let now = 0;
    while (now < 1000) {
      drift.frame((now += 16));
      drift.scrolled(now);
    }
    expect(track.scrollLeft).toBeGreaterThan(29);
  });

  it('does not leap after a long pause', () => {
    const { track, drift } = setup();
    drift.frame(60_000);
    expect(track.scrollLeft).toBeGreaterThan(0);
    expect(track.scrollLeft).toBeLessThanOrEqual(3);
  });

  it('follows a new set width after the window changes', () => {
    const { track, set, drift } = setup(100);
    track.scrollLeft = 80;
    drift.frame(0);
    expect(track.scrollLeft).toBe(80);
    set.width = 60;
    drift.frame(0);
    expect(track.scrollLeft).toBe(20);
  });

  it('stays put while the width is not known', () => {
    const { track, drift } = setup(0);
    run(drift, 0, 500);
    expect(track.scrollLeft).toBe(0);
  });
});
