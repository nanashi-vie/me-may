import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { AdminLiveStore } from './admin-live-store';
import { LiveApi } from './live-api';
import { AdminLive } from './live-models';

const T0 = Date.parse('2026-12-23T12:00:00Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
const iso = (ms: number) => new Date(ms).toISOString();
/** As the server says it now; `hours` until the end, or null when not live. */
const answer = (hours: number | null, over: Partial<AdminLive> = {}): AdminLive => ({
  live: hours !== null, serverNow: iso(Date.now()), startsAt: hours === null ? null : iso(Date.now()),
  endsAt: hours === null ? null : iso(Date.now() + hours * HOUR), canExtend: hours !== null, clipId: null, clips: [],
  tiktok: 'UNKNOWN', autoStoppedAt: null, ...over,
});
const failure = (status: number, error = 'x') => new HttpErrorResponse({ status, error: { error } });

let reads: Subject<AdminLive>[];
let writes: { name: string; reply: Subject<AdminLive> }[];
let user: ReturnType<typeof signal<{ id: number; role: string } | null>>;

function send(to: Subject<AdminLive>, state: AdminLive) {
  to.next(state);
  to.complete();
}
function create(first?: AdminLive) {
  const store = TestBed.inject(AdminLiveStore);
  TestBed.tick();
  if (first) send(reads.at(-1)!, first);
  TestBed.tick();
  return store;
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  reads = [];
  writes = [];
  user = signal<{ id: number; role: string } | null>({ id: 1, role: 'OWNER' });
  const write = (name: string) => () => {
    const reply = new Subject<AdminLive>();
    writes.push({ name, reply });
    return reply;
  };
  TestBed.configureTestingModule({
    providers: [
      AdminLiveStore,
      { provide: AuthService, useValue: { user } },
      {
        provide: LiveApi,
        useValue: {
          state: () => { const s = new Subject<AdminLive>(); reads.push(s); return s; },
          start: write('start'), extend: write('extend'), stop: write('stop'),
        },
      },
    ],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
});

it('reads for an owner only', () => {
  user.set({ id: 2, role: 'STAFF' });
  const store = create();
  vi.advanceTimersByTime(3 * MIN);
  store.load();
  store.start();
  expect(reads).toHaveLength(0);
  expect(writes).toHaveLength(0);
  user.set({ id: 1, role: 'OWNER' });
  TestBed.tick();
  expect(reads).toHaveLength(1);
  send(reads[0], answer(3));
  expect(store.live()).toBe(true);
  vi.advanceTimersByTime(MIN);
  expect(reads).toHaveLength(2);
});

it('forgets the state when the owner is gone', () => {
  const store = create(answer(3));
  user.set(null);
  TestBed.tick();
  expect(store.state()).toBeNull();
  expect(store.live()).toBe(false);
});

it('stops asking after 401 until someone comes back to the tab', () => {
  const store = create(answer(3));
  vi.advanceTimersByTime(MIN);
  reads.at(-1)!.error(failure(401));
  vi.advanceTimersByTime(3 * MIN);
  expect(reads).toHaveLength(2);
  expect(store.live()).toBe(true);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(reads).toHaveLength(3);
});

it('ends by itself when endsAt passes', () => {
  // This computer is two hours ahead of the server.
  const server = T0 - 2 * HOUR;
  const store = create(answer(null, { live: true, serverNow: iso(server), startsAt: iso(server), endsAt: iso(server + 90_000) }));
  expect(store.live()).toBe(true);
  vi.advanceTimersByTime(89_000);
  TestBed.tick();
  expect(store.live()).toBe(true);
  vi.advanceTimersByTime(1000);
  expect(store.live()).toBe(false);
});

it('locks while a press is on its way and ignores an older read', () => {
  const store = create(answer(null));
  vi.advanceTimersByTime(MIN);
  const older = reads.at(-1)!;
  const stale = answer(null);
  store.start();
  expect(store.busy()).toBe(true);
  store.start();
  store.stop();
  store.load();
  expect(writes.map((w) => w.name)).toEqual(['start']);
  expect(reads).toHaveLength(2);
  send(writes[0].reply, answer(3));
  older.next(stale);
  expect(store.live()).toBe(true);
  expect(store.busy()).toBe(false);
  store.extend();
  expect(writes.map((w) => w.name)).toEqual(['start', 'extend']);
});

it('keeps the newest answer, whichever arrives last', () => {
  const store = create(answer(null));
  const beforeStart = answer(null);
  vi.advanceTimersByTime(1000);
  store.start();
  send(writes[0].reply, answer(3));
  store.apply(beforeStart); // a clip upload that the server finished first
  expect(store.live()).toBe(true);
  vi.advanceTimersByTime(MIN);
  const clip = { id: 'a', status: 'PROCESSING' as const, errorCode: null, video: null, poster: null, sound: false };
  store.apply(answer(3, { clips: [clip] }));
  reads.at(-1)!.next(answer(3)); // asked before the clip was there
  expect(store.state()!.clips).toEqual([clip]);
});

it.each([
  ['start', null, 'Chưa bật được. Thử lại.'],
  ['stop', 3, 'Chưa tắt được. Thử lại.'],
  ['extend', 3, 'Chưa thêm giờ được. Thử lại.'],
] as const)('keeps the old state and says so when a press fails (%s)', (action, hours, message) => {
  const store = create(answer(hours));
  const before = store.state();
  store[action]();
  writes[0].reply.error(failure(500));
  expect(store.busy()).toBe(false);
  expect(store.state()).toBe(before);
  expect(store.error()).toBe(message);
  // One read at once, which may correct the state; the words stay until the next press.
  expect(reads).toHaveLength(2);
  send(reads[1], answer(hours, { endsAt: before!.endsAt }));
  expect(store.error()).toBe(message);
  store[action]();
  expect(store.error()).toBe('');
});

it('corrects the state after a refused hour', () => {
  const store = create(answer(3));
  store.extend();
  writes[0].reply.error(failure(409, 'live_not_running'));
  send(reads[1], answer(null));
  expect(store.live()).toBe(false);
  expect(store.error()).toBe('Chưa thêm giờ được. Thử lại.');
});

it.each([['start', null, 3], ['stop', 3, null], ['extend', 3, 4]] as const)(
  'takes the error back when the press had worked and only its answer was lost (%s)',
  (action, before, after) => {
    const store = create(answer(before));
    store[action]();
    writes[0].reply.error(failure(0));
    expect(store.error()).not.toBe('');
    send(reads[1], answer(after));
    expect(store.error()).toBe('');
  },
);

it('asks nothing more once it is destroyed', () => {
  const store = create(answer(3));
  vi.advanceTimersByTime(MIN);
  const pending = reads[1];
  store.stop();
  expect(pending.observed).toBe(false);
  TestBed.resetTestingModule();
  writes[0].reply.error(failure(500));
  vi.advanceTimersByTime(4 * HOUR);
  expect(reads).toHaveLength(2);
});
