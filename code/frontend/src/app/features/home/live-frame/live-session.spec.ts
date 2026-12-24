import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendStatus, outageInterceptor } from '../../../core/outage/backend-status';
import { PublicApi } from '../../catalogue/public-api';
import { PublicClock } from '../../catalogue/public-clock';
import { PublicLive } from '../../catalogue/public.models';
import { LiveSession } from './live-session';

const T0 = Date.parse('2026-12-23T12:00:00Z');
const MIN = 60_000;
const at = (ms: number) => new Date(T0 + ms).toISOString();
const live = (over: Partial<PublicLive> = {}): PublicLive => ({
  live: true,
  serverNow: at(0),
  startsAt: at(0),
  endsAt: at(180 * MIN),
  clip: { src: '/api/v1/live/clips/a/video', poster: '/api/v1/live/clips/a/poster', sound: true },
  ...over,
});
const off = (): PublicLive => ({ live: false, serverNow: at(0), startsAt: null, endsAt: null, clip: null });

describe('LiveSession', () => {
  let reads: Subject<PublicLive>[];
  let hidden: boolean;
  const clock = { now: signal(T0), align: vi.fn() };
  const show = (visible: boolean) => {
    hidden = !visible;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const answer = (value: PublicLive) => {
    reads.at(-1)!.next(value);
    TestBed.tick();
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: T0 });
    reads = [];
    hidden = false;
    clock.now.set(T0);
    clock.align.mockClear();
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function create() {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PublicApi,
          useValue: {
            live: () => {
              const read = new Subject<PublicLive>();
              reads.push(read);
              return read;
            },
          },
        },
        { provide: PublicClock, useValue: clock },
      ],
    });
    return TestBed.inject(LiveSession);
  }

  it('reads at once, each minute while visible and on coming back to the tab', () => {
    const session = create();
    expect(reads.length).toBe(0);
    const stop = session.watch();
    expect(reads.length).toBe(1);
    answer(live());
    expect(session.current()?.clip?.src).toBe('/api/v1/live/clips/a/video');
    expect(clock.align).toHaveBeenCalledWith(at(0));
    vi.advanceTimersByTime(MIN);
    expect(reads.length).toBe(2);
    show(false);
    vi.advanceTimersByTime(3 * MIN);
    expect(reads.length).toBe(2);
    show(true);
    expect(reads.length).toBe(3);
    answer(off());
    expect(session.current()).toBeNull();
    stop();
  });

  it('keeps the frame when a read fails, and hides it once endsAt has passed', () => {
    const session = create();
    const stop = session.watch();
    answer(live({ endsAt: at(5 * MIN) }));
    vi.advanceTimersByTime(MIN);
    reads.at(-1)!.error(new Error('offline'));
    clock.now.set(T0 + 5 * MIN - 1);
    expect(session.current()).not.toBeNull();
    expect(session.showing()).toBe(true);
    clock.now.set(T0 + 5 * MIN);
    expect(session.current()).toBeNull();
    expect(session.showing()).toBe(false);
    stop();
  });

  it('shows nothing when the first read fails', () => {
    const session = create();
    const stop = session.watch();
    reads[0].error(new Error('offline'));
    expect(session.current()).toBeNull();
    expect(session.showing()).toBe(false);
    stop();
  });

  it('forgets the collapsed choice when the session ends, not when the page changes', () => {
    const session = create();
    let stop = session.watch();
    answer(live());
    session.collapsed.set(true);
    TestBed.tick();
    stop();
    stop = session.watch();
    answer(live());
    expect(session.collapsed()).toBe(true);

    answer(off());
    expect(session.collapsed()).toBe(false);

    answer(live());
    session.collapsed.set(true);
    clock.now.set(T0 + 180 * MIN);
    TestBed.tick();
    expect(session.collapsed()).toBe(false);
    stop();
  });

  it('forgets the collapsed choice when another session began between two reads', () => {
    const session = create();
    const stop = session.watch();
    answer(live());
    session.collapsed.set(true);
    TestBed.tick();
    vi.advanceTimersByTime(MIN);
    answer(live({ endsAt: at(240 * MIN) }));
    expect(session.collapsed()).toBe(true);

    vi.advanceTimersByTime(MIN);
    answer(live({ startsAt: at(MIN) }));
    expect(session.collapsed()).toBe(false);
    stop();
  });

  describe('coming back to the home page', () => {
    /** Leaves it for that long. Only the time of day moves, as on a phone that slept. */
    function comeBackAfter(ms: number) {
      const session = create();
      const leave = session.watch();
      answer(live());
      session.collapsed.set(true);
      TestBed.tick();
      leave();
      vi.setSystemTime(Date.now() + ms);
      const stop = session.watch();
      TestBed.tick();
      return { session, stop };
    }

    it('shows an answer of up to a minute ago at once', () => {
      const { session, stop } = comeBackAfter(MIN);
      expect(session.showing()).toBe(true);
      reads.at(-1)!.error(new Error('offline'));
      expect(session.showing()).toBe(true);
      expect(session.collapsed()).toBe(true);
      stop();
    });

    it('shows an older answer only once a read of this visit agrees, and keeps the collapsed choice', () => {
      const { session, stop } = comeBackAfter(MIN + 1);
      expect(session.showing()).toBe(false);
      reads.at(-1)!.error(new Error('offline'));
      expect(session.showing()).toBe(false);
      vi.advanceTimersByTime(MIN);
      expect(reads.length).toBe(3);
      expect(session.showing()).toBe(false);
      answer(live());
      expect(session.showing()).toBe(true);
      expect(session.collapsed()).toBe(true);

      // From then on a failed read changes nothing.
      vi.advanceTimersByTime(2 * MIN);
      reads.at(-1)!.error(new Error('offline'));
      expect(session.showing()).toBe(true);
      stop();
    });

    it('shows nothing when the live ended meanwhile', () => {
      const { session, stop } = comeBackAfter(10 * MIN);
      expect(session.showing()).toBe(false);
      answer(off());
      expect(session.showing()).toBe(false);
      expect(session.collapsed()).toBe(false);
      stop();
    });
  });

  it('stops reading after the returned function runs', () => {
    const session = create();
    const stop = session.watch();
    answer(live());
    expect(session.showing()).toBe(true);
    vi.advanceTimersByTime(MIN);
    const pending = reads.at(-1)!;
    stop();
    expect(session.showing()).toBe(false);
    expect(pending.observed).toBe(false);
    vi.advanceTimersByTime(5 * MIN);
    show(true);
    expect(reads.length).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never turns a failed read into the outage page', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([outageInterceptor])), provideHttpClientTesting()],
    });
    const backend = TestBed.inject(HttpTestingController);
    const stop = TestBed.inject(LiveSession).watch();
    backend.expectOne('/api/v1/live').error(new ProgressEvent('error'));
    expect(TestBed.inject(BackendStatus).outage()).toBeNull();
    vi.advanceTimersByTime(MIN);
    backend
      .expectOne('/api/v1/live')
      .flush({ error: 'backend_unavailable', upstreamStatus: 530 }, { status: 503, statusText: 'Down' });
    expect(TestBed.inject(BackendStatus).outage()).toBeNull();
    stop();
  });
});
