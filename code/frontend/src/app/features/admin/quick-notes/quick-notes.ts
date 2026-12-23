import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, afterRenderEffect, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, input,
  linkedSignal, signal, untracked, viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { QuickNoteDialog } from './quick-note-dialog';
import { QuickNote } from './quick-note-models';
import { noteInitial, noteTone, remaining, splitMention } from './quick-note-text';
import { QuickNotesStore } from './quick-notes-store';

/** Two rows of five. */
const CIRCLES = 10;
const LEAVE_MS = 180;
const EDGE = 8;
const GAP = 12;

/**
 * One note, the list behind "+N", or every note beside the collapsed sidebar. `id` is the note of a bubble, or the
 * pressed row of a list. A pinned one stays until it is left on purpose.
 */
type Opened = { kind: 'note' | 'more' | 'all'; id: string | null; pinned: boolean };
/** `note` is missing once it is gone. */
type Circle = { id: string; note?: QuickNote };

@Component({
  selector: 'app-quick-notes',
  imports: [NgTemplateOutlet, RouterLink, QuickNoteDialog],
  templateUrl: './quick-notes.html',
  styleUrl: './quick-notes.scss',
  host: { '(document:pointerdown)': 'pressOutside($event)', '(document:keydown.escape)': 'escape()' },
})
export class QuickNotes {
  readonly store = inject(QuickNotesStore);
  private readonly user = inject(AuthService).user;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild(QuickNoteDialog);
  private readonly bubble = viewChild<ElementRef<HTMLElement>>('bubble');
  readonly rail = input(false);
  readonly owner = computed(() => this.user()?.role === 'OWNER');

  /** While something is open no circle moves: one that is gone leaves its place empty, and new ones come last. */
  readonly circles = linkedSignal<{ notes: QuickNote[]; held: boolean }, Circle[]>({
    source: () => ({ notes: this.store.notes(), held: this.store.held() }),
    computation: ({ notes, held }, before) => {
      const kept = held && before ? before.value.map(({ id }) => ({ id, note: notes.find((n) => n.id === id) })) : [];
      if (kept.length >= CIRCLES - 1) return kept;
      const all = [...kept, ...notes.filter((n) => !kept.some((c) => c.id === n.id)).map((note) => ({ id: note.id, note }))];
      return all.length > CIRCLES ? all.slice(0, CIRCLES - 1) : all;
    },
  }).asReadonly();
  readonly hidden = computed(() => this.store.notes().filter((n) => !this.circles().some((c) => c.id === n.id)));
  readonly hiddenUnseen = computed(() => this.hidden().some((n) => this.store.unseen().has(n.id)));

  readonly opened = signal<Opened | null>(null);
  /** The notes inside the bubble. */
  readonly rows = computed(() => {
    const opened = this.opened();
    if (!opened) return [];
    if (opened.kind === 'all') return this.store.notes();
    return opened.kind === 'more' ? this.hidden() : this.store.notes().filter((n) => n.id === opened.id);
  });
  readonly place = signal({ left: 0, top: 0, tail: 0, below: false });
  private anchorTop = 0;
  private leaving?: ReturnType<typeof setTimeout>;
  /** The note whose circle gets the focus back after the dialog. */
  private edited: string | null = null;

  constructor() {
    const document = inject(DOCUMENT);
    // Scrolling does not bubble. Only a scroll that moves the circle away from its bubble matters.
    const moved = () => {
      const anchor = this.opened() && this.anchor();
      if (anchor && Math.abs(anchor.getBoundingClientRect().top - this.anchorTop) > 1) this.close();
    };
    const options = { capture: true, passive: true };
    document.addEventListener('scroll', moved, options);
    document.defaultView?.addEventListener('resize', moved);
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.leaving);
      document.removeEventListener('scroll', moved, options);
      document.defaultView?.removeEventListener('resize', moved);
    });
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) this.close();
    });
    effect(() => {
      const opened = this.opened();
      if (opened && opened.kind !== 'all' && !this.rows().length) untracked(() => this.close());
    });
    // A pressed note is on screen with its new words, so another device cannot light it again.
    effect(() => {
      const opened = this.opened();
      if (opened?.pinned && opened.id && this.store.unseen().has(opened.id)) untracked(() => this.store.markSeen(opened.id!));
    });
    effect(() => {
      this.rail();
      untracked(() => this.close());
    });
    afterRenderEffect({
      read: () => {
        this.rows();
        this.opened();
        const bubble = this.bubble()?.nativeElement;
        if (bubble) untracked(() => this.position(bubble));
      },
    });
  }

  unseen(note: QuickNote) {
    return this.store.unseen().has(note.id);
  }
  initial = noteInitial;
  parts(note: QuickNote) {
    return splitMention(note.text, note.mention?.label);
  }
  left(note: QuickNote) {
    return remaining(Date.parse(note.expiresAt) - this.store.now());
  }
  toneClass(note: QuickNote) {
    const tone = noteTone(note);
    return tone === null ? '' : 'tone-' + tone;
  }
  /** Unseen: pink to violet for a tagged note, plain blue for the others. */
  ringClass(note: QuickNote) {
    return this.unseen(note) ? `unseen ring-${note.mention ? 'tagged' : 'plain'}` : '';
  }
  label(note: QuickNote) {
    return `${note.text}, ${this.left(note)}${this.unseen(note) ? ', chưa xem' : ''}`;
  }

  hover(note: QuickNote, event: PointerEvent) {
    if (event.pointerType !== 'mouse' || this.opened()?.pinned) return;
    this.open({ kind: 'note', id: note.id, pinned: false });
  }
  /** A short wait lets the mouse reach the bubble. */
  leave(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || this.opened()?.pinned !== false) return;
    clearTimeout(this.leaving);
    this.leaving = setTimeout(() => this.close(), LEAVE_MS);
  }
  stay() {
    clearTimeout(this.leaving);
  }

  /** Only a press counts as seen; skimming over the circles keeps the rings. */
  press(note: QuickNote) {
    const now = this.opened();
    if (now?.pinned && now.kind === 'note' && now.id === note.id) return this.close();
    this.store.markSeen(note.id);
    this.open({ kind: 'note', id: note.id, pinned: true });
    this.focusBubble();
  }
  pressList(kind: 'more' | 'all') {
    if (this.opened()?.kind === kind) return this.close();
    this.open({ kind, id: null, pinned: true });
    this.focusBubble();
  }
  pressRow(note: QuickNote) {
    this.store.markSeen(note.id);
    this.opened.update((now) => now && { ...now, id: note.id });
    this.focusBubble();
  }

  write(note?: QuickNote, focus: 'text' | 'ttl' = 'text') {
    this.close();
    this.edited = note?.id ?? null;
    if (note) this.dialog()?.edit(note, focus);
    else this.dialog()?.create();
  }
  written() {
    // Without a target the browser goes back to "Ghi chú +" by itself.
    const edited = this.edited;
    this.edited = null;
    this.focusLater(() => (edited && this.circle(edited)) || this.button(edited ? '.notes-rail, .note-more' : '.notes-rail'));
  }

  tick(note: QuickNote) {
    const pinned = this.opened()?.pinned;
    this.store.tick(note);
    // The pressed button goes away with its note.
    if (pinned) this.focusLater(() => this.bubble()?.nativeElement ?? this.button('.note-circle') ?? this.button('.notes-title'));
  }

  close() {
    clearTimeout(this.leaving);
    this.opened.set(null);
    this.store.hold('bubble', false);
  }

  pressOutside(event: Event) {
    if (this.opened() && !(event.target as Element).closest?.('.note-bubble, .note-flyout, .note-circle, .notes-rail')) this.close();
  }

  escape() {
    if (!this.opened()) return;
    const back = this.opened()!.pinned ? this.anchor() : null;
    this.close();
    back?.focus();
  }

  private open(next: Opened) {
    clearTimeout(this.leaving);
    this.opened.set(next);
    // Measured now, since a scroll may come before the bubble is drawn.
    this.anchorTop = this.anchor()?.getBoundingClientRect().top ?? 0;
    this.store.hold('bubble', true);
  }

  private circle(id: string) {
    return this.button(`[data-note="${id}"]`);
  }
  private button(selector: string) {
    return this.host.nativeElement.querySelector<HTMLElement>(selector);
  }
  private anchor() {
    const opened = this.opened()!;
    return opened.kind === 'note' ? this.circle(opened.id!) : this.button(opened.kind === 'more' ? '.note-more' : '.notes-rail');
  }

  private focusBubble() {
    this.focusLater(() => this.bubble()?.nativeElement);
  }
  /** Once the circles are drawn in their new order. */
  private focusLater(target: () => HTMLElement | null | undefined) {
    afterNextRender({ read: () => target()?.focus({ preventScroll: true }) }, { injector: this.injector });
  }

  /** Above the circle, or below when there is no room; beside the icon when collapsed. Always inside the window. */
  private position(bubble: HTMLElement) {
    const circle = this.anchor()?.getBoundingClientRect();
    if (!circle) return;
    const { offsetWidth: width, offsetHeight: height } = bubble;
    const middle = circle.left + circle.width / 2;
    const left = Math.max(EDGE, Math.min(middle - width / 2, window.innerWidth - EDGE - width));
    const above = circle.top - GAP - height;
    const beside = this.opened()?.kind === 'all';
    const below = !beside && above < EDGE;
    const lowest = window.innerHeight - EDGE - height;
    const top = beside || below ? Math.max(EDGE, Math.min(beside ? circle.top : circle.bottom + GAP, lowest)) : above;
    this.anchorTop = circle.top;
    const now = this.place();
    const next = { left, top, tail: middle - left, below };
    if (now.left !== left || now.top !== top || now.tail !== next.tail || now.below !== below) this.place.set(next);
  }
}
