import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, effect, ElementRef, inject, Injectable, input, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Pagination } from '../../../../shared/pagination/pagination';
import { Toast } from '../../../../shared/toast/toast';
import { BookApi } from '../book-api';
import { BookSummary, Page } from '../book.models';

const KEY = 'memay.book-queue.v1';

/** What this browser remembers about the queue column. */
@Injectable({ providedIn: 'root' })
export class BookQueuePrefs {
  /** Folded, so the form has the whole width. Only on wide screens; narrower ones have the list in a dialog. */
  readonly closed = signal(false);
  /** Saving goes on to the next book. */
  readonly next = signal(false);

  constructor() {
    try {
      const saved = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}');
      this.closed.set(saved?.closed === true);
      this.next.set(saved?.next === true);
    } catch { /* blocked or broken storage */ }
  }

  set(change: { closed?: boolean; next?: boolean }) {
    if (change.closed !== undefined) this.closed.set(change.closed);
    if (change.next !== undefined) this.next.set(change.next);
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify({ closed: this.closed(), next: this.next() }));
    } catch { /* blocked storage */ }
  }
}

/** The books still to publish or to complete, beside the form of one of them. */
@Component({
  selector: 'app-book-queue',
  imports: [NgTemplateOutlet, Pagination, ReactiveFormsModule, RouterLink],
  templateUrl: './book-queue.html',
  styleUrl: './book-queue.scss',
})
export class BookQueue {
  readonly bookId = input<string | null>(null);
  readonly disabled = input(false);
  readonly prefs = inject(BookQueuePrefs);
  readonly missing = signal(false);
  readonly list = signal<Page<BookSummary> | null>(null);
  readonly total = signal<number | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly search = new FormControl('', { nonNullable: true });
  /** The search the list on screen answers; typing alone changes nothing yet. */
  private q = '';
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly api = inject(BookApi);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly destroy = inject(DestroyRef);
  private sequence = 0;

  constructor() {
    effect(() => {
      this.bookId();
      untracked(() => this.refresh());
    });
  }

  /** The column where it fits, a dialog elsewhere. The width is the one in book-queue.scss. */
  show() {
    if (globalThis.matchMedia?.('(min-width: 76rem)').matches) this.prefs.set({ closed: false });
    else this.dialog().nativeElement.showModal();
  }
  fold() {
    if (this.dialog().nativeElement.open) this.dialog().nativeElement.close();
    else this.prefs.set({ closed: true });
  }

  choose(missing: boolean) {
    if (this.missing() === missing) return;
    this.missing.set(missing);
    this.list.set(null);
    this.total.set(null);
    this.refresh();
  }

  find() {
    this.q = this.search.value.trim();
    this.load();
  }

  /** Reads the page the open book is on, or the same page again when it is not in the list. */
  refresh() {
    this.load(this.list()?.page ?? 0, this.bookId());
  }

  load(page = 0, focusId?: string | null) {
    const sequence = ++this.sequence;
    const filter = this.filter(page);
    this.loading.set(true);
    this.failed.set(false);
    this.api.list({ ...filter, ...(focusId ? { focusId } : {}) }).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (list) => {
        if (sequence !== this.sequence) return;
        this.loading.set(false);
        this.list.set(list);
        if (!filter.q) this.total.set(list.totalElements);
      },
      error: () => {
        if (sequence !== this.sequence) return;
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  /** After a save: opens the book right after `current` in the list on screen, as it stood before the save. */
  async goNext(current: string) {
    let next: BookSummary | undefined;
    try {
      next = await this.after(current);
    } catch {
      this.toast.error('Đã lưu, nhưng chưa tải được cuốn tiếp theo.');
      return;
    }
    if (this.bookId() !== current) return;
    if (next) void this.router.navigate(['/admin/sach', next.id], { queryParamsHandling: 'preserve' });
    else {
      this.toast.show('Hàng chờ không còn cuốn nào phía sau.');
      this.refresh();
    }
  }

  private async after(current: string): Promise<BookSummary | undefined> {
    const list = this.list() ?? (await this.read(0));
    const at = list.items.findIndex((book) => book.id === current);
    if (at < list.items.length - 1) return list.items[at + 1];
    if (at < 0 || list.page + 1 >= list.totalPages) return undefined;
    // The last one on its page. If saving took it out of the list, the next page has moved up by one.
    const before = list.items[at - 1]?.id;
    const again = (await this.read(list.page)).items;
    const place = again.findIndex((book) => book.id === before);
    return (place < 0 ? undefined : again[place + 1]) ?? (await this.read(list.page + 1)).items[0];
  }

  private read(page: number) {
    return firstValueFrom(this.api.list(this.filter(page)));
  }
  private filter(page: number) {
    return { ...(this.missing() ? { missingOnly: true } : { unpublishedOnly: true }), q: this.q, page };
  }
}
