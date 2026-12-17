import { CoverThumb } from '../../../../shared/cover-thumb/cover-thumb';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BookApi } from '../../books/book-api';
import {
  AVAILABILITY_LABELS,
  formatAdminPriceRange,
  PUBLICATION_LABELS,
} from '../../books/book-copy';
import { BookPage, BookSummary } from '../../books/book.models';
import { BatchBooksResult, parseBookCodes, TopicApi, TopicDto } from '../topic-api';

@Component({
  selector: 'app-topic-books-dialog',
  imports: [CoverThumb, FormsModule],
  templateUrl: './topic-books-dialog.html',
  styleUrl: './topic-books-dialog.scss',
})
export class TopicBooksDialog {
  private readonly topicApi = inject(TopicApi);
  private readonly bookApi = inject(BookApi);
  readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  readonly changed = output<TopicDto | void>();

  readonly topic = signal<TopicDto | null>(null);
  readonly booksPage = signal<BookPage | null>(null);
  readonly memberPage = signal(0);
  readonly memberQuery = signal('');
  readonly membersLoading = signal(false);

  readonly searchQuery = signal('');
  readonly searchResults = signal<BookSummary[]>([]);
  readonly searchBusy = signal(false);

  readonly bulkOpen = signal(false);
  readonly batchRawCodes = signal('');
  readonly batchParsedCodes = computed(() => parseBookCodes(this.batchRawCodes()));
  readonly batchResult = signal<BatchBooksResult | null>(null);

  readonly selectedCodes = signal<string[]>([]);
  readonly justAddedCodes = signal<string[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly pubLabels = PUBLICATION_LABELS;
  readonly availLabels = AVAILABILITY_LABELS;

  readonly memberCodeSet = computed(() => {
    const set = new Set(this.justAddedCodes());
    for (const item of this.booksPage()?.items ?? []) {
      set.add(item.bookCode.toUpperCase());
    }
    return set;
  });

  readonly allPageSelected = computed(() => {
    const items = this.booksPage()?.items ?? [];
    if (!items.length) return false;
    const selected = new Set(this.selectedCodes());
    return items.every((b) => selected.has(b.bookCode));
  });

  open(t: TopicDto) {
    this.topic.set(t);
    this.memberPage.set(0);
    this.memberQuery.set('');
    this.searchQuery.set('');
    this.searchResults.set([]);
    this.bulkOpen.set(false);
    this.batchRawCodes.set('');
    this.batchResult.set(null);
    this.selectedCodes.set([]);
    this.justAddedCodes.set([]);
    this.error.set('');
    this.notice.set('');
    this.booksPage.set(null);

    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    this.loadMembers(0);
  }

  close() {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) {
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
    this.topic.set(null);
  }

  onNativeClose() {
    this.topic.set(null);
  }

  loadMembers(page = this.memberPage()) {
    const t = this.topic();
    if (!t) return;
    this.memberPage.set(page);
    this.membersLoading.set(true);
    const q = this.memberQuery().trim();
    this.bookApi
      .list({ topic: t.id, ...(q ? { q } : {}), page, size: 20 })
      .subscribe({
        next: (res) => {
          this.membersLoading.set(false);
          if (page > 0 && res.items.length === 0 && res.totalElements > 0) {
            this.loadMembers(page - 1);
            return;
          }
          this.booksPage.set(res);
          const valid = new Set(res.items.map((b) => b.bookCode));
          this.selectedCodes.update((prev) => prev.filter((c) => valid.has(c)));
        },
        error: () => {
          this.membersLoading.set(false);
          this.error.set('Chưa tải được danh sách sách thuộc chủ đề.');
        },
      });
  }

  searchBooks() {
    const q = this.searchQuery().trim();
    if (!q || this.searchBusy()) return;
    this.searchBusy.set(true);
    this.error.set('');
    this.bookApi.list({ q, size: 12 }).subscribe({
      next: (res) => {
        this.searchBusy.set(false);
        this.searchResults.set(res.items);
      },
      error: () => {
        this.searchBusy.set(false);
        this.error.set('Chưa tìm được sách. Thử lại.');
      },
    });
  }

  isInTopic(bookCode: string): boolean {
    return this.memberCodeSet().has(bookCode.toUpperCase());
  }

  addOne(book: BookSummary) {
    const t = this.topic();
    if (!t || this.busy()) return;
    this.applyBatch('ADD', [book.bookCode], `Đã thêm ${book.bookCode} vào chủ đề.`);
  }

  submitBulkAdd() {
    const t = this.topic();
    const codes = this.batchParsedCodes();
    if (!t || this.busy()) return;
    if (codes.length === 0 || codes.length > 200) {
      this.error.set('Nhập từ 1 đến 200 mã sách mỗi lần.');
      return;
    }
    this.applyBatch('ADD', codes, '');
  }

  removeOne(book: BookSummary) {
    const t = this.topic();
    if (!t || this.busy()) return;
    this.applyBatch(
      'REMOVE',
      [book.bookCode],
      `Đã gỡ ${book.bookCode} khỏi chủ đề (sách vẫn giữ nguyên).`,
    );
  }

  removeSelected() {
    const codes = this.selectedCodes();
    if (!codes.length || this.busy()) return;
    this.applyBatch(
      'REMOVE',
      codes,
      `Đã gỡ ${codes.length} sách khỏi chủ đề (sách vẫn giữ nguyên).`,
    );
  }

  private applyBatch(action: 'ADD' | 'REMOVE', codes: string[], successMessage: string) {
    const t = this.topic();
    if (!t) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.batchResult.set(null);
    this.topicApi.batchBooks(t.id, { action, codes }).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (action === 'ADD') {
          const upper = codes.map((c) => c.toUpperCase());
          this.justAddedCodes.update((prev) => Array.from(new Set([...prev, ...upper])));
          if (codes.length > 1) this.batchResult.set(res);
          if (successMessage) {
            this.notice.set(
              res.updatedCount > 0 ? successMessage : `${codes[0]} đã có trong chủ đề.`,
            );
          } else {
            this.notice.set(`Đã thêm ${res.updatedCount} sách vào chủ đề.`);
          }
        } else {
          const removedSet = new Set(codes.map((c) => c.toUpperCase()));
          this.justAddedCodes.update((prev) => prev.filter((c) => !removedSet.has(c)));
          this.selectedCodes.update((prev) => prev.filter((c) => !removedSet.has(c.toUpperCase())));
          if (successMessage) this.notice.set(successMessage);
        }
        this.loadMembers();
        this.changed.emit();
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        const msg = e.error as { fieldErrors?: Record<string, string[]>; message?: string } | undefined;
        const first = msg?.fieldErrors ? Object.values(msg.fieldErrors).flat()[0] : undefined;
        this.error.set(first || msg?.message || 'Chưa cập nhật được danh sách sách.');
      },
    });
  }

  setCover(book: BookSummary) {
    this.updateCover(book.bookCode, `Đã chọn ${book.bookCode} làm ảnh bìa chủ đề.`);
  }

  clearCover() {
    this.updateCover(null, 'Đã bỏ chọn ảnh bìa riêng; hệ thống sẽ tự chọn bìa từ sách.');
  }

  private updateCover(coverBookCode: string | null, successMsg: string) {
    const t = this.topic();
    if (!t || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.topicApi
      .update(t.id, {
        name: t.name,
        slug: t.slug,
        description: t.description,
        coverBookCode,
        active: t.active,
        featuredOnHome: t.featuredOnHome,
        version: t.version,
      })
      .subscribe({
        next: (saved) => {
          this.busy.set(false);
          this.topic.set(saved);
          this.notice.set(successMsg);
          this.changed.emit(saved);
        },
        error: (e: HttpErrorResponse) => {
          this.busy.set(false);
          this.error.set(
            e.status === 409
              ? 'Chủ đề vừa thay đổi ở phiên khác. Đóng mở lại để tải bản mới.'
              : 'Chưa cập nhật được ảnh bìa chủ đề.',
          );
        },
      });
  }

  isSelected(bookCode: string): boolean {
    return this.selectedCodes().includes(bookCode);
  }

  toggleSelect(bookCode: string) {
    this.selectedCodes.update((prev) =>
      prev.includes(bookCode) ? prev.filter((c) => c !== bookCode) : [...prev, bookCode],
    );
  }

  toggleAllOnPage() {
    const items = this.booksPage()?.items ?? [];
    if (!items.length) return;
    if (this.allPageSelected()) {
      const onPage = new Set(items.map((b) => b.bookCode));
      this.selectedCodes.update((prev) => prev.filter((c) => !onPage.has(c)));
    } else {
      const merged = new Set(this.selectedCodes());
      for (const b of items) merged.add(b.bookCode);
      this.selectedCodes.set(Array.from(merged));
    }
  }

  priceLabel(book: BookSummary): string {
    return formatAdminPriceRange(book.priceMinVnd, book.priceMaxVnd);
  }

  publicationLabel(status: BookSummary['publication']): string {
    return this.pubLabels[status] ?? status;
  }

  availabilityLabel(avail: BookSummary['availability']): string {
    return this.availLabels[avail] ?? avail;
  }
}
