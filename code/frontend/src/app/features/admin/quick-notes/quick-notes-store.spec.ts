import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { Toast } from '../../../shared/toast/toast';
import { QuickNoteApi } from './quick-note-api';
import { QuickNote, QuickNoteList } from './quick-note-models';
import { QuickNotesStore } from './quick-notes-store';

const T0 = Date.parse('2026-12-22T05:00:00Z');
const MIN = 60_000;
const at = (ms: number) => new Date(T0 + ms).toISOString();
const note = (id: string, over: Partial<QuickNote> = {}): QuickNote => ({
  id, text: 'Ghi chú ' + id, mention: null, expiresAt: at(24 * 60 * MIN), contentUpdatedAt: at(-Number(id) * MIN), version: 0, ...over,
});
const failure = (status: number, error = 'x') => new HttpErrorResponse({ status, error: { error } });

let reads: Subject<QuickNoteList>[];
let writes: { id: string; version: number; done: boolean; reply: Subject<QuickNote> }[];
let user: ReturnType<typeof signal<{ id: number; role: string } | null>>;
let visibility: DocumentVisibilityState;

function create() {
  const store = TestBed.inject(QuickNotesStore);
  TestBed.tick();
  return store;
}
/** Answers the newest read. */
function answer(items: QuickNote[], serverTime = new Date(Date.now()).toISOString()) {
  const read = reads.at(-1)!;
  read.next({ serverTime, items });
  read.complete();
}
const ids = (store: QuickNotesStore) => store.notes().map((n) => n.id);
const press = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
function show(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  localStorage.clear();
  reads = [];
  writes = [];
  user = signal<{ id: number; role: string } | null>({ id: 1, role: 'OWNER' });
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  configure();
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function configure() {
  TestBed.configureTestingModule({
    providers: [
      QuickNotesStore,
      { provide: AuthService, useValue: { user } },
      {
        provide: QuickNoteApi,
        useValue: {
          list: () => { const s = new Subject<QuickNoteList>(); reads.push(s); return s; },
          setDone: (id: string, version: number, done: boolean) => {
            const reply = new Subject<QuickNote>();
            writes.push({ id, version, done, reply });
            return reply;
          },
        },
      },
    ],
  });
}

describe('when it asks', () => {
  it('loads once a user is there, then every 60 s', () => {
    user.set(null);
    create();
    vi.advanceTimersByTime(MIN);
    expect(reads).toHaveLength(0);
    user.set({ id: 1, role: 'OWNER' });
    TestBed.tick();
    expect(reads).toHaveLength(1);
    answer([]);
    vi.advanceTimersByTime(MIN);
    expect(reads).toHaveLength(2);
  });

  it('stops asking after 10 idle minutes and asks at once on the next key press', () => {
    create();
    answer([]);
    for (let i = 0; i < 40; i++) {
      const before = reads.length;
      vi.advanceTimersByTime(MIN);
      if (reads.length > before) answer([]);
    }
    expect(reads).toHaveLength(10); // minute 0 to 9
    press();
    expect(reads).toHaveLength(11);
    answer([]);
    vi.advanceTimersByTime(5000);
    press();
    vi.advanceTimersByTime(5000);
    press();
    expect(reads).toHaveLength(11);
  });

  it.each(['pointerdown', 'wheel'])('counts %s as activity', (type) => {
    create();
    answer([]);
    vi.advanceTimersByTime(9 * MIN + 30_000);
    const quiet = reads.length;
    reads.at(-1)!.complete();
    document.dispatchEvent(new Event(type));
    vi.advanceTimersByTime(MIN);
    expect(reads.length).toBe(quiet + 1);
  });

  it('stays quiet while the tab is hidden and asks when it is shown again', () => {
    create();
    answer([]);
    show('hidden');
    vi.advanceTimersByTime(5 * MIN);
    expect(reads).toHaveLength(1);
    show('visible');
    expect(reads).toHaveLength(2);
    answer([]);
    show('hidden');
    vi.advanceTimersByTime(3000);
    show('visible');
    expect(reads).toHaveLength(2);
  });

  it('never runs two reads together, and drops a read that overlapped a write', () => {
    const store = create();
    answer([note('1'), note('2')]);
    vi.advanceTimersByTime(MIN);
    vi.advanceTimersByTime(MIN);
    expect(reads).toHaveLength(2); // the second one is still pending
    store.tick(store.notes()[0]);
    answer([note('1'), note('2')]);
    writes[0].reply.next(note('1', { version: 1 }));
    writes[0].reply.complete();
    expect(ids(store)).toEqual(['2']);
    vi.advanceTimersByTime(MIN);
    answer([note('2'), note('3')]);
    expect(ids(store)).toEqual(['2', '3']);
  });

  it('drops a read that started before a note was saved here', () => {
    const store = create();
    answer([]);
    vi.advanceTimersByTime(MIN);
    store.saved(note('5'));
    answer([]);
    expect(ids(store)).toEqual(['5']);
  });

  it('keeps the old notes on a failed read, and stops without a user', () => {
    const store = create();
    answer([note('1')]);
    vi.advanceTimersByTime(MIN);
    reads.at(-1)!.error(failure(500));
    expect(ids(store)).toEqual(['1']);
    expect(store.error()).toBe('');
    vi.advanceTimersByTime(MIN);
    expect(reads).toHaveLength(3);
    user.set(null);
    vi.advanceTimersByTime(3 * MIN);
    expect(reads).toHaveLength(3);
  });

  it('stops asking after 401 until someone signs in again or comes back to the tab', () => {
    const store = create();
    answer([note('1')]);
    vi.advanceTimersByTime(MIN);
    reads.at(-1)!.error(failure(401));
    vi.advanceTimersByTime(3 * MIN);
    expect(reads).toHaveLength(2);
    // Notes may name customers, so they leave the screen with the session.
    expect(ids(store)).toEqual([]);
    show('hidden');
    show('visible'); // signed in again in another tab
    expect(reads).toHaveLength(3);
    reads.at(-1)!.error(failure(401));
    user.set(null);
    TestBed.tick();
    user.set({ id: 1, role: 'OWNER' });
    TestBed.tick();
    expect(reads).toHaveLength(4);
    answer([]);
    vi.advanceTimersByTime(MIN);
    expect(reads).toHaveLength(5);
  });

  it('coming back to the tab asks once, but only a press or a key starts the 10 minutes again', () => {
    create();
    answer([]);
    show('hidden');
    vi.advanceTimersByTime(30 * MIN);
    show('visible');
    expect(reads).toHaveLength(2);
    answer([]);
    vi.advanceTimersByTime(5 * MIN);
    expect(reads).toHaveLength(2);
    press();
    expect(reads).toHaveLength(3);
    answer([]);
    vi.advanceTimersByTime(MIN);
    expect(reads).toHaveLength(4);
  });

  it('gives the dialog the newest copy of one note, and shows the others too', () => {
    const store = create();
    answer([note('1'), note('2')]);
    const got: (QuickNote | null)[] = [];
    store.latest('1').subscribe((n) => got.push(n));
    answer([note('1', { text: 'Máy khác', version: 4 }), note('3')]);
    expect(got[0]).toMatchObject({ text: 'Máy khác', version: 4 });
    expect(ids(store).sort()).toEqual(['1', '3']);
    store.latest('1').subscribe((n) => got.push(n));
    answer([]);
    expect(got[1]).toBeNull();
  });

  it('removes its timer and listeners on destroy', () => {
    const started = vi.spyOn(globalThis, 'setInterval');
    const stopped = vi.spyOn(globalThis, 'clearInterval');
    create();
    const pending = reads[0];
    TestBed.resetTestingModule();
    expect(pending.observed).toBe(false);
    // Angular's own scheduler may still hold a timeout, so follow the interval itself.
    expect(started).toHaveBeenCalledTimes(1);
    expect(stopped).toHaveBeenCalledWith(started.mock.results[0].value);
    vi.advanceTimersByTime(20 * MIN);
    press();
    show('visible');
    expect(reads).toHaveLength(1);
  });
});

describe('order and dots', () => {
  it('puts unseen first, then the newest content', () => {
    localStorage.setItem('memay.admin-quick-notes.v1', JSON.stringify({ '1': at(-MIN), '2': at(-2 * MIN) }));
    const store = create();
    answer([note('2'), note('4'), note('1'), note('3')]);
    expect(ids(store)).toEqual(['3', '4', '1', '2']);
    expect([...store.unseen()].sort()).toEqual(['3', '4']);
  });

  it('puts tagged notes before the others, each group with unseen first', () => {
    localStorage.setItem('memay.admin-quick-notes.v1', JSON.stringify({ '2': at(-2 * MIN), '3': at(-3 * MIN) }));
    const store = create();
    const mention = { customerId: '14', label: 'Leo' };
    const gone = { customerId: null, label: 'Lan' };
    const all = [note('1'), note('2', { mention }), note('3'), note('4', { mention: gone }), note('5', { mention })];
    answer(all.map((n) => ({ ...n, contentUpdatedAt: at(-Number(n.id) * MIN) })));
    expect(ids(store)).toEqual(['4', '5', '2', '1', '3']);
    store.saved(note('9', { contentUpdatedAt: at(5) }));
    expect(ids(store)).toEqual(['4', '5', '2', '9', '1', '3']);
  });

  it('puts the larger id first at the same time', () => {
    const store = create();
    answer([note('9', { contentUpdatedAt: at(0) }), note('10', { contentUpdatedAt: at(0) })]);
    expect(ids(store)).toEqual(['10', '9']);
  });

  it('keeps places while held', () => {
    const store = create();
    answer([note('1'), note('2')]);
    store.hold('bubble', true);
    store.hold('dialog', true);
    vi.advanceTimersByTime(MIN);
    const newer = [note('1'), note('2', { text: 'Sửa', contentUpdatedAt: at(1) }), note('3', { contentUpdatedAt: at(2) })];
    answer(newer);
    expect(ids(store)).toEqual(['1', '2', '3']);
    expect(store.notes()[1].text).toBe('Sửa');
    store.hold('bubble', false);
    expect(store.held()).toBe(true);
    store.hold('dialog', false);
    expect(store.held()).toBe(false);
    expect(ids(store)).toEqual(['1', '2', '3']);
    vi.advanceTimersByTime(MIN);
    answer(newer);
    expect(ids(store)).toEqual(['3', '2', '1']);
  });

  it('marks seen only through markSeen, and remembers it for the browser', () => {
    const store = create();
    answer([note('1'), note('2')]);
    store.markSeen('2');
    expect([...store.unseen()]).toEqual(['1']);
    expect(ids(store)).toEqual(['1', '2']);
    TestBed.resetTestingModule();
    configure();
    const again = create();
    answer([note('1'), note('2')]);
    expect([...again.unseen()]).toEqual(['1']);
  });

  it('lights again when the content time changes, not when the deadline does', () => {
    const store = create();
    answer([note('1')]);
    store.markSeen('1');
    vi.advanceTimersByTime(MIN);
    answer([note('1', { version: 1, expiresAt: at(72 * 60 * MIN) })]);
    expect(store.unseen().size).toBe(0);
    vi.advanceTimersByTime(MIN);
    answer([note('1', { version: 2, contentUpdatedAt: at(5) })]);
    expect([...store.unseen()]).toEqual(['1']);
  });

  it('leaves a note created here unseen until it is pressed, but not one changed here', () => {
    const store = create();
    answer([note('1')]);
    store.markSeen('1');
    store.saved(note('7', { contentUpdatedAt: at(5) }));
    expect(ids(store)).toEqual(['7', '1']);
    expect([...store.unseen()]).toEqual(['7']);
    store.saved(note('7', { text: 'Sửa', contentUpdatedAt: at(9), version: 1 }));
    expect(ids(store)).toEqual(['7', '1']);
    expect(store.notes()[0].text).toBe('Sửa');
    expect(store.unseen().size).toBe(0);
  });

  it('keeps what another tab of this browser has seen', () => {
    const store = create();
    answer([note('1'), note('2')]);
    localStorage.setItem('memay.admin-quick-notes.v1', JSON.stringify({ '1': at(-MIN) }));
    store.markSeen('2');
    expect(store.unseen().size).toBe(0);
  });

  it('forgets ids the server no longer returns', () => {
    localStorage.setItem('memay.admin-quick-notes.v1', JSON.stringify({ '1': at(-MIN), '99': at(0) }));
    create();
    answer([note('1')]);
    expect(JSON.parse(localStorage.getItem('memay.admin-quick-notes.v1')!)).toEqual({ '1': at(-MIN) });
  });

  it.each(['không phải json', '[]', 'null', '{"1":5}'])('survives broken storage: %s', (raw) => {
    localStorage.setItem('memay.admin-quick-notes.v1', raw);
    const store = create();
    answer([note('1')]);
    expect([...store.unseen()]).toEqual(['1']);
  });

  it('works with blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const store = create();
    answer([note('1'), note('2')]);
    store.markSeen('1');
    expect([...store.unseen()]).toEqual(['2']);
    vi.advanceTimersByTime(MIN);
    answer([note('1'), note('2')]);
    expect([...store.unseen()]).toEqual(['2']);
  });

  it('hides a note once it runs out between two reads, by the server clock', () => {
    const store = create();
    // This computer is one hour behind the server.
    answer([note('1', { expiresAt: at(61 * MIN) })], at(60 * MIN));
    expect(ids(store)).toEqual(['1']);
    expect(store.now()).toBe(T0 + 60 * MIN);
    vi.advanceTimersByTime(MIN);
    expect(ids(store)).toEqual([]);
  });
});

it('reads the time again when a note is saved, so its time left is right', () => {
  const store = create();
  answer([]);
  vi.advanceTimersByTime(45_000);
  store.saved(note('5'));
  expect(store.now()).toBe(T0 + 45_000);
});

describe('ticking off', () => {
  function ready() {
    const store = create();
    answer([note('1'), note('2')]);
    const toast = TestBed.inject(Toast);
    store.tick(store.notes()[0]);
    return { store, toast, write: writes[0] };
  }

  it('tick hides at once and offers Hoàn tác, which brings it back seen', () => {
    const { store, toast, write } = ready();
    expect(ids(store)).toEqual(['2']);
    expect(toast.message()).toBeNull();
    expect(write).toMatchObject({ id: '1', version: 0, done: true });
    write.reply.next(note('1', { version: 1 }));
    expect(toast.message()).toBe('Đã xong “Ghi chú 1”');
    expect(toast.items()[0].action!.label).toBe('Hoàn tác');
    toast.items()[0].action!.run();
    expect(writes[1]).toMatchObject({ id: '1', version: 1, done: false });
    writes[1].reply.next(note('1', { version: 2 }));
    expect(ids(store).sort()).toEqual(['1', '2']);
    expect([...store.unseen()]).toEqual(['2']);
  });

  it('offers Hoàn tác for each note ticked in a row', () => {
    const { store, toast } = ready();
    store.tick(note('2', { text: 'Gọi lại\n' + 'cho khách '.repeat(8) }));
    writes[0].reply.next(note('1', { version: 1 }));
    writes[1].reply.next(note('2', { version: 1 }));
    expect(toast.items().map((t) => t.text)).toEqual(['Đã xong “Gọi lại cho khách cho khách cho khách ch…”', 'Đã xong “Ghi chú 1”']);
    toast.items()[1].action!.run();
    expect(writes[2]).toMatchObject({ id: '1', version: 1, done: false });
  });

  it('sends one request for a double tick', () => {
    const { store } = ready();
    store.tick(note('1'));
    expect(writes).toHaveLength(1);
  });

  it('treats 404 on tick as done, without Hoàn tác', () => {
    const { store, toast, write } = ready();
    write.reply.error(failure(404, 'not_found'));
    expect(ids(store)).toEqual(['2']);
    expect(toast.message()).toBe('Đã xong “Ghi chú 1”');
    expect(toast.items()[0].action).toBeUndefined();
    expect(store.error()).toBe('');
  });

  it('brings the note back on a conflict and reads again', () => {
    const { store, write } = ready();
    write.reply.error(failure(409, 'version_conflict'));
    expect(ids(store)).toEqual(['1', '2']);
    expect(store.error()).toBe('Ghi chú vừa được sửa ở máy khác.');
    expect(reads).toHaveLength(2);
  });

  it('brings the note back on any other tick error, until the next write', () => {
    const { store, write } = ready();
    write.reply.error(failure(500));
    expect(ids(store)).toEqual(['1', '2']);
    expect(store.error()).toBe('Chưa xóa được ghi chú. Thử lại.');
    store.tick(note('1'));
    writes[1].reply.next(note('1', { version: 1 }));
    expect(store.error()).toBe('');
  });

  it.each([
    [failure(404, 'not_found'), 'Chưa hoàn tác được ghi chú.'],
    [failure(409, 'quick_note_limit'), 'Đã đủ 50 ghi chú. Xóa bớt rồi thử lại.'],
  ])('says so when Hoàn tác fails', (error, message) => {
    const { store, toast, write } = ready();
    write.reply.next(note('1', { version: 1 }));
    toast.items()[0].action!.run();
    writes[1].reply.error(error);
    expect(store.error()).toBe(message);
    expect(ids(store)).toEqual(['2']);
  });
});
