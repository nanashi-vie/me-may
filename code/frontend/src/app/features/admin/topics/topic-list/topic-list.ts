import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ElementRef, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../../core/auth/auth.service';
import { BookApi } from '../../books/book-api';
import { BookSummary } from '../../books/book.models';
import { BatchBooksResult, TopicApi, TopicDto } from '../topic-api';

export function slugifyVietnamese(raw: string): string {
  return raw
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '');
}

export function parseBookCodes(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of raw.split(/[\s,;]+/)) {
    const code = token.trim().toUpperCase();
    if (code && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

@Component({
  selector: 'app-topic-list',
  imports: [ReactiveFormsModule, FormsModule],
  templateUrl: './topic-list.html',
  styleUrl: './topic-list.scss',
})
export class TopicList implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(TopicApi);
  private readonly bookApi = inject(BookApi);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly items = signal<TopicDto[]>([]);
  readonly editing = signal<TopicDto | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly createUncertain = signal(false);
  private slugManual = false;

  readonly deleteTarget = signal<TopicDto | null>(null);
  readonly batchTopic = signal<TopicDto | null>(null);
  readonly batchAction = signal<'ADD' | 'REMOVE'>('ADD');
  readonly batchRawCodes = signal('');
  readonly batchParsedCodes = computed(() => parseBookCodes(this.batchRawCodes()));
  readonly batchBusy = signal(false);
  readonly batchError = signal('');
  readonly batchResult = signal<BatchBooksResult | null>(null);
  readonly bookSearchQuery = signal('');
  readonly bookSearchResults = signal<BookSummary[]>([]);
  readonly bookSearchBusy = signal(false);

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(120),
        Validators.pattern('[a-z0-9]+(-[a-z0-9]+)*'),
      ],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    coverBookCode: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(64)],
    }),
    sortOrder: new FormControl(0, {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.min(0),
        (c) => (Number.isSafeInteger(c.value) ? null : { integer: true }),
      ],
    }),
    active: new FormControl(true, { nonNullable: true }),
    featuredOnHome: new FormControl(false, { nonNullable: true }),
  });

  ngOnInit() {
    this.load();
  }

  load(forceRefresh = false) {
    (forceRefresh ? this.api.refresh() : this.api.list()).subscribe({
      next: (rows) => this.items.set(rows),
      error: () =>
        this.error.set('Chưa tải được danh sách chủ đề. Kiểm tra phiên đăng nhập và thử lại.'),
    });
  }

  onNameInput() {
    if (!this.editing() && !this.slugManual) {
      this.form.controls.slug.setValue(slugifyVietnamese(this.form.controls.name.value), {
        emitEvent: false,
      });
    }
  }

  onSlugInput() {
    this.slugManual = true;
  }

  edit(t: TopicDto) {
    if (this.busy() || !this.canLeave()) return;
    this.editing.set(t);
    this.slugManual = true;
    this.form.reset({
      name: t.name,
      slug: t.slug,
      description: t.description ?? '',
      coverBookCode: t.coverBookCode ?? '',
      sortOrder: t.sortOrder,
      active: t.active,
      featuredOnHome: t.featuredOnHome,
    });
    this.error.set('');
    this.notice.set('');
    this.createUncertain.set(false);
  }

  newTopic() {
    if (this.busy() || !this.canLeave()) return;
    this.editing.set(null);
    this.slugManual = false;
    this.form.reset({
      name: '',
      slug: '',
      description: '',
      coverBookCode: '',
      sortOrder: 0,
      active: true,
      featuredOnHome: false,
    });
    this.error.set('');
    this.notice.set('');
    this.createUncertain.set(false);
  }

  save() {
    if (this.busy() || this.auth.user()?.role !== 'OWNER' || this.createUncertain()) return;
    this.form.markAllAsTouched();
    this.error.set('');
    this.notice.set('');
    if (this.form.invalid || !this.form.controls.name.value.trim()) {
      this.error.set('Kiểm tra tên, đường dẫn, mô tả và thứ tự.');
      this.focusInvalid();
      return;
    }
    const v = this.form.getRawValue();
    const existing = this.editing();
    const payload = {
      name: v.name.trim(),
      slug: v.slug.trim().toLowerCase(),
      description: v.description.trim() || null,
      coverBookCode: v.coverBookCode.trim().toUpperCase() || null,
      sortOrder: v.sortOrder,
      active: v.active,
      featuredOnHome: v.featuredOnHome,
    };
    this.busy.set(true);
    (existing
      ? this.api.update(existing.id, { ...payload, version: existing.version })
      : this.api.create(payload)
    ).subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.editing.set(saved);
        this.slugManual = true;
        this.form.reset({
          name: saved.name,
          slug: saved.slug,
          description: saved.description ?? '',
          coverBookCode: saved.coverBookCode ?? '',
          sortOrder: saved.sortOrder,
          active: saved.active,
          featuredOnHome: saved.featuredOnHome,
        });
        if (this.batchTopic()?.id === saved.id) this.batchTopic.set(saved);
        this.notice.set('Đã lưu chủ đề.');
        this.load();
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        if (!existing && (e.status === 0 || e.status >= 500)) this.createUncertain.set(true);
        const msg = (e.error as { message?: string; error?: string; fieldErrors?: Record<string, string[]> } | undefined);
        const firstFieldMsg = msg?.fieldErrors
          ? Object.values(msg.fieldErrors).flat()[0]
          : undefined;
        this.error.set(
          firstFieldMsg
            ? firstFieldMsg
            : e.status === 409
              ? msg?.error === 'name_conflict'
                ? 'Tên chủ đề đã tồn tại.'
                : 'Chủ đề đã thay đổi hoặc đường dẫn bị trùng. Nội dung đang sửa được giữ nguyên.'
              : e.status === 401
                ? 'Phiên đã hết hạn. Đăng nhập lại ở tab khác rồi lưu; nội dung hiện tại được giữ nguyên.'
                : this.createUncertain()
                  ? 'Chưa rõ kết quả tạo. Kiểm tra danh sách ở tab khác trước khi tạo tiếp.'
                  : 'Chưa lưu được chủ đề. Kiểm tra dữ liệu và thử lại.',
        );
        this.focusInvalid();
      },
    });
  }

  askDelete(t: TopicDto, dialog: HTMLDialogElement) {
    if (this.busy() || this.auth.user()?.role !== 'OWNER') return;
    this.deleteTarget.set(t);
    this.error.set('');
    this.notice.set('');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  closeDeleteDialog(dialog: HTMLDialogElement) {
    this.deleteTarget.set(null);
    if (dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  confirmDelete(dialog: HTMLDialogElement) {
    const target = this.deleteTarget();
    if (!target || this.busy() || this.auth.user()?.role !== 'OWNER') return;
    this.busy.set(true);
    this.api.delete(target.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.closeDeleteDialog(dialog);
        if (this.editing()?.id === target.id) this.newTopic();
        if (this.batchTopic()?.id === target.id) this.batchTopic.set(null);
        this.notice.set(`Đã xóa chủ đề "${target.name}". Sách thuộc chủ đề vẫn được giữ nguyên.`);
        this.load();
      },
      error: () => {
        this.busy.set(false);
        this.closeDeleteDialog(dialog);
        this.error.set('Chưa xóa được chủ đề. Thử lại.');
      },
    });
  }

  openBatch(t: TopicDto) {
    if (this.auth.user()?.role !== 'OWNER') return;
    this.batchTopic.set(t);
    this.batchAction.set('ADD');
    this.batchRawCodes.set('');
    this.batchError.set('');
    this.batchResult.set(null);
    this.bookSearchQuery.set('');
    this.bookSearchResults.set([]);
  }

  closeBatch() {
    this.batchTopic.set(null);
    this.batchResult.set(null);
    this.batchError.set('');
  }

  searchBooksForBatch() {
    const q = this.bookSearchQuery().trim();
    if (!q || this.bookSearchBusy()) return;
    this.bookSearchBusy.set(true);
    this.bookApi.list({ q, size: 12 }).subscribe({
      next: (page) => {
        this.bookSearchBusy.set(false);
        this.bookSearchResults.set(page.items);
      },
      error: () => {
        this.bookSearchBusy.set(false);
      },
    });
  }

  appendCodeToBatch(bookCode: string) {
    const current = this.batchParsedCodes();
    if (current.includes(bookCode.toUpperCase())) return;
    const raw = this.batchRawCodes().trim();
    this.batchRawCodes.set(raw ? `${raw}\n${bookCode}` : bookCode);
  }

  submitBatch() {
    const topic = this.batchTopic();
    const codes = this.batchParsedCodes();
    if (!topic || this.batchBusy() || this.auth.user()?.role !== 'OWNER') return;
    if (codes.length === 0 || codes.length > 200) {
      this.batchError.set('Nhập từ 1 đến 200 mã sách mỗi lần.');
      return;
    }
    this.batchBusy.set(true);
    this.batchError.set('');
    this.batchResult.set(null);
    this.api.batchBooks(topic.id, { action: this.batchAction(), codes }).subscribe({
      next: (res) => {
        this.batchBusy.set(false);
        this.batchResult.set(res);
        this.load();
      },
      error: (e: HttpErrorResponse) => {
        this.batchBusy.set(false);
        const msg = (e.error as { fieldErrors?: Record<string, string[]>; message?: string } | undefined);
        const first = msg?.fieldErrors ? Object.values(msg.fieldErrors).flat()[0] : undefined;
        this.batchError.set(first || msg?.message || 'Chưa cập nhật được hàng loạt sách.');
      },
    });
  }

  private focusInvalid() {
    setTimeout(() => {
      const key = Object.entries(this.form.controls).find(([, c]) => c.invalid)?.[0];
      if (key)
        this.element.nativeElement
          .querySelector<HTMLElement>(`[formControlName="${key}"]`)
          ?.focus();
      else this.element.nativeElement.querySelector<HTMLElement>('[role="alert"]')?.focus();
    });
  }

  canLeave() {
    return !this.form.dirty || window.confirm('Thay đổi chủ đề chưa được lưu. Rời trang này?');
  }

  @HostListener('window:beforeunload', ['$event']) unload(event: BeforeUnloadEvent) {
    if (this.form.dirty) event.preventDefault();
  }
}
