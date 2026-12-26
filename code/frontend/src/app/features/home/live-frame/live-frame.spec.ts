import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { PublicApi } from '../../catalogue/public-api';
import { PublicClock } from '../../catalogue/public-clock';
import { PublicLive } from '../../catalogue/public.models';
import { LiveFrame } from './live-frame';
import { LiveSession } from './live-session';
import { LIVE_SOUND_KEY } from './live-sound';

const T0 = Date.parse('2026-12-23T12:00:00Z');
const MIN = 60_000;
const clip = (id: string, sound = true) => ({ src: `/api/v1/live/clips/${id}/video`, poster: `/api/v1/live/clips/${id}/poster`, sound });
const TONIGHT = new Date(T0).toISOString();
const TOMORROW = new Date(T0 + 24 * 60 * MIN).toISOString();
const refused = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'));

describe('LiveFrame', () => {
  let state: PublicLive;
  let read: ReturnType<typeof vi.fn>;
  let play: ReturnType<typeof vi.fn>;
  let pause: ReturnType<typeof vi.fn>;
  /** What the next calls of play() answer; after them play() succeeds. */
  let answers: (() => Promise<void>)[];
  /** `muted` at each call of play(). */
  let mutedAt: boolean[];
  let reduced: boolean;
  let hidden: boolean;
  let fixture: ComponentFixture<LiveFrame>;
  const el = () => fixture.nativeElement as HTMLElement;
  const video = () => el().querySelector('video');
  const link = () => el().querySelector<HTMLAnchorElement>('a')!;
  const close = () => el().querySelector<HTMLButtonElement>('button.live-close')!;
  const speaker = () => el().querySelector<HTMLButtonElement>('button.live-sound');
  const stored = () => JSON.parse(localStorage.getItem(LIVE_SOUND_KEY) ?? 'null');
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
      startsAt: TONIGHT,
      endsAt: new Date(T0 + 180 * MIN).toISOString(),
      clip: clip('a'),
    };
    read = vi.fn(() => of(state));
    answers = [];
    mutedAt = [];
    play = vi.fn(function (this: HTMLMediaElement) {
      mutedAt.push(this.muted);
      return (answers.shift() ?? (() => Promise.resolve()))();
    });
    pause = vi.fn();
    reduced = false;
    hidden = false;
    localStorage.clear();
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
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
    localStorage.clear();
  });

  function render() {
    fixture = TestBed.createComponent(LiveFrame);
    fixture.detectChanges();
    fixture.detectChanges();
  }
  async function settle() {
    for (let i = 0; i < 6; i++) await Promise.resolve();
    fixture.detectChanges();
  }
  /** To another page and back to the home page. */
  async function comeBack() {
    fixture.destroy();
    render();
    await settle();
  }
  /** The next reads wait for an answer; the returned function gives it to the last one. */
  function holdReads() {
    let last!: Subject<PublicLive>;
    read.mockImplementation(() => (last = new Subject<PublicLive>()));
    return () => {
      last.next(state);
      fixture.detectChanges();
    };
  }
  /** What another tab of this browser has written. */
  const otherTab = (saved: object) => localStorage.setItem(LIVE_SOUND_KEY, JSON.stringify(saved));
  function show(visible: boolean) {
    hidden = !visible;
    document.dispatchEvent(new Event('visibilitychange'));
    fixture.detectChanges();
  }
  function after(ms: number) {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }
  const nextRead = () => after(MIN);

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
    state = { ...state, live: false, startsAt: null, endsAt: null, clip: null };
    render();
    expect(read).toHaveBeenCalledTimes(1);
    expect(el().children.length).toBe(0);
  });

  it('plays inline, then blurs and shows the call', () => {
    render();
    const v = video()!;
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

  it.each([
    [{ saveData: true, effectiveType: '4g' }, false],
    [{ saveData: false, effectiveType: '3g' }, false],
    [{ saveData: false, effectiveType: 'slow-2g' }, false],
    [{ saveData: false, effectiveType: '4g' }, true],
  ])('spends mobile data on the clip only when the connection allows it: %j', async (connection, plays) => {
    Object.defineProperty(navigator, 'connection', { value: connection, configurable: true });
    try {
      render();
      await settle();
    } finally {
      Reflect.deleteProperty(navigator, 'connection');
    }
    expect(play).toHaveBeenCalledTimes(plays ? 1 : 0);
    expect(!!fixture.nativeElement.querySelector('video')).toBe(plays);
    expect(!!fixture.nativeElement.querySelector('.live-call')).toBe(!plays);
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
      expect(logo?.getAttribute('src')).toBe('/favicon/logo-192.webp');
      expect(logo?.getAttribute('alt')).toBe('');
      expect(el().querySelector('.live-media')).toBeNull();
    } else {
      expect(logo).toBeNull();
      expect(el().querySelector('.live-media img')?.getAttribute('src')).toBe(clip('a').poster);
    }
  });

  it('starts with sound once per session', async () => {
    render();
    await settle();
    expect(mutedAt).toEqual([false]);
    expect(speaker()!.getAttribute('aria-label')).toBe('Tắt tiếng');
    expect(stored()).toEqual({ heard: TONIGHT });

    await comeBack();
    expect(mutedAt).toEqual([false, true]);
    expect(speaker()!.getAttribute('aria-label')).toBe('Bật tiếng');

    state = { ...state, startsAt: TOMORROW };
    await comeBack();
    expect(mutedAt).toEqual([false, true, false]);
    expect(stored()).toEqual({ heard: TOMORROW });
  });

  it('falls back to muted when the browser refuses sound', async () => {
    answers = [refused];
    render();
    await settle();
    expect(mutedAt).toEqual([false, true]);
    expect(call()).toBeNull();
    expect(speaker()!.getAttribute('aria-label')).toBe('Bật tiếng');
    expect(stored()).toBeNull();

    // Only the speaker turns the sound on, not a click elsewhere on the page.
    for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) document.body.dispatchEvent(new Event(type, { bubbles: true }));
    await settle();
    expect(video()!.muted).toBe(true);
    expect(play).toHaveBeenCalledTimes(2);

    // Sound that was refused has not been heard, so it is tried again.
    await comeBack();
    expect(mutedAt).toEqual([false, true, false]);
  });

  it('gives up only when muted is refused too', async () => {
    answers = [refused, refused];
    render();
    await settle();
    expect(mutedAt).toEqual([false, true]);
    expect(call()).not.toBeNull();
    expect(video()).toBeNull();
    expect(speaker()).toBeNull();
    expect(stored()).toBeNull();
  });

  it('the speaker switches the sound without rewinding', async () => {
    answers = [refused];
    render();
    await settle();
    const v = video()!;
    v.currentTime = 7;
    const press = async () => {
      speaker()!.click();
      await settle();
      expect(video()).toBe(v);
      expect(v.currentTime).toBe(7);
      expect(play).toHaveBeenCalledTimes(2);
      expect(pause).not.toHaveBeenCalled();
    };
    await press();
    expect(v.muted).toBe(false);
    expect(speaker()!.getAttribute('aria-label')).toBe('Tắt tiếng');
    expect(stored()).toEqual({ heard: TONIGHT });

    await press();
    expect(v.muted).toBe(true);
    expect(speaker()!.getAttribute('aria-label')).toBe('Bật tiếng');
    expect(stored()).toEqual({ sound: 'off', heard: TONIGHT });

    state = { ...state, startsAt: TOMORROW };
    await comeBack();
    expect(mutedAt.at(-1)).toBe(true);
    speaker()!.click();
    expect(stored()).toEqual({ heard: TOMORROW });
  });

  it('the speaker is not part of the link and goes with the clip', async () => {
    render();
    await settle();
    expect(speaker()!.type).toBe('button');
    expect(speaker()!.closest('a')).toBeNull();
    expect(speaker()!.parentElement!.classList.contains('live-frame')).toBe(true);
    video()!.dispatchEvent(new Event('ended'));
    fixture.detectChanges();
    expect(speaker()).toBeNull();

    state = { ...state, startsAt: TOMORROW, clip: clip('silent', false) };
    await comeBack();
    expect(video()).not.toBeNull();
    expect(mutedAt.at(-1)).toBe(true);
    expect(speaker()).toBeNull();
    expect(stored()).toEqual({ heard: TONIGHT });
  });

  const speakerGoes: [string, () => void][] = [
    ['the clip ends', () => video()!.dispatchEvent(new Event('ended'))],
    ['the time is up', () => vi.advanceTimersByTime(20_000)],
    ['the clip breaks', () => video()!.dispatchEvent(new Event('error'))],
    [
      'the next clip has no sound',
      () => {
        state = { ...state, clip: clip('silent', false) };
        show(true);
      },
    ],
  ];
  it.each(speakerGoes)('hands the focus from the speaker to the link when %s', async (_, go) => {
    render();
    await settle();
    speaker()!.focus();
    go();
    fixture.detectChanges();
    expect(speaker()).toBeNull();
    expect(document.activeElement).toBe(link());
  });

  it.each(['the X', 'another part of the page', 'nothing'])('leaves the focus on %s when the speaker goes', async (where) => {
    const other = document.body.appendChild(document.createElement('button'));
    render();
    await settle();
    if (where === 'the X') close().focus();
    if (where === 'another part of the page') other.focus();
    const focused = document.activeElement;
    video()!.dispatchEvent(new Event('ended'));
    fixture.detectChanges();
    expect(speaker()).toBeNull();
    expect(document.activeElement).toBe(focused);
    other.remove();
  });

  it('goes silent when the visitor leaves for TikTok', async () => {
    render();
    await settle();
    link().addEventListener('click', (event) => event.preventDefault());
    link().click();
    expect(video()!.muted).toBe(true);
    await settle();
    expect(speaker()!.getAttribute('aria-label')).toBe('Bật tiếng');
    expect(stored()).toEqual({ heard: TONIGHT });

    // Coming back to the tab goes on without sound.
    show(false);
    show(true);
    expect(mutedAt).toEqual([false, true]);
  });

  it('pauses while the tab is hidden and goes on after', async () => {
    render();
    await settle();
    const v = video()!;
    after(10_000);
    expect(pause).not.toHaveBeenCalled();
    show(false);
    expect(pause).toHaveBeenCalledTimes(1);
    after(60_000);
    expect(play).toHaveBeenCalledTimes(1);
    expect(call()).toBeNull();

    show(true);
    expect(video()).toBe(v);
    expect(mutedAt).toEqual([false, false]);
    after(9_999);
    expect(call()).toBeNull();
    after(1);
    expect(call()).not.toBeNull();

    // Nothing is left to play once the call is up.
    show(false);
    show(true);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('stops inside the hidden event, for a page frozen before its next render', async () => {
    render();
    await settle();
    after(10_000);
    hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pause).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);

    show(true);
    expect(call()).toBeNull();
    expect(mutedAt).toEqual([false, false]);
    after(9_999);
    expect(call()).toBeNull();
    after(1);
    expect(call()).not.toBeNull();
  });

  it('survives hiding the tab before the clip has started', async () => {
    let interrupt!: (error: unknown) => void;
    answers = [() => new Promise((_, reject) => (interrupt = reject))];
    pause.mockImplementation(() => interrupt(new DOMException('interrupted', 'AbortError')));
    render();
    show(false);
    await settle();
    expect(call()).toBeNull();
    expect(play).toHaveBeenCalledTimes(1);
    expect(stored()).toBeNull();

    show(true);
    await settle();
    expect(video()).not.toBeNull();
    expect(call()).toBeNull();
    expect(mutedAt).toEqual([false, false]);
    expect(stored()).toEqual({ heard: TONIGHT });
  });

  it('waits for the tab when the clip opens behind another one', async () => {
    const reply = holdReads();
    render();
    show(false);
    reply();
    after(60_000);
    expect(video()).not.toBeNull();
    expect(play).not.toHaveBeenCalled();
    expect(call()).toBeNull();

    show(true);
    await settle();
    expect(mutedAt).toEqual([false]);
    after(19_999);
    expect(call()).toBeNull();
    after(1);
    expect(call()).not.toBeNull();
  });

  it('goes on muted when the browser refuses sound on coming back to the tab', async () => {
    answers = [() => Promise.resolve(), refused];
    render();
    await settle();
    show(false);
    show(true);
    await settle();
    expect(mutedAt).toEqual([false, false, true]);
    expect(call()).toBeNull();
    expect(speaker()!.getAttribute('aria-label')).toBe('Bật tiếng');
  });

  it('stays muted on return when the speaker was turned off in another tab', async () => {
    render();
    await settle();
    show(false);
    otherTab({ sound: 'off', heard: TONIGHT });
    show(true);
    await settle();
    expect(mutedAt).toEqual([false, true]);
    expect(speaker()!.getAttribute('aria-label')).toBe('Bật tiếng');
    expect(stored()).toEqual({ sound: 'off', heard: TONIGHT });
  });

  it('starts muted when another tab was heard before this one could start', async () => {
    const reply = holdReads();
    render();
    show(false);
    reply();
    otherTab({ heard: TONIGHT });
    show(true);
    await settle();
    expect(mutedAt).toEqual([true]);
    expect(speaker()!.getAttribute('aria-label')).toBe('Bật tiếng');
  });

  it('goes on with the sound the visitor turned on here', async () => {
    answers = [refused];
    render();
    await settle();
    speaker()!.click();
    show(false);
    otherTab({ heard: TONIGHT });
    show(true);
    await settle();
    expect(mutedAt).toEqual([false, true, false]);
    expect(speaker()!.getAttribute('aria-label')).toBe('Tắt tiếng');
  });

  it('another clip in a session already heard starts muted', async () => {
    render();
    await settle();
    state = { ...state, clip: clip('b') };
    nextRead();
    await settle();
    expect(video()!.getAttribute('src')).toBe(clip('b').src);
    expect(mutedAt).toEqual([false, true]);
  });

  it('plays nothing from an old answer until this visit has read, then once', async () => {
    render();
    await settle();
    fixture.destroy();
    vi.advanceTimersByTime(MIN + 1);
    const reply = holdReads();
    render();
    await settle();
    expect(el().children.length).toBe(0);
    expect(play).toHaveBeenCalledTimes(1);
    reply();
    await settle();
    expect(video()).not.toBeNull();
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('shows the call after 20 seconds in view', () => {
    answers = [() => new Promise(() => {})];
    render();
    after(19_999);
    expect(call()).toBeNull();
    after(1);
    expect(call()).toEqual(['Chúng tôi đang live', 'Vào xem']);
    expect(pause).toHaveBeenCalled();
  });

  it('plays as on a first visit while storage is refused', async () => {
    const deny = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(deny);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(deny);
    render();
    await settle();
    expect(mutedAt).toEqual([false]);
    speaker()!.click();
    await settle();
    expect(video()!.muted).toBe(true);
    expect(call()).toBeNull();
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
  });

  it('a new session with the same clip does not replay in an open frame', () => {
    render();
    video()!.dispatchEvent(new Event('ended'));
    state = { ...state, startsAt: TOMORROW };
    nextRead();
    expect(play).toHaveBeenCalledTimes(1);
    expect(call()).not.toBeNull();
  });

  it.each(['AbortError', 'NotSupportedError'])('ignores the late %s of the clip before', async (name) => {
    let fail!: (error: unknown) => void;
    answers = [() => new Promise((_, reject) => (fail = reject))];
    render();
    after(5_000);
    state = { ...state, clip: clip('b') };
    show(true);
    fail(new DOMException('late', name));
    await settle();
    expect(video()!.getAttribute('src')).toBe(clip('b').src);
    expect(play).toHaveBeenCalledTimes(2);
    // The time clip a was in view does not count for clip b.
    after(19_999);
    expect(call()).toBeNull();
    after(1);
    expect(call()).not.toBeNull();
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
    expect(pause).toHaveBeenCalled();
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
    fixture.detectChanges();
    expect(speaker()!.getAttribute('aria-label')).toBe('Turn sound off');
    speaker()!.click();
    fixture.detectChanges();
    expect(speaker()!.getAttribute('aria-label')).toBe('Turn sound on');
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
