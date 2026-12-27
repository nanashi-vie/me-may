import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, output, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, Subject, switchMap, timer } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { CustomerApi } from '../customers/customer-api';
import { CustomerSummary } from '../customers/customer-models';
import { CHANNEL_LABELS } from '../orders/order-models';
import { QuickNoteApi } from './quick-note-api';
import { NOTE_MAX, NoteMention, QuickNote, QuickNoteWrite, Ttl, TTL_LABELS } from './quick-note-models';
import { channelOf, insertMention, mentionLabel, mentionQuery, splitMention } from './quick-note-text';
import { LIMIT_MESSAGE, QuickNotesStore } from './quick-notes-store';
import { Confirm, discard } from '../../../shared/confirm/confirm';

const TTLS: Ttl[] = [12, 24, 72, 168];
/** Where "@" starts and where the caret was when the word was typed. */
type Typed = { start: number; query: string; caret: number };

/** Writes a note. Typing "@" suggests customers; the chosen one is linked for as long as its tag stays in the words. */
@Component({
  selector: 'app-quick-note-dialog',
  templateUrl: './quick-note-dialog.html',
  styleUrl: './quick-note-dialog.scss',
  host: { '(window:focus)': 'findUser()' },
})
export class QuickNoteDialog {
  private readonly api = inject(QuickNoteApi);
  private readonly customers = inject(CustomerApi);
  private readonly store = inject(QuickNotesStore);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly confirm = inject(Confirm);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area');
  readonly closed = output<void>();

  readonly max = NOTE_MAX;
  readonly ttlLabels = TTL_LABELS;
  readonly text = signal('');
  readonly ttl = signal<Ttl | null>(24);
  readonly editing = signal<{ id: string; version: number } | null>(null);
  readonly choices = computed<(Ttl | null)[]>(() => (this.editing() ? [null, ...TTLS] : TTLS));
  readonly mention = signal<NoteMention | null>(null);
  /** Who the tag stands for, known right after picking. */
  readonly picked = signal<CustomerSummary | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  /** The session ended before the save; signing in again in another tab is enough to go on. */
  readonly signedOut = signal(false);
  /** The note as another device left it, shown before anything is saved over it. */
  readonly theirs = signal<QuickNote | null>(null);
  /** Counted the way the server does. */
  readonly length = computed(() => this.text().trim().normalize('NFC').length);

  readonly rows = signal<CustomerSummary[]>([]);
  readonly active = signal(0);
  readonly searching = signal(false);
  private typed: Typed | null = null;
  /** Longer words after a word without customers find nothing either. */
  private empty: Typed | null = null;
  /** The words as they were last saved, here or on another device. */
  private untouched = '';
  private shown = false;
  private readonly asks = new Subject<Typed | null>();

  constructor() {
    this.asks
      .pipe(
        switchMap((ask) => {
          if (!ask) return of(null);
          return timer(300).pipe(
            switchMap(() => this.customers.list({ q: ask.query, status: 'ACTIVE', page: 0, size: 6 })),
            map((page) => ({ ask, rows: page.items, failed: false })),
            catchError(() => of({ ask, rows: [] as CustomerSummary[], failed: true })),
          );
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((found) => {
        this.searching.set(false);
        this.rows.set(found?.rows ?? []);
        this.active.set(0);
        if (found && !found.failed && !found.rows.length) this.empty = found.ask;
      });
  }

  create() {
    this.start('', null, null, 24);
    this.show();
  }

  edit(note: QuickNote, focus: 'text' | 'ttl') {
    this.start(note.text, note.mention, { id: note.id, version: note.version }, null);
    this.show();
    // The words and the chosen time are drawn first.
    afterNextRender({ read: () => {
      const area = this.area().nativeElement;
      if (focus === 'ttl') this.dialog().nativeElement.querySelector<HTMLInputElement>('input:checked')?.focus();
      else area.setSelectionRange(note.text.length, note.text.length);
    } }, { injector: this.injector });
  }

  private start(text: string, mention: NoteMention | null, editing: { id: string; version: number } | null, ttl: Ttl | null) {
    this.text.set(text);
    this.untouched = text;
    this.mention.set(mention);
    this.picked.set(null);
    this.editing.set(editing);
    this.ttl.set(ttl);
    this.clearProblem();
    this.empty = null;
    this.closeSuggestions();
  }

  private clearProblem() {
    this.error.set('');
    this.signedOut.set(false);
    this.theirs.set(null);
  }

  private show() {
    this.shown = true;
    this.store.hold('dialog', true);
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) dialog.showModal();
    this.area().nativeElement.focus();
  }

  /** While a save is on its way the dialog waits for the answer. */
  close() {
    if (this.busy()) return;
    this.shown = false;
    this.closeSuggestions();
    this.dialog().nativeElement.close();
    this.store.hold('dialog', false);
    this.closed.emit();
  }

  async onCancel(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    if (this.changed() && !(await this.confirm.ask(discard('Chữ vừa viết trong ghi chú chưa được lưu.')))) return;
    this.close();
  }

  /** Chrome closes a dialog on a second Escape without asking the page. Unsaved words, or a save on its way, bring it back. */
  onClosed() {
    if (!this.shown || this.dialog().nativeElement.open) return;
    if (this.busy() || this.changed()) this.show();
    else this.close();
  }

  onBackdrop(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement && !this.changed()) this.close();
  }

  private changed() {
    return this.text() !== this.untouched;
  }

  /** Signing in happens in another tab; coming back here is the moment to look for the user again. */
  findUser() {
    if (!this.shown || this.auth.user()) return;
    this.auth.refresh().subscribe({
      next: (user) => user && this.signedOut.set(false),
      error: () => { /* The next save tells. */ },
    });
  }

  input(area: HTMLTextAreaElement) {
    this.text.set(area.value);
    if (this.mention() && !splitMention(area.value, this.mention()!.label).tag) this.unlink();
    const found = this.mention() ? null : mentionQuery(area.value, area.selectionStart);
    if (!found || (this.empty?.start === found.start && found.query.startsWith(this.empty.query))) return this.closeSuggestions();
    this.typed = { ...found, caret: area.selectionStart };
    this.searching.set(true);
    this.asks.next(this.typed);
  }

  key(event: KeyboardEvent) {
    // Enter that only finishes a composed word is not a command; Safari reports it with 229 alone.
    if (event.isComposing || event.keyCode === 229) return;
    const open = this.rows().length > 0;
    if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.active.update((i) => Math.min(this.rows().length - 1, Math.max(0, i + step)));
    } else if (event.key === 'Escape' && (open || this.searching())) {
      event.preventDefault();
      event.stopPropagation();
      this.closeSuggestions();
    } else if ((event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey) {
      // A list still on its way may hold the customer meant by this Enter.
      if (event.key === 'Enter' || (open && !this.searching())) event.preventDefault();
      if (this.searching()) return;
      if (open) this.pick(this.rows()[this.active()]);
      else if (event.key === 'Enter') this.save();
    }
  }

  closeSuggestions() {
    this.typed = null;
    this.asks.next(null);
  }

  channel(c: CustomerSummary) {
    const channel = channelOf(c);
    return channel && `${CHANNEL_LABELS[channel.type]} · ${channel.value}`;
  }

  pick(c: CustomerSummary) {
    if (!this.typed) return;
    const label = mentionLabel(c);
    const area = this.area().nativeElement;
    const next = insertMention(area.value, this.typed.start, this.typed.caret, label);
    this.text.set(next.text);
    area.value = next.text;
    area.setSelectionRange(next.caret, next.caret);
    this.mention.set({ customerId: c.id, label });
    this.picked.set(c);
    this.closeSuggestions();
  }

  save(event?: Event) {
    event?.preventDefault();
    // A list still on its way may hold the customer meant by the "@".
    if (this.busy() || this.searching() || this.length() > NOTE_MAX) return;
    const text = this.text().trim();
    if (!text) return this.error.set('Nhập nội dung ghi chú.');
    this.closeSuggestions();
    this.clearProblem();
    this.busy.set(true);
    this.send(text);
  }

  private send(text: string) {
    const ttl = this.ttl();
    const body: QuickNoteWrite = { text, mention: this.mention(), ...(ttl && { ttlHours: ttl }) };
    const note = this.editing();
    (note ? this.api.update(note.id, note.version, body) : this.api.create(body)).subscribe({
      next: (saved) => {
        this.store.saved(saved);
        this.findUser();
        this.busy.set(false);
        this.close();
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 409 && note) return this.compare(note, text);
        this.busy.set(false);
        if (error.status === 401) this.signedOut.set(true);
        else this.error.set(this.explain(error));
      },
    });
  }

  /** The version of the other device is taken over only together with its words, so nobody overwrites what they have not seen. */
  private compare(note: { id: string; version: number }, text: string) {
    const unread = () => {
      this.busy.set(false);
      this.error.set('Máy khác vừa sửa ghi chú này nhưng chưa tải được bản đó. Bấm Lưu để thử lại.');
    };
    this.store.latest(note.id).subscribe({
      next: (latest) => {
        if (latest?.version === note.version) return unread();
        if (latest) {
          this.store.markSeen(note.id);
          this.editing.set({ id: note.id, version: latest.version });
          // Only its time changed there, or both wrote the same: there is nothing to choose.
          if (latest.text === this.untouched || latest.text === text) return this.send(text);
          this.untouched = latest.text;
          this.theirs.set(latest);
        } else this.error.set(this.finished());
        this.busy.set(false);
      },
      error: unread,
    });
  }

  takeTheirs({ id, version, text, mention }: QuickNote) {
    this.start(text, mention, { id, version }, this.ttl());
    this.area().nativeElement.focus();
  }

  private finished() {
    this.editing.set(null);
    this.ttl.update((ttl) => ttl ?? 24);
    if (!this.mention()?.customerId) this.unlink();
    return 'Ghi chú đã hết hạn hoặc đã xong. Lưu lại để tạo mới.';
  }

  private explain({ status, error }: HttpErrorResponse): string {
    if (status === 409 && error?.error === 'quick_note_limit') return LIMIT_MESSAGE;
    if (status === 404 && this.editing()) return this.finished();
    const fields = (error?.fieldErrors ?? {}) as Record<string, string[]>;
    // The customer is gone: the words stay, and the next save sends them plain.
    if (fields['mention']) this.unlink();
    return Object.values(fields)[0]?.[0] ?? 'Chưa lưu được ghi chú. Thử lại.';
  }

  private unlink() {
    this.mention.set(null);
    this.picked.set(null);
  }
}
