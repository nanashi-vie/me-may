import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { HttpEventType, HttpResponse } from '@angular/common/http';
import { Subscription, exhaustMap, filter, take, timeout, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AdminHttp } from '../../../../core/auth/admin-http';
import { AuthService } from '../../../../core/auth/auth.service';
import { ComboImage, MAX_IMAGES, UploadStatus } from '../combo-model';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;

export interface ImageRow {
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

/** Combo photos: upload, wait for the worker, reorder. Same job flow as the home banner. */
@Component({
  selector: 'app-combo-images',
  templateUrl: './combo-images.html',
  styleUrl: './combo-images.scss',
})
export class ComboImages {
  private readonly http = inject(AdminHttp);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  readonly initial = input<ComboImage[]>([]);
  readonly readOnly = input(false);
  readonly changed = output<void>();
  readonly max = MAX_IMAGES;
  readonly rows = signal<ImageRow[]>([]);
  readonly error = signal('');
  readonly dragging = signal<ImageRow | null>(null);
  readonly pending = computed(() => this.rows().some((r) => r.pending));
  readonly hasFailed = computed(() => this.rows().some((r) => !!r.error));
  /** Photos in order. A new upload has no id until ready; a replaced saved photo keeps its old id until the new one is ready. */
  readonly ids = computed(() => this.rows().filter((r) => r.id).map((r) => r.id as string));
  readonly locked = computed(() => this.readOnly() || this.auth.user()?.role !== 'OWNER');
  private readonly jobs = new Map<ImageRow, Subscription>();

  constructor() {
    effect(() => {
      const images = this.initial();
      untracked(() => {
        for (const row of this.rows()) this.cancel(row);
        this.rows.set(images.map((i) => ({
          key: crypto.randomUUID(), id: i.id, preview: i.url, pending: false, progress: 0, error: '', attempt: 0,
        })));
      });
    });
    this.destroy.onDestroy(() => this.rows().forEach((r) => this.cancel(r)));
  }

  onFiles(event: Event, row?: ImageRow) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (row) this.replaceFile(files[0], row);
    else this.addFiles(files);
  }

  addFiles(files: File[]) {
    if (this.locked()) return;
    this.error.set('');
    for (const file of files) {
      if (this.rows().length >= MAX_IMAGES) {
        this.error.set(`Tối đa ${MAX_IMAGES} ảnh cho một combo.`);
        break;
      }
      const problem = this.check(file);
      if (problem) {
        this.error.set(problem);
        continue;
      }
      const row: ImageRow = {
        key: crypto.randomUUID(), id: null, preview: '', pending: false, progress: 0, error: '',
        file, requestKey: crypto.randomUUID(), attempt: 0,
      };
      this.rows.update((r) => [...r, row]);
      this.changed.emit();
      this.send(row);
    }
  }

  replaceFile(file: File | undefined, row: ImageRow) {
    if (!file || this.locked()) return;
    const problem = this.check(file);
    if (problem) return this.error.set(problem);
    this.error.set('');
    this.cancel(row);
    row.file = file;
    row.requestKey = crypto.randomUUID();
    row.uploadId = undefined;
    this.changed.emit();
    this.send(row);
  }

  private check(file: File) {
    if (!TYPES.includes(file.type)) return `"${file.name}" không phải ảnh JPG, PNG hoặc WebP.`;
    if (file.size > MAX_BYTES) return `"${file.name}" lớn hơn 10 MiB.`;
    return '';
  }

  private valid(row: ImageRow, attempt: number, epoch: number) {
    return row.attempt === attempt && epoch === this.auth.epoch() && this.rows().includes(row);
  }
  private touch() { this.rows.update((r) => [...r]); }

  private send(row: ImageRow) {
    if (!row.file || !row.requestKey) return;
    row.pending = true;
    row.error = '';
    row.progress = 0;
    const attempt = ++row.attempt, epoch = this.auth.epoch();
    this.touch();
    const body = new FormData();
    body.append('file', row.file);
    body.append('requestKey', row.requestKey);
    this.jobs.set(row, this.http.upload<UploadStatus>('/combos/uploads', body)
      .pipe(timeout(180000), takeUntilDestroyed(this.destroy))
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
          const code = e.status === 503 ? e.error?.error : '';
          this.fail(row, code === 'local_media_unavailable' || code === 'banner_recipe_unavailable'
            ? 'Dịch vụ ảnh trên máy chủ chưa sẵn sàng. Thử lại sau.'
            : 'Chưa tải được ảnh. Bấm Thử lại để tiếp tục.');
        },
      }));
  }

  private watch(row: ImageRow, attempt: number, epoch: number) {
    this.jobs.set(row, timer(0, 1000).pipe(
      exhaustMap(() => this.http.get<UploadStatus>('/combos/uploads/' + row.uploadId)),
      filter((u) => ['READY', 'FAILED', 'CANCELLED'].includes(u.status)),
      take(1),
      timeout(180000),
      takeUntilDestroyed(this.destroy),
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

  private fail(row: ImageRow, message: string) {
    row.pending = false;
    row.error = message;
    this.touch();
  }
  private cancel(row: ImageRow) {
    row.attempt++;
    this.jobs.get(row)?.unsubscribe();
    this.jobs.delete(row);
  }

  retry(row: ImageRow) {
    if (row.pending || this.locked()) return;
    this.cancel(row);
    if (row.uploadId) {
      row.pending = true;
      row.error = '';
      this.watch(row, row.attempt, this.auth.epoch());
      this.touch();
    } else this.send(row);
  }
  /** A replacement that failed of a photo that has one: drops the new file and keeps the photo as it was. */
  replaced(row: ImageRow) { return !!row.id && !!row.file; }
  keepOld(row: ImageRow) {
    if (row.pending || this.locked() || !this.replaced(row)) return;
    this.cancel(row);
    row.file = undefined;
    row.requestKey = undefined;
    row.uploadId = undefined;
    row.error = '';
    this.touch();
  }
  remove(row: ImageRow) {
    if (this.locked()) return;
    this.cancel(row);
    this.rows.update((r) => r.filter((x) => x !== row));
    this.changed.emit();
  }
  makeCover(row: ImageRow) {
    const i = this.rows().indexOf(row);
    if (i > 0) this.moveTo(i, 0);
  }
  move(i: number, delta: number) { this.moveTo(i, i + delta); }
  private moveTo(from: number, to: number) {
    const rows = [...this.rows()];
    if (this.locked() || from === to || to < 0 || to >= rows.length) return;
    rows.splice(to, 0, ...rows.splice(from, 1));
    this.rows.set(rows);
    this.changed.emit();
  }
  dragStart(row: ImageRow, event: DragEvent) {
    if (this.locked()) return;
    this.dragging.set(row);
    event.dataTransfer?.setData('text/plain', row.key);
  }
  dragOver(event: DragEvent) { if (this.dragging()) event.preventDefault(); }
  drop(target: ImageRow, event: DragEvent) {
    event.preventDefault();
    const source = this.dragging();
    this.dragging.set(null);
    if (source && source !== target) this.moveTo(this.rows().indexOf(source), this.rows().indexOf(target));
  }
}
