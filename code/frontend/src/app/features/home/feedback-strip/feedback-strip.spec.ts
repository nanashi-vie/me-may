import { Component, ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeFeedbackPhoto } from '../../catalogue/public.models';
import { FeedbackStrip } from './feedback-strip';

const photo = (id: string, width = 750, height = 1500): HomeFeedbackPhoto => ({
  id, alt: 'Khách khen ' + id, src: `/f/${id}?size=1600`, srcset: `/f/${id}?size=800 400w, /f/${id}?size=1600 750w`, width, height,
});
const photos = (...ids: string[]) => ids.map((id) => photo(id));
/** Every column of the stubbed layout is 300px from the next one. */
const STEP = 300;

describe('FeedbackStrip', () => {
  let observers: { see(value: boolean): void; margin?: string; stop: ReturnType<typeof vi.fn> }[];
  /** Frames still waiting. Angular asks for some too, and takes them back once it is stable. */
  let frames: Map<number, FrameRequestCallback>;
  let calm: { matches: boolean; change?: () => void };
  let viewWidth: number;
  let resized: () => void;
  let el: HTMLElement;

  beforeEach(() => {
    observers = [];
    frames = new Map();
    calm = { matches: false };
    viewWidth = 1500;
    let frameId = 0;
    vi.stubGlobal('IntersectionObserver', class {
      disconnect = vi.fn();
      observe = vi.fn();
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void, options?: IntersectionObserverInit) {
        observers.push({ see: (value) => callback([{ isIntersecting: value }]), margin: options?.rootMargin, stop: this.disconnect });
      }
    });
    vi.stubGlobal('ResizeObserver', class {
      disconnect = vi.fn();
      constructor(callback: () => void) { resized = callback; }
      observe() { resized(); }
    });
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return calm.matches; },
      addEventListener: (_: string, change: () => void) => (calm.change = change),
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal('requestAnimationFrame', vi.fn((step: FrameRequestCallback) => (frames.set(++frameId, step), frameId)));
    vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => frames.delete(id)));
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => viewWidth);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const index = this.parentElement ? Array.from(this.parentElement.children).indexOf(this) : 0;
      return { left: index * STEP, right: index * STEP + 280, width: 280 } as DOMRect;
    });
  });
  afterEach(() => {
    el?.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function strip(list: HomeFeedbackPhoto[]) {
    const fixture = TestBed.createComponent(FeedbackStrip);
    fixture.componentRef.setInput('photos', list);
    el = fixture.nativeElement;
    document.body.append(el);
    const dialog = el.querySelector('dialog')!;
    dialog.showModal = () => dialog.setAttribute('open', '');
    dialog.close = () => { dialog.removeAttribute('open'); dialog.dispatchEvent(new Event('close')); };
    await fixture.whenStable();
    const near = observers.find((o) => o.margin)!;
    const seen = observers.find((o) => !o.margin)!;
    const show = async () => { near.see(true); seen.see(true); await fixture.whenStable(); };
    return { fixture, dialog, near, seen, show, track: el.querySelector<HTMLElement>('.track')! };
  }
  const section = () => el.querySelector('section')!;
  const columns = () => Array.from(el.querySelectorAll<HTMLElement>('.track li'));
  const buttons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.track button'));
  /** Runs the waiting frame at that time, as the browser would. */
  const frame = (now: number) => {
    const waiting = Array.from(frames.values());
    frames.clear();
    waiting.forEach((step) => step(now));
  };
  /** How far the strip goes in 100ms. */
  const travel = (track: HTMLElement, now: number) => {
    frame(now);
    const before = track.scrollLeft;
    frame(now + 100);
    return track.scrollLeft - before;
  };

  it('has the heading and the text of every photo before any image loads', async () => {
    await strip(photos('a', 'b'));
    expect(el.querySelector('h2')!.textContent).toBe('Khách nói gì về Mẹ Mây');
    expect(el.textContent).toContain('Tin nhắn thật từ các ba mẹ đã mua sách ở tiệm.');
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual(['Phóng to ảnh: Khách khen a', 'Phóng to ảnh: Khách khen b']);
    expect(el.querySelectorAll('img')).toHaveLength(0);
  });

  it('gives the browser the size of every column at once', async () => {
    await strip([photo('a', 1000, 1500), photo('b', 1000, 500), photo('c', 1000, 700)]);
    expect(columns().map((c) => [c.style.getPropertyValue('--n'), c.style.getPropertyValue('--r')])).toEqual([['1', '1.5'], ['2', '1.2']]);
    expect(buttons().map((b) => b.style.getPropertyValue('--ratio'))).toEqual(['1.5', '0.5', '0.7']);
  });

  it('loads the photos within 300px of the screen', async () => {
    const { fixture, near } = await strip(photos('a', 'b'));
    expect(near.margin).toBe('300px 0px');
    near.see(false);
    await fixture.whenStable();
    expect(el.querySelectorAll('img')).toHaveLength(0);
    near.see(true);
    await fixture.whenStable();
    const images = Array.from(el.querySelectorAll<HTMLImageElement>('.track img'));
    expect(images).toHaveLength(2);
    expect(images[0].getAttribute('src')).toBe('/f/a?size=1600');
    expect(images[0].getAttribute('srcset')).toBe('/f/a?size=800 400w, /f/a?size=1600 750w');
    expect(images[0].sizes).toBe('(max-width: 720px) min(84vw, 220px), min(460px, 260px)');
    expect(images[0].getAttribute('alt')).toBe('');
    expect(near.stop).toHaveBeenCalled();
  });

  it('repeats four photos for the loop, out of reach of the keyboard', async () => {
    const { fixture } = await strip(photos('a', 'b', 'c', 'd'));
    // One set is 1200px wide, so two more cover a screen of 1500px while the first one leaves it.
    expect(columns()).toHaveLength(12);
    expect(columns().slice(0, 4).map((c) => c.getAttribute('aria-hidden'))).toEqual([null, null, null, null]);
    expect(columns().slice(4).every((c) => c.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(buttons().slice(0, 4).map((b) => b.getAttribute('tabindex'))).toEqual([null, null, null, null]);
    expect(buttons().slice(4).every((b) => b.tabIndex === -1)).toBe(true);
    viewWidth = 900;
    resized();
    await fixture.whenStable();
    expect(columns()).toHaveLength(8);
  });

  it('drifts only on the screen', async () => {
    const { fixture, seen, show, track } = await strip(photos('a', 'b', 'c', 'd'));
    expect(frames.size).toBe(0);
    await show();
    expect(travel(track, 1000)).toBeCloseTo(3);
    seen.see(false);
    await fixture.whenStable();
    expect(frames.size).toBe(0);
  });

  it('waits for its copies before it measures them', async () => {
    const problems = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: problems } }] });
    @Component({ imports: [FeedbackStrip], template: '@if (list(); as p) { <app-feedback-strip [photos]="p" /> }' })
    class Page { readonly list = signal<HomeFeedbackPhoto[] | null>(null); }
    const page = TestBed.createComponent(Page);
    el = page.nativeElement;
    await page.whenStable();
    page.componentInstance.list.set(photos('a', 'b', 'c', 'd'));
    await page.whenStable();
    expect(problems).not.toHaveBeenCalled();
    expect(columns()).toHaveLength(12);
  });

  it('stands still and centred with three photos or reduced motion', async () => {
    const few = await strip(photos('a', 'b', 'c'));
    await few.show();
    expect(columns()).toHaveLength(3);
    expect(frames.size).toBe(0);
    few.fixture.destroy();
    observers = [];
    calm.matches = true;
    const { fixture, show } = await strip(photos('a', 'b', 'c', 'd'));
    await show();
    expect(columns()).toHaveLength(4);
    expect(frames.size).toBe(0);
    calm.matches = false;
    calm.change!();
    await fixture.whenStable();
    expect(columns()).toHaveLength(12);
    expect(frames.size).toBe(1);
  });

  it('waits for the mouse, and for a finger and a while after it', async () => {
    const { show, track } = await strip(photos('a', 'b', 'c', 'd'));
    const pointer = (type: string, pointerType: string) =>
      track.dispatchEvent(Object.assign(new Event(type), { pointerType }));
    const touch = (type: string, fingers: number) =>
      track.dispatchEvent(Object.assign(new Event(type), { touches: Array(fingers) }));
    const now = vi.spyOn(performance, 'now').mockReturnValue(5000);
    await show();
    pointer('pointerenter', 'mouse');
    expect(travel(track, 1000)).toBe(0);
    pointer('pointerleave', 'mouse');
    pointer('pointerenter', 'touch');
    expect(travel(track, 2000)).toBeCloseTo(3);
    touch('touchstart', 1);
    expect(travel(track, 5000)).toBe(0);
    touch('touchend', 0);
    expect(travel(track, 7000)).toBe(0);
    expect(travel(track, 8000)).toBeCloseTo(3);
    // What is left of a swipe keeps moving the strip after the finger is gone.
    now.mockReturnValue(9000);
    track.scrollLeft += 80;
    track.dispatchEvent(new Event('scroll'));
    expect(travel(track, 11000)).toBe(0);
    expect(travel(track, 12000)).toBeCloseTo(3);
  });

  it('opens a photo and gives the focus back without holding the strip', async () => {
    const { fixture, dialog, show, track } = await strip(photos('a', 'b', 'c', 'd'));
    await show();
    const matches = HTMLElement.prototype.matches;
    vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (this: HTMLElement, selector: string) {
      return selector !== ':focus-visible' && matches.call(this, selector);
    });
    const [original, copy] = [buttons()[1], buttons()[5]];
    const focus = vi.spyOn(original, 'focus');
    copy.click();
    await fixture.whenStable();
    expect(dialog.open).toBe(true);
    const large = dialog.querySelector('img')!;
    expect(large.getAttribute('src')).toBe('/f/b?size=1600');
    expect(large.alt).toBe('Khách khen b');
    expect(travel(track, 1000)).toBe(0);
    dialog.querySelector<HTMLButtonElement>('button[aria-label="Đóng"]')!.click();
    await fixture.whenStable();
    expect(dialog.open).toBe(false);
    expect(dialog.querySelector('img')).toBeNull();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(original);
    expect(travel(track, 2000)).toBeCloseTo(3);
    // The dark area around the photo closes it too, the photo itself does not.
    original.click();
    await fixture.whenStable();
    dialog.querySelector('img')!.click();
    expect(dialog.open).toBe(true);
    dialog.click();
    expect(dialog.open).toBe(false);
  });

  it('drifts on after Escape closes a photo that was opened with the mouse', async () => {
    const { fixture, dialog, show, track } = await strip(photos('a', 'b', 'c', 'd'));
    await show();
    // Escape makes the browser show the focus ring, whatever opened the photo.
    vi.spyOn(HTMLElement.prototype, 'matches').mockReturnValue(true);
    const view = async (detail: number) => {
      buttons()[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
      await fixture.whenStable();
      dialog.close();
      await fixture.whenStable();
    };
    await view(1);
    expect(document.activeElement).toBe(buttons()[0]);
    expect(travel(track, 1000)).toBeCloseTo(3);
    buttons()[0].blur();
    await view(0);
    expect(document.activeElement).toBe(buttons()[0]);
    expect(travel(track, 2000)).toBe(0);
  });

  it('lets a very long photo scroll in the large view', async () => {
    const { fixture, dialog } = await strip([photo('dai', 1000, 5000), photo('vua', 1000, 2000)]);
    buttons()[0].click();
    await fixture.whenStable();
    expect(dialog.querySelector('.long')).not.toBeNull();
    dialog.close();
    buttons()[1].click();
    await fixture.whenStable();
    expect(dialog.querySelector('img')).not.toBeNull();
    expect(dialog.querySelector('.long')).toBeNull();
  });

  it('holds for keyboard focus', async () => {
    const { show, track } = await strip(photos('a', 'b', 'c', 'd'));
    await show();
    vi.spyOn(HTMLElement.prototype, 'matches').mockReturnValue(true);
    buttons()[0].dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(travel(track, 1000)).toBe(0);
    buttons()[0].dispatchEvent(new Event('focusout', { bubbles: true }));
    expect(travel(track, 2000)).toBeCloseTo(3);
  });

  it('drops a photo that cannot load', async () => {
    const { fixture, show } = await strip(photos('a', 'b', 'c', 'd'));
    await show();
    const fail = async () => {
      el.querySelector('.track img')!.dispatchEvent(new Event('error'));
      await fixture.whenStable();
    };
    await fail();
    // Three are left, too few to loop.
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual(['b', 'c', 'd'].map((id) => 'Phóng to ảnh: Khách khen ' + id));
    expect(frames.size).toBe(0);
    await fail();
    await fail();
    expect(section().hidden).toBe(false);
    await fail();
    expect(section().hidden).toBe(true);
  });

  it('keeps the large view closable when the strip behind it runs out of photos', async () => {
    const { fixture, dialog, show } = await strip(photos('a'));
    await show();
    buttons()[0].click();
    await fixture.whenStable();
    el.querySelector('.track img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    // An open dialog without a box would leave the whole page dead: only the strip may go.
    expect(section().hidden).toBe(true);
    expect(el.hidden).toBe(false);
    expect(dialog.open).toBe(true);
    dialog.querySelector<HTMLButtonElement>('button[aria-label="Đóng"]')!.click();
    expect(dialog.open).toBe(false);
  });

  it('closes the large view and drops the photo when its file is gone', async () => {
    const { fixture, dialog, show, track } = await strip(photos('a', 'b', 'c', 'd', 'e'));
    await show();
    vi.spyOn(HTMLElement.prototype, 'matches').mockReturnValue(true);
    buttons()[0].focus();
    buttons()[0].click();
    await fixture.whenStable();
    dialog.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(dialog.open).toBe(false);
    expect(dialog.querySelector('img')).toBeNull();
    expect(buttons()[0].getAttribute('aria-label')).toBe('Phóng to ảnh: Khách khen b');
    // The focus went with the photo, so it cannot hold the strip any more.
    expect(travel(track, 1000)).toBeCloseTo(3);
  });

  it('shows the photos at once where the browser cannot watch the scroll', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('ResizeObserver', undefined);
    const fixture = TestBed.createComponent(FeedbackStrip);
    fixture.componentRef.setInput('photos', photos('a', 'b', 'c', 'd'));
    el = fixture.nativeElement;
    await fixture.whenStable();
    expect(el.querySelectorAll('.track img')).toHaveLength(12);
    expect(frames.size).toBe(1);
  });
});
