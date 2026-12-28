import { Component, computed, effect, ElementRef, HostListener, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Toast } from '../../../../shared/toast/toast';
import { BookUploadQueue, UploadItem } from '../book-upload-queue';
import { DriveBatch } from '../drive-batch';
import { MEDIA_ROLES, MEDIA_LABELS } from '../book-copy';
@Component({
  selector: 'app-book-media-panel',
  providers: [DriveBatch],
  templateUrl: './book-media-panel.html',
  styleUrl: './book-media-panel.scss',
})
export class BookMediaPanel {
  readonly photos = inject(BookUploadQueue);
  readonly drive = inject(DriveBatch);
  readonly disabled = input(false);
  readonly readonly = input(false);
  /** Publishing was tried without a cover or back photo. */
  readonly lacking = input(false);
  readonly writeLocked = computed(() => this.disabled() || this.photos.attaching());
  readonly driveTotal = computed(() => this.drive.view()?.items?.length ?? 0);
  readonly driveCompleted = computed(() => {
    const batch = this.drive.view();
    return batch?.state === 'CONFIRMED' ? batch.selections.length
      : batch?.items?.filter(item => ['READY','FAILED','CANCELLED'].includes(item.state)).length ?? 0;
  });
  readonly roles = MEDIA_ROLES;
  readonly labels = MEDIA_LABELS;
  readonly viewer = viewChild<ElementRef<HTMLDialogElement>>('viewer');
  /** The photo in the dialog. */
  readonly openId = signal<string | null>(null);
  readonly current = computed(() => this.photos.rows().find(row => row.id === this.openId()) ?? null);
  readonly viewerFailed = signal(false);
  readonly viewerLoaded = signal(false);
  readonly failedPreviews = signal<Record<string,boolean>>({});
  private readonly retries = signal(0);
  readonly dragging = signal(false);
  private dragDepth = 0;
  private readonly toast = inject(Toast);
  /** Photos whose failure was told already. */
  private told = new Set<string>();
  readonly sourceInputs = signal<Partial<Record<string, string>>>({});
  readonly batchInput = signal('');
  readonly sourceTargets = computed(() => this.photos.sorted()
    .filter(row => row.provider === 'LOCAL' && row.state === 'READY' && row.mediaId));
  readonly acceptedImages = computed(() => this.photos.capability()?.formats.join(',') || 'image/jpeg,image/png,image/webp');

  constructor() {
    effect(() => {
      const failed = this.photos.rows().filter(row => row.state === 'error');
      const fresh = failed.filter(row => !this.told.has(row.id));
      this.told = new Set(failed.map(row => row.id));
      if (fresh.length) untracked(() => this.toast.error(fresh.map(row => `${this.labels[row.role]}: ${row.error || 'Chưa tải được ảnh.'}`).join(' ')));
    });
    for (const problem of [this.photos.attachmentError, this.drive.error])
      effect(() => { const text = problem(); if (text) untracked(() => this.toast.error(text)); });
    // Removed, or saved into another row: nothing is left to show.
    effect(() => { if (this.openId() && !this.current()) untracked(() => this.viewer()?.nativeElement.close()); });
  }

  rowLocked(row: UploadItem) { return this.writeLocked() || this.drive.active() || !!row.sourceBusy || !!row.commitBusy; }
  unverified(row: UploadItem) { return row.provider === 'LOCAL' && row.state === 'READY' && row.sourceStatus !== 'VERIFIED'; }
  /** What is worth knowing about a photo without opening it. */
  note(row: UploadItem): string {
    if (row.state === 'error') return 'Lỗi, bấm để xem';
    if (row.state !== 'READY') return this.stateText(row);
    if (row.pendingLocal) return 'Chưa gắn vào sách';
    return this.unverified(row) ? this.sourceStatusLabel(row.sourceStatus) : '';
  }
  stateText(row: UploadItem): string {
    return ({ preparing: 'Đang xử lý ảnh…', queued: 'Đang chờ tải…', removing: 'Đang gỡ ảnh…' } as Record<string, string>)[row.state]
      ?? 'Đang tải ảnh…';
  }

  setSource(id: string, value: string) {
    this.sourceInputs.update(inputs => ({ ...inputs, [id]: value }));
  }
  setBatch(value: string) { this.batchInput.set(value); }
  async importSources() { if (!this.writeLocked() && !this.readonly()) await this.sendBatch('IMPORT'); }
  async matchSources() { if (!this.writeLocked() && !this.readonly()) await this.sendBatch('MATCH'); }
  private async sendBatch(mode: 'IMPORT' | 'MATCH') {
    await this.drive.submit(mode, this.batchInput());
    // Said again for the same mistake twice in a row, which leaves the signal as it was.
    if (this.drive.error()) this.toast.error(this.drive.error());
  }
  sourceState(state: string) {
    const labels: Record<string,string> = {PENDING:'Đang chờ',DOWNLOADING:'Đang tải từ Drive',
      PROCESSING:'Đang xử lý',ENCODING:'Đang tạo bộ ảnh',READY:'Sẵn sàng',FAILED:'Có lỗi',
      CONFIRMED:'Đã xác nhận',CANCELLED:'Đã hủy',EXPIRED:'Đã hết hạn'};
    return labels[state] ?? state;
  }
  sourceError(code: string) {
    const labels: Record<string,string> = {ACCESS_ERROR:'Không đọc được nguồn. Kiểm tra quyền chia sẻ.',
      SOURCE_MISSING:'Không tìm thấy nguồn Drive.',SOURCE_CHANGED:'Nguồn Drive đã thay đổi.',
      source_hash_mismatch:'Không có ảnh đã tải nào khớp nguồn này.',
      invalid_image:'File ảnh không hợp lệ.',lease_expired:'Hết thời gian xử lý.'};
    return labels[code] ?? 'Không xử lý được nguồn ảnh này.';
  }
  preview(row:UploadItem) {
    return row.state==='error' && row.previous ? row.previous.preview:row.preview;
  }
  thumbnail(row:UploadItem) {
    const src=this.preview(row);
    if(!src.startsWith('/api/v1/admin/'))return src;
    return src+(src.includes('?')?'&':'?')+'size=320&previewRetry='+this.retries();
  }
  largePhoto(src:string) {
    return src.startsWith('/api/v1/admin/') && this.retries() ? src+(src.includes('?')?'&':'?')+'previewRetry='+this.retries() : src;
  }
  /** Closing gives the focus back to the photo by itself. */
  openPhoto(row:UploadItem) {
    this.viewerFailed.set(false);this.viewerLoaded.set(false);
    this.openId.set(row.id);
    this.viewer()?.nativeElement.showModal();
  }
  retryPhoto(row:UploadItem) {
    this.viewerFailed.set(false);this.viewerLoaded.set(false);
    this.failedPreviews.update(values=>({...values,[row.id]:false}));
    this.retries.set(Date.now());
  }
  previewFailed(id:string) {this.failedPreviews.update(values=>({...values,[id]:true}));}
  pick(event: Event) {
    const input = event.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }
  addFiles(files: File[]) {
    if (this.writeLocked() || this.readonly() || !files.length) return;
    this.photos.error.set('');
    this.photos.add(files);
    if (this.photos.error()) this.toast.error(this.photos.error());
  }
  /** Only files: a drag of text or of a link is not for this block. */
  private takesDrag(event: DragEvent) {
    return !this.readonly() && !this.writeLocked() && !!event.dataTransfer?.types.includes('Files');
  }
  dragEnter(event: DragEvent) {
    if (!this.takesDrag(event)) return;
    event.preventDefault();
    this.dragDepth++;
    this.dragging.set(true);
  }
  dragOver(event: DragEvent) {
    if (!this.takesDrag(event)) return;
    event.preventDefault();
    event.dataTransfer!.dropEffect = 'copy';
  }
  dragLeave() {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (!this.dragDepth) this.dragging.set(false);
  }
  drop(event: DragEvent) {
    this.dragDepth = 0;
    this.dragging.set(false);
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault(); // or the browser leaves the page to show the file
    this.addFiles(Array.from(event.dataTransfer.files));
  }
  @HostListener('window:paste', ['$event'])
  pastePhotos(event: ClipboardEvent) {
    if (this.readonly() || this.writeLocked() || this.viewer()?.nativeElement.open) return;
    const data = event.clipboardData;
    if (!data) return;
    if (this.isTextInput(event.target) && (data.getData('text/plain') || '').trim().length > 0) return;
    const images: File[] = [];
    for (const item of Array.from(data.items ?? [])) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) images.push(file);
      }
    }
    if (!images.length) {
      for (const file of Array.from(data.files ?? [])) {
        if (file.type.startsWith('image/')) images.push(file);
      }
    }
    if (!images.length) return;
    event.preventDefault();
    const normalized = images.map((file, index) => {
      if (file.name) return file;
      const ext = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/webp' ? 'webp' : 'png';
      return new File([file], `anh-dan-${index + 1}.${ext}`, { type: file.type });
    });
    this.addFiles(normalized);
  }
  private isTextInput(target: EventTarget | null): boolean {
    if (!target || typeof target !== 'object') return false;
    const el = target as HTMLElement;
    if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
    if (el.tagName === 'INPUT') {
      const type = (el as HTMLInputElement).type?.toLowerCase() ?? 'text';
      return !['file', 'checkbox', 'radio', 'button', 'submit', 'reset'].includes(type);
    }
    return false;
  }
  sourceStatusLabel(status?: string): string {
    switch (status) {
      case 'VERIFIED': return 'Đã xác minh nguồn';
      case 'SOURCE_CHANGED': return 'Nguồn Drive đã thay đổi';
      case 'SOURCE_MISSING': return 'Không tìm thấy nguồn Drive';
      case 'ACCESS_ERROR': return 'Lỗi quyền truy cập nguồn Drive';
      default: return 'Chưa xác minh nguồn Drive';
    }
  }
  driveFileUrl(fileId?: string): string | null {
    return fileId ? 'https://drive.google.com/file/d/' + encodeURIComponent(fileId) + '/view' : null;
  }
  replace(row: UploadItem, event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0] && !this.writeLocked() && !this.readonly()) {
      this.photos.replace(row.id, input.files[0]);
      this.follow(row);
    }
    input.value = '';
  }
  keepPrevious(row: UploadItem) {
    this.photos.keepPrevious(row.id);
    this.follow(row);
  }
  /** The photo that took this one's place has an id of its own. */
  private follow(row: UploadItem) {
    this.viewerFailed.set(false);this.viewerLoaded.set(false);
    this.openId.set(this.photos.rows().find(other => other.role === row.role)?.id ?? null);
  }
}
