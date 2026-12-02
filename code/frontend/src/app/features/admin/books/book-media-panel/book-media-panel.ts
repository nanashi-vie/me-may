import { Component, computed, ElementRef, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { FileUpload } from '../../../../shared/file-upload/file-upload';
import { BookUploadQueue, UploadItem } from '../book-upload-queue';
import { DriveBatch } from '../drive-batch';
import { MEDIA_ROLES, MEDIA_LABELS } from '../book-copy';
@Component({
  selector: 'app-book-media-panel',
  imports: [FileUpload],
  providers: [DriveBatch],
  templateUrl: './book-media-panel.html',
  styleUrl: './book-media-panel.scss',
})
export class BookMediaPanel {
  readonly photos = inject(BookUploadQueue);
  readonly drive = inject(DriveBatch);
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly writeLocked = computed(() => this.disabled() || this.photos.attaching());
  readonly driveTotal = computed(() => this.drive.view()?.items?.length ?? 0);
  readonly driveCompleted = computed(() => {
    const batch = this.drive.view();
    return batch?.state === 'CONFIRMED' ? batch.selections.length
      : batch?.items?.filter(item => ['READY','FAILED','CANCELLED'].includes(item.state)).length ?? 0;
  });
  readonly roles = MEDIA_ROLES;
  readonly labels = MEDIA_LABELS;
  readonly photoSummary = computed(() => {
    const count = this.photos.rows().length;
    return count ? `Đã có ${count} / 8 ảnh` : 'Chưa có ảnh nào (tối đa 8 ảnh)';
  });
  readonly viewer = viewChild<ElementRef<HTMLDialogElement>>('viewer');
  readonly selectedPhoto = signal<{src:string;alt:string}|null>(null);
  readonly viewerFailed = signal(false);
  readonly previewLoaded=signal<Record<string,boolean>>({});
  readonly viewerLoaded=signal(false);
  readonly failedPreviews = signal<Record<string,boolean>>({});
  readonly previewRetries = signal<Record<string,number>>({});
  readonly sourceInputs = signal<Partial<Record<string, string>>>({});
  readonly batchInput = signal('');
  readonly sourceTargets = computed(() => this.photos.sorted()
    .filter(row => row.provider === 'LOCAL' && row.state === 'READY' && row.mediaId));
  readonly acceptedImages = computed(() => this.photos.capability()?.formats.join(',') || 'image/jpeg,image/png,image/webp');

  setSource(id: string, value: string) {
    this.sourceInputs.update(inputs => ({ ...inputs, [id]: value }));
  }
  setBatch(value: string) { this.batchInput.set(value); }
  async importSources() { if (!this.writeLocked() && !this.readonly()) await this.drive.submit('IMPORT',this.batchInput()); }
  async matchSources() { if (!this.writeLocked() && !this.readonly()) await this.drive.submit('MATCH',this.batchInput()); }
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
  private opener:HTMLElement|null=null;
  preview(row:UploadItem) {
    return row.state==='error' && row.previous ? row.previous.preview:row.preview;
  }
  thumbnail(row:UploadItem) {
    const src=this.preview(row);
    if(!src.startsWith('/api/v1/admin/'))return src;
    return src+(src.includes('?')?'&':'?')+'size=320&previewRetry='+(this.previewRetries()[row.id]??0);
  }
  openPhoto(row:UploadItem,event:Event) {
    this.opener=event.currentTarget as HTMLElement;
    this.viewerFailed.set(false);this.viewerLoaded.set(false);
    this.selectedPhoto.set({src:this.preview(row),alt:row.alt||this.labels[row.role]});
    this.viewer()?.nativeElement.showModal();
  }
  closePhoto() {
    this.viewer()?.nativeElement.close();
    this.selectedPhoto.set(null);
    this.opener?.focus();
    this.opener=null;
  }
  previewReady(id:string){this.previewLoaded.update(values=>({...values,[id]:true}));}
  retryPreview(row:UploadItem) {
    this.previewLoaded.update(values=>({...values,[row.id]:false}));
    this.failedPreviews.update(values=>({...values,[row.id]:false}));
    this.previewRetries.update(values=>({...values,[row.id]:(values[row.id]??0)+1}));
  }
  retryLargePhoto() {
    const photo=this.selectedPhoto();if(!photo)return;
    const src=photo.src;
    this.viewerFailed.set(false);this.viewerLoaded.set(false);
    this.selectedPhoto.set({...photo,src:src.startsWith('/api/v1/admin/')?src+(src.includes('?')?'&':'?')+'previewRetry='+Date.now():src});
  }
  previewFailed(id:string) {this.failedPreviews.update(values=>({...values,[id]:true}));}
  addFiles(files: File[]) {
    if (!this.writeLocked() && !this.readonly() && files.length) this.photos.add(files);
  }
  @HostListener('window:paste', ['$event'])
  pastePhotos(event: ClipboardEvent) {
    if (this.readonly() || this.writeLocked() || this.selectedPhoto() !== null) return;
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
  replace(id: string, event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0] && !this.writeLocked() && !this.readonly())
      this.photos.replace(id, input.files[0]);
    input.value = '';
  }
}
