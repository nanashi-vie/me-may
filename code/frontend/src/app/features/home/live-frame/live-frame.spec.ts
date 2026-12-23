import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { PublicApi } from '../../catalogue/public-api';
import { PublicClock } from '../../catalogue/public-clock';
import { PublicLive } from '../../catalogue/public.models';
import { LiveFrame } from './live-frame';
import { LiveSession } from './live-session';

const T0 = Date.parse('2026-12-23T12:00:00Z');
const MIN = 60_000;
const clip = (id: string) => ({ src: `/api/v1/live/clips/${id}/video`, poster: `/api/v1/live/clips/${id}/poster` });

describe('LiveFrame', () => {
  let state: PublicLive;
  let read: ReturnType<typeof vi.fn>;
  let play: ReturnType<typeof vi.fn>;
  let pause: ReturnType<typeof vi.fn>;
  let reduced: boolean;
  let fixture: ComponentFixture<LiveFrame>;
  const el = () => fixture.nativeElement as HTMLElement;
  const video = () => el().querySelector('video');
  const link = () => el().querySelector<HTMLAnchorElement>('a')!;
  const close = () => el().querySelector<HTMLButtonElement>('button.live-close')!;
  const round = () => el().querySelector<HTMLButtonElement>('button.live-round');
  const call = () => {
    const parts = [...el().querySelectorAll('.live-call :is(strong, .live-watch)')];
    return parts.length ? parts.map((part) => part.textContent?.trim()) : null;
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: T0 });
    state = {
      live: true,
      serverNow: new Date(T0).toISOString(),
      endsAt: new Date(T0 + 180 * MIN).toISOString(),
      clip: clip('a'),
    };
    read = vi.fn(() => of(state));
    play = vi.fn(() => Promise.resolve());
    pause = vi.fn();
    reduced = false;
    HTMLMediaElement.prototype.play = play as unknown as HTMLMediaElement['play'];
    HTMLMediaElement.prototype.pause = pause as unknown as HTMLMediaElement['pause'];
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reduced })));
    TestBed.configureTestingModule({
      providers: [
        { provide: PublicApi, useValue: { live: read } },
        { provide: PublicClock, useValue: { now: signal(T0), align: vi.fn() } },
      ],
    });
  });
  afterEach(() => {
    TestBed.inject(PublicI18n).reset();
    TestBed.resetTestingModule();
    Reflect.deleteProperty(HTMLMediaElement.prototype, 'play');
    Reflect.deleteProperty(HTMLMediaElement.prototype, 'pause');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function render() {
    fixture = TestBed.createComponent(LiveFrame);
    fixture.detectChanges();
    fixture.detectChanges();
  }
  async function settle() {
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
  }
  function nextRead() {
    vi.advanceTimersByTime(MIN);
    fixture.detectChanges();
  }

  /** Timers of this feature; those Angular schedules for its next render are due at once. */
  function leftTimers() {
    vi.advanceTimersByTime(100);
    return vi.getTimerCount();
  }

  it('asks nothing before the page has loaded', () => {
    const ready = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    render();
    expect(read).not.toHaveBeenCalled();
    expect(el().children.length).toBe(0);
    ready.mockReturnValue('complete');
    window.dispatchEvent(new Event('load'));
    fixture.detectChanges();
    expect(read).toHaveBeenCalledTimes(1);
    expect(video()).not.toBeNull();
  });

  it('never starts when the page is left before it has loaded', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    render();
    fixture.destroy();
    window.dispatchEvent(new Event('load'));
    expect(read).not.toHaveBeenCalled();
  });

  it('shows nothing while the shop is not live', () => {
    state = { ...state, live: false, endsAt: null, clip: null };
    render();
    expect(read).toHaveBeenCalledTimes(1);
    expect(el().children.length).toBe(0);
  });

  it('plays muted and inline, then blurs and shows the call', () => {
    render();
    const v = video()!;
    expect(v.muted).toBe(true);
    expect(v.hasAttribute('muted')).toBe(true);
    expect(v.hasAttribute('playsinline')).toBe(true);
    expect(v.hasAttribute('controls')).toBe(false);
    expect(v.getAttribute('src')).toBe(clip('a').src);
    expect(el().querySelector('.live-media')?.getAttribute('aria-hidden')).toBe('true');
    const poster = el().querySelector('.live-media img')!;
    expect(poster.getAttribute('src')).toBe(clip('a').poster);
    expect(poster.getAttribute('alt')).toBe('');
    expect(play).toHaveBeenCalledTimes(1);
    expect(el().textContent).toContain('Đang live');
    expect(call()).toBeNull();
    expect(el().querySelector('.live-frame.resting')).toBeNull();

    v.dispatchEvent(new Event('ended'));
    fixture.detectChanges();
    expect(el().querySelector('.live-frame.resting')).not.toBeNull();
    expect(call()).toEqual(['Chúng tôi đang live', 'Vào xem']);
    // The blurred background is the last picture of the clip.
    expect(video()).toBe(v);
  });

  it('is one link to the live room at every moment', () => {
    render();
    const check = () => {
      expect(el().querySelectorAll('a').length).toBe(1);
      expect(link().getAttribute('href')).toBe('https://www.tiktok.com/@andamdaily/live');
      expect(link().target).toBe('_blank');
      expect(link().rel).toBe('noopener noreferrer');
      expect(link().getAttribute('aria-label')).toBe('Chúng tôi đang live, vào xem trên TikTok');
      expect(link().querySelector('button')).toBeNull();
      expect(close().getAttribute('aria-label')).toBe('Thu nhỏ khung live');
    };
    check();
    video()!.dispatchEvent(new Event('ended'));
    fixture.detectChanges();
    check();
  });

  it.each(['reduced motion', 'play() rejected', 'video error', 'no clip'])('goes straight to the call: %s', async (why) => {
    if (why === 'reduced motion') reduced = true;
    if (why === 'play() rejected') play.mockRejectedValue(new DOMException('blocked', 'NotAllowedError'));
    if (why === 'no clip') state = { ...state, clip: null };
    render();
    if (why === 'video error') video()!.dispatchEvent(new Event('error'));
    await settle();
    expect(call()).toEqual(['Chúng tôi đang live', 'Vào xem']);
    expect(video()).toBeNull();
    expect(link().getAttribute('href')).toBe('https://www.tiktok.com/@andamdaily/live');
    if (why === 'reduced motion' || why === 'no clip') expect(play).not.toHaveBeenCalled();
    const logo = el().querySelector('.live-logo');
    if (why === 'no clip') {
      expect(logo?.getAttribute('src')).toBe('/favicon/web-app-manifest-192x192.png');
      expect(logo?.getAttribute('alt')).toBe('');
      expect(el().querySelector('.live-media')).toBeNull();
    } else {
      expect(logo).toBeNull();
      expect(el().querySelector('.live-media img')?.getAttribute('src')).toBe(clip('a').poster);
    }
  });

  it('shows the call after 15 seconds even if the clip never starts', () => {
    play.mockReturnValue(new Promise(() => {}));
    render();
    vi.advanceTimersByTime(14_999);
    fixture.detectChanges();
    expect(call()).toBeNull();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(call()).toEqual(['Chúng tôi đang live', 'Vào xem']);
    expect(pause).toHaveBeenCalled();
  });

  it('a repeated read of the same clip does not restart it; another src does', () => {
    render();
    const first = video()!;
    first.dispatchEvent(new Event('ended'));
    state = { ...state, endsAt: new Date(T0 + 240 * MIN).toISOString(), clip: clip('a') };
    nextRead();
    expect(read).toHaveBeenCalledTimes(2);
    expect(video()).toBe(first);
    expect(play).toHaveBeenCalledTimes(1);
    expect(call()).not.toBeNull();

    state = { ...state, clip: clip('b') };
    nextRead();
    expect(video()!.getAttribute('src')).toBe(clip('b').src);
    expect(play).toHaveBeenCalledTimes(2);
    expect(call()).toBeNull();
    vi.advanceTimersByTime(15_000);
    fixture.detectChanges();
    expect(call()).not.toBeNull();
  });

  it('ignores the interrupted start of the clip before', async () => {
    let interrupt!: (error: unknown) => void;
    play.mockReturnValueOnce(new Promise((_, reject) => (interrupt = reject)));
    render();
    state = { ...state, clip: clip('b') };
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    fixture.detectChanges();
    interrupt(new DOMException('interrupted', 'AbortError'));
    await settle();
    expect(video()!.getAttribute('src')).toBe(clip('b').src);
    expect(call()).toBeNull();
  });

  it('X leaves a round button that brings the frame back, moving focus both ways', () => {
    render();
    // The frame never takes focus by itself.
    expect(document.activeElement).toBe(document.body);
    close().click();
    fixture.detectChanges();
    expect(el().querySelector('.live-frame')).toBeNull();
    expect(round()!.textContent?.trim()).toBe('Live');
    expect(round()!.getAttribute('aria-label')).toBe('Mở lại khung live');
    expect(document.activeElement).toBe(round());
    vi.advanceTimersByTime(20_000);

    round()!.click();
    fixture.detectChanges();
    expect(round()).toBeNull();
    expect(document.activeElement).toBe(link());
    // It plays again from the start.
    expect(play).toHaveBeenCalledTimes(2);
    expect(call()).toBeNull();
  });

  it('comes back collapsed after another page, and cleans up when left', () => {
    render();
    close().click();
    fixture.detectChanges();
    const session = TestBed.inject(LiveSession);
    expect(session.showing()).toBe(true);
    fixture.destroy();
    expect(session.showing()).toBe(false);
    expect(leftTimers()).toBe(0);
    render();
    expect(round()).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
    fixture.destroy();

    session.collapsed.set(false);
    render();
    expect(video()).not.toBeNull();
    fixture.destroy();
    expect(leftTimers()).toBe(0);
  });

  it('speaks English when the site does', () => {
    render();
    TestBed.inject(PublicI18n).setLang('en-US');
    video()!.dispatchEvent(new Event('ended'));
    fixture.detectChanges();
    expect(el().textContent).toContain('Live now');
    expect(call()).toEqual(["We're live on TikTok", 'Watch live']);
    expect(link().getAttribute('aria-label')).toBe("We're live on TikTok, watch live");
    expect(close().getAttribute('aria-label')).toBe('Collapse the live frame');
    close().click();
    fixture.detectChanges();
    expect(round()!.getAttribute('aria-label')).toBe('Reopen the live frame');
  });
});
