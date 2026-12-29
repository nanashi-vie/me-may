import { DestroyRef, Signal, WritableSignal, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpEventType, HttpResponse } from '@angular/common/http';
import { Subscription, exhaustMap, filter, take, timeout, timer } from 'rxjs';
import { AdminHttp } from '../../core/auth/admin-http';
import { AuthService } from '../../core/auth/auth.service';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;
const NOT_SENT = 'Chưa tải được ảnh. Bấm Thử lại để tiếp tục.';
/** What the server says when it did not take a file, where trying again at once cannot help. */
const REFUSED: Record<string, string> = {
  local_media_unavailable: 'Dịch vụ ảnh trên máy chủ chưa sẵn sàng. Thử lại sau.',
  banner_recipe_unavailable: 'Dịch vụ ảnh trên máy chủ chưa sẵn sàng. Thử lại sau.',
  banner_draft_limit: 'Có quá nhiều ảnh đã tải mà chưa lưu. Xóa ảnh này, lưu các ảnh đã xong rồi thêm lại.',
};

export interface UploadStatus { id: string; status: string; previewUrl: string; errorCode?: string }

/** One photo of a list. A new upload has no id until ready; a replaced saved photo keeps its old id until the new one is ready. */
export interface PhotoRow {
  key: string;
  id: string | null;
  preview: string;
  pending: boolean;
  progress: number;
  error: string;
  file?: File;
  requestKey?: string;
  uploadId?: string;
  attempt: number;
}

export const savedPhoto = (id: string, preview: string): PhotoRow =>
  ({ key: crypto.randomUUID(), id, preview, pending: false, progress: 0, error: '', attempt: 0 });

export interface PhotoUploadOptions<R extends PhotoRow> {
  /** Where files go and where their state is read, under the admin API. */
  path: string;
  max: number;
  /** Said when the list is full. */
  full: string;
  /** Adds what a page keeps next to a new photo. */
  make(row: PhotoRow): R;
  /** A file that is not taken: wrong type, too large, or no room left. */
  problem(message: string): void;
  /** Photos were added, replaced, removed or moved. */
  changed(): void;
}

/**
 * The photo list of an admin page: upload, wait for the worker, retry, reorder.
 * Create it in an injection context; what is still running stops with the component.
 * The page decides who may call it.
 */
export class PhotoUploads<R extends PhotoRow = PhotoRow> {
  private readonly http = inject(AdminHttp);
  private readonly auth = inject(AuthService);
  private readonly jobs = new Map<R, Subscription>();
  readonly rows: WritableSignal<R[]> = signal<R[]>([]);
  readonly pending: Signal<boolean> = computed(() => this.rows().some((r) => r.pending));
  readonly hasFailed: Signal<boolean> = computed(() => this.rows().some((r) => !!r.error));

  constructor(private readonly options: PhotoUploadOptions<R>) {
    inject(DestroyRef).onDestroy(() => this.rows().forEach((r) => this.cancel(r)));
    // Answers of an ended session are dropped, so what waited for one must not wait on.
    let session = this.auth.epoch();
    effect(() => {
      if (this.auth.epoch() === session) return;
      session = this.auth.epoch();
      untracked(() => this.rows().filter((r) => r.pending).forEach((r) => {
        this.cancel(r);
        this.fail(r, NOT_SENT);
      }));
    });
  }

  reset(rows: R[]) {
    this.rows().forEach((r) => this.cancel(r));
    this.rows.set(rows);
  }

  add(files: File[]) {
    for (const file of files) {
      if (this.rows().length >= this.options.max) {
        this.options.problem(this.options.full);
        break;
      }
      const problem = this.check(file);
      if (problem) {
        this.options.problem(problem);
        continue;
      }
      const row = this.options.make({
        key: crypto.randomUUID(), id: null, preview: '', pending: false, progress: 0, error: '',
        file, requestKey: crypto.randomUUID(), attempt: 0,
      });
      this.rows.update((r) => [...r, row]);
      this.options.changed();
      this.send(row);
    }
  }

  replace(file: File | undefined, row: R) {
    if (!file) return;
    const problem = this.check(file);
    if (problem) return this.options.problem(problem);
    this.cancel(row);
    row.file = file;
    row.requestKey = crypto.randomUUID();
    row.uploadId = undefined;
    this.options.changed();
    this.send(row);
  }

  private check(file: File) {
    if (!TYPES.includes(file.type)) return `"${file.name}" không phải ảnh JPG, PNG hoặc WebP.`;
    if (file.size > MAX_BYTES) return `"${file.name}" lớn hơn 10 MiB.`;
    return '';
  }

  private valid(row: R, attempt: number, epoch: number) {
    return row.attempt === attempt && epoch === this.auth.epoch() && this.rows().includes(row);
  }
  private touch() { this.rows.update((r) => [...r]); }

  private send(row: R) {
    if (!row.file || !row.requestKey) return;
    row.pending = true;
    row.error = '';
    row.progress = 0;
    const attempt = ++row.attempt, epoch = this.auth.epoch();
    this.touch();
    const body = new FormData();
    body.append('file', row.file);
    body.append('requestKey', row.requestKey);
    this.jobs.set(row, this.http.upload<UploadStatus>(this.options.path, body)
      .pipe(timeout(180000))
      .subscribe({
        next: (event) => {
          if (!this.valid(row, attempt, epoch)) return;
          if (event.type === HttpEventType.UploadProgress && event.total) {
            row.progress = Math.round((event.loaded / event.total) * 100);
            this.touch();
          } else if (event instanceof HttpResponse && event.body) {
            row.uploadId = event.body.id;
            this.watch(row, attempt, epoch);
          }
        },
        error: (e) => {
          if (!this.valid(row, attempt, epoch)) return;
          this.fail(row, REFUSED[e.error?.error] ?? NOT_SENT);
        },
      }));
  }

  private watch(row: R, attempt: number, epoch: number) {
    this.jobs.set(row, timer(0, 1000).pipe(
      exhaustMap(() => this.http.get<UploadStatus>(this.options.path + '/' + row.uploadId)),
      filter((u) => ['READY', 'FAILED', 'CANCELLED'].includes(u.status)),
      take(1),
      timeout(180000),
    ).subscribe({
      next: (u) => {
        if (!this.valid(row, attempt, epoch)) return;
        if (u.status === 'READY') {
          row.id = u.id;
          row.preview = u.previewUrl;
          row.pending = false;
          row.file = undefined;
          row.uploadId = undefined;
          this.touch();
        } else {
          row.uploadId = undefined;
          row.requestKey = crypto.randomUUID();
          this.fail(row, 'Ảnh không xử lý được. Chọn ảnh JPG, PNG hoặc WebP tĩnh.');
        }
      },
      error: () => {
        if (this.valid(row, attempt, epoch)) this.fail(row, 'Chưa nhận được kết quả xử lý. Bấm Thử lại.');
      },
    }));
  }

  private fail(row: R, message: string) {
    row.pending = false;
    row.error = message;
    this.touch();
  }
  private cancel(row: R) {
    row.attempt++;
    this.jobs.get(row)?.unsubscribe();
    this.jobs.delete(row);
  }

  retry(row: R) {
    if (row.pending) return;
    this.cancel(row);
    if (row.uploadId) {
      row.pending = true;
      row.error = '';
      this.watch(row, row.attempt, this.auth.epoch());
      this.touch();
    } else this.send(row);
  }
  /** A replacement that failed of a photo that has one: drops the new file and keeps the photo as it was. */
  replaced(row: R) { return !!row.id && !!row.file; }
  keepOld(row: R) {
    if (row.pending || !this.replaced(row)) return;
    this.cancel(row);
    row.file = undefined;
    row.requestKey = undefined;
    row.uploadId = undefined;
    row.error = '';
    this.touch();
  }
  remove(row: R) {
    this.cancel(row);
    this.rows.update((r) => r.filter((x) => x !== row));
    this.options.changed();
  }
  moveTo(from: number, to: number) {
    const rows = [...this.rows()];
    if (from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) return;
    rows.splice(to, 0, ...rows.splice(from, 1));
    this.rows.set(rows);
    this.options.changed();
  }
}
