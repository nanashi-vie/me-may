import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { TrashIcon } from '../trash-icon/trash-icon';

let nextId = 0;

/**
 * Unified admin file-upload card with dashed dropzone, drag-over feedback,
 * optional image preview, and footer summary + clear action.
 */
@Component({
  selector: 'app-file-upload',
  imports: [TrashIcon],
  templateUrl: './file-upload.html',
  styleUrl: './file-upload.scss',
})
export class FileUpload {
  readonly inputId = `mm-file-upload-${++nextId}`;

  readonly accept = input<string>('');
  readonly multiple = input(false);
  readonly disabled = input(false);
  readonly invalid = input(false);
  readonly describedBy = input<string | null>(null);
  readonly inputName = input<string | null>(null);
  readonly ariaLabel = input<string>('Chọn file');
  readonly prompt = input<string>('Chọn file hoặc kéo thả vào đây');
  readonly dragPrompt = input<string>('Thả file vào đây');
  readonly dragReplacePrompt = input<string>('Thả để thay ảnh');
  readonly hint = input<string>('');
  readonly fileName = input<string>('');
  readonly emptyText = input<string>('Chưa chọn file');
  readonly footerText = input<string | null>(null);
  readonly previewUrl = input<string>('');
  readonly previewAlt = input<string>('Ảnh xem trước');
  readonly clearable = input(true);

  readonly filesSelected = output<File[]>();
  readonly cleared = output<void>();

  readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
  readonly dragging = signal(false);
  private dragDepth = 0;

  readonly hasFile = computed(() => !!this.fileName());
  readonly displayFooter = computed(() => this.footerText() ?? (this.fileName() || this.emptyText()));

  openPicker() {
    if (!this.disabled()) {
      this.fileInput().nativeElement.click();
    }
  }

  onInputChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length && !this.disabled()) {
      this.filesSelected.emit(this.multiple() ? files : [files[0]]);
    }
  }

  onDragEnter(event: DragEvent) {
    event.preventDefault();
    if (this.disabled()) return;
    this.dragDepth++;
    this.dragging.set(true);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    if (this.disabled()) return;
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    this.dragging.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) {
      this.dragging.set(false);
    }
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.dragDepth = 0;
    this.dragging.set(false);
    if (this.disabled()) return;
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length) {
      this.filesSelected.emit(this.multiple() ? files : [files[0]]);
    }
  }

  onClear(event: Event) {
    event.stopPropagation();
    event.preventDefault();
    if (this.disabled()) return;
    this.resetInput();
    this.cleared.emit();
  }

  resetInput() {
    const el = this.fileInput()?.nativeElement;
    if (el) el.value = '';
  }
}
