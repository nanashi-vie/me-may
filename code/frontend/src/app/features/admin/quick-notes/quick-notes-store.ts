import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { map, Observable, Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { Toast } from '../../../shared/toast/toast';
import { QuickNoteApi } from './quick-note-api';
import { QuickNote, QuickNoteList } from './quick-note-models';

const SEEN_KEY = 'memay.admin-quick-notes.v1';
const POLL_MS = 60_000;
/** Each read renews the server session, so reads must stop when nobody is at the computer. */
const IDLE_MS = 10 * 60_000;
const RECENT_MS = 10_000;
const ACTIVITY = ['pointerdown', 'keydown', 'wheel'];

export const LIMIT_MESSAGE = 'Đã đủ 50 ghi chú. Xóa bớt rồi thử lại.';
export type NoteHolder = 'bubble' | 'dialog';

/** Names the note, since several of these may stand together, each with its own "Hoàn tác". */
function doneMessage(note: QuickNote) {
  const words = [...note.text.replace(/\s+/g, ' ')];
  return `Đã xong “${words.length > 40 ? words.slice(0, 40).join('').trimEnd() + '…' : words.join('')}”`;
}

/** Provided by AdminLayout, so reading starts and stops with the layout. */
@Injectable()
export class QuickNotesStore {
  private readonly api = inject(QuickNoteApi);
  private readonly toast = inject(Toast);
  private readonly document = inject(DOCUMENT);
  private readonly user = inject(AuthService).user;
  private readonly signedIn = computed(() => !!this.user());

  private readonly items = signal<QuickNote[]>([]);
  private readonly order = signal<string[]>([]);
  private readonly ticking = signal<ReadonlySet<string>>(new Set());
  private readonly holders = signal<ReadonlySet<NoteHolder>>(new Set());
  private readonly seen = signal<Record<string, string>>({});
  private readonly failure = signal('');
  private readonly clock = signal(Date.now());
  /** Server time minus the time of this computer. */
  private offset = 0;

  private read?: Subscription;
  private lastRead = -Infinity;
  /** The server no longer knows this session. The next read that is asked for tries again. */
  private signedOut = false;
  private lastActivity = Date.now();
  /** Changes whenever a write starts or ends; a read that saw it change is out of date. */
  private revision = 0;

  readonly now = this.clock.asReadonly();
  readonly error = this.failure.asReadonly();
  readonly held = computed(() => this.holders().size > 0);
  /** The dialog is open, and stays so even when the session ends: its words are not saved yet. */
  readonly writing = computed(() => this.holders().has('dialog'));
  readonly notes = computed(() => {
    const byId = new Map(this.items().map((n) => [n.id, n]));
    return this.order()
      .map((id) => byId.get(id))
      .filter((n): n is QuickNote => !!n && !this.ticking().has(n.id) && Date.parse(n.expiresAt) > this.clock());
  });
  readonly unseen = computed<ReadonlySet<string>>(
    () => new Set(this.notes().filter((n) => this.isUnseen(n)).map((n) => n.id)),
  );

  constructor() {
    const timer = setInterval(() => this.beat(), POLL_MS);
    const active = () => this.onActivity();
    const shown = () => {
      if (this.document.visibilityState === 'visible') this.onReturn();
    };
    const options = { capture: true, passive: true };
    for (const type of ACTIVITY) this.document.addEventListener(type, active, options);
    this.document.addEventListener('visibilitychange', shown);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      this.read?.unsubscribe();
      for (const type of ACTIVITY) this.document.removeEventListener(type, active, options);
      this.document.removeEventListener('visibilitychange', shown);
    });
    effect(() => {
      if (this.signedIn()) untracked(() => this.load());
    });
  }

  /** While something is open the circles keep their places. */
  hold(source: NoteHolder, on: boolean) {
    if (this.holders().has(source) === on) return;
    this.holders.update((set) => (on ? new Set([...set, source]) : new Set([...set].filter((s) => s !== source))));
  }

  /** Reads now, replacing a read still on its way. */
  load() {
    // A read during a write would be dropped anyway; the next beat follows.
    if (!this.signedIn() || this.ticking().size) return;
    this.read?.unsubscribe();
    this.lastRead = Date.now();
    this.signedOut = false;
    const revision = this.revision;
    this.read = this.api.list().subscribe({
      next: (list) => {
        if (revision === this.revision) this.apply(list);
      },
      // The outage banner already tells; the old notes stay until the next beat.
      error: (error: HttpErrorResponse) => (this.signedOut = error.status === 401),
    });
  }

  /** One note as the server has it now; null once it is done or its time ran out. */
  latest(id: string): Observable<QuickNote | null> {
    this.read?.unsubscribe();
    this.lastRead = Date.now();
    const revision = this.revision;
    return this.api.list().pipe(
      map((list) => {
        if (revision === this.revision) this.apply(list);
        return list.items.find((n) => n.id === id) ?? null;
      }),
    );
  }

  markSeen(id: string) {
    const note = this.items().find((n) => n.id === id);
    if (note) this.keepSeen({ ...this.storedSeen(), [id]: note.contentUpdatedAt });
  }

  /**
   * After the dialog created or changed a note here, or Hoàn tác brought one back. A new one stays unseen, as on every
   * other device; the others were just read here.
   */
  saved(note: QuickNote, seen = this.items().some((n) => n.id === note.id)) {
    this.revision++;
    this.failure.set('');
    this.clock.set(Date.now() + this.offset);
    this.items.update((items) => [...items.filter((n) => n.id !== note.id), note]);
    if (seen) this.markSeen(note.id);
    this.arrange(this.holders().has('bubble'));
  }

  tick(note: QuickNote) {
    if (this.ticking().has(note.id)) return;
    this.failure.set('');
    this.revision++;
    this.ticking.update((set) => new Set([...set, note.id]));
    const settle = (gone: boolean) => {
      this.revision++;
      if (gone) this.items.update((items) => items.filter((n) => n.id !== note.id));
      this.ticking.update((set) => new Set([...set].filter((id) => id !== note.id)));
    };
    this.api.setDone(note.id, note.version, true).subscribe({
      next: (done) => {
        settle(true);
        this.toast.show(doneMessage(note), { label: 'Hoàn tác', run: () => this.undo(done) });
      },
      error: (error: HttpErrorResponse) => {
        // Not there any more: another device ticked it, or its time ran out.
        settle(error.status === 404);
        if (error.status === 404) this.toast.show(doneMessage(note));
        else if (error.status === 409) {
          this.failure.set('Ghi chú vừa được sửa ở máy khác.');
          this.load();
        } else this.failure.set('Chưa xóa được ghi chú. Thử lại.');
      },
    });
  }

  private undo(note: QuickNote) {
    this.failure.set('');
    this.revision++;
    this.api.setDone(note.id, note.version, false).subscribe({
      next: (back) => this.saved(back, true),
      error: (error: HttpErrorResponse) =>
        this.failure.set(error.error?.error === 'quick_note_limit' ? LIMIT_MESSAGE : 'Chưa hoàn tác được ghi chú.'),
    });
  }

  private beat() {
    this.clock.set(Date.now() + this.offset);
    const reading = this.read && !this.read.closed;
    if (!reading && !this.signedOut && this.document.visibilityState === 'visible' && Date.now() - this.lastActivity < IDLE_MS) this.load();
  }

  private onActivity() {
    if (Date.now() - this.lastActivity >= IDLE_MS) this.onReturn();
    this.lastActivity = Date.now();
  }

  private onReturn() {
    this.clock.set(Date.now() + this.offset);
    if (Date.now() - this.lastRead > RECENT_MS) this.load();
  }

  private apply({ serverTime, items }: QuickNoteList) {
    this.offset = Date.parse(serverTime) - Date.now();
    this.clock.set(Date.now() + this.offset);
    this.items.set(items);
    const live = new Set(items.map((n) => n.id));
    this.keepSeen(Object.fromEntries(Object.entries(this.storedSeen()).filter(([id]) => live.has(id))));
    this.arrange(this.held());
  }

  private isUnseen(n: QuickNote) {
    return this.seen()[n.id] !== n.contentUpdatedAt;
  }

  /** Two groups like the two rings: tagged notes, then the others. */
  private arrange(keepPlaces: boolean) {
    const sorted = [...this.items()]
      .sort(
        (a, b) =>
          Number(!!b.mention) - Number(!!a.mention) ||
          Number(this.isUnseen(b)) - Number(this.isUnseen(a)) ||
          Date.parse(b.contentUpdatedAt) - Date.parse(a.contentUpdatedAt) ||
          Number(b.id) - Number(a.id),
      )
      .map((n) => n.id);
    const kept = keepPlaces ? this.order().filter((id) => sorted.includes(id)) : [];
    this.order.set([...kept, ...sorted.filter((id) => !kept.includes(id))]);
  }

  /** Read again each time: another tab of this browser may have written. Blocked storage leaves this tab's own copy. */
  private storedSeen(): Record<string, string> {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, string>) : {};
    } catch {
      return this.seen();
    }
  }

  private keepSeen(seen: Record<string, string>) {
    this.seen.set(seen);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    } catch {
      /* storage may be blocked */
    }
  }
}
