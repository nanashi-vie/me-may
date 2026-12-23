import { CoverThumb } from '../../../../shared/cover-thumb/cover-thumb';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../../core/auth/auth.service';
import { TopicApi, TopicDto } from '../topic-api';
import { TopicBooksDialog } from '../topic-books-dialog/topic-books-dialog';
import { ActionMenu } from '../../../../shared/action-menu/action-menu';

export { parseBookCodes } from '../topic-api';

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

@Component({
  selector: 'app-topic-list',
  imports: [ActionMenu, CoverThumb, ReactiveFormsModule, TopicBooksDialog],
  templateUrl: './topic-list.html',
  styleUrl: './topic-list.scss',
})
export class TopicList implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(TopicApi);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly formDialogRef = viewChild<ElementRef<HTMLDialogElement>>('formDialog');
  readonly booksDialog = viewChild(TopicBooksDialog);

  readonly items = signal<TopicDto[]>([]);
  readonly previewTopics = signal<TopicDto[]>([]);
  readonly orderDirty = signal(false);
  readonly orderBusy = signal(false);
  readonly draggingId = signal<string | null>(null);
  readonly dragOverId = signal<string | null>(null);

  readonly editing = signal<TopicDto | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly formError = signal('');
  readonly createUncertain = signal(false);
  private slugManual = false;

  readonly deleteTarget = signal<TopicDto | null>(null);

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
    active: new FormControl(true, { nonNullable: true }),
    featuredOnHome: new FormControl(false, { nonNullable: true }),
  });

  ngOnInit() {
    this.load();
  }

  load(forceRefresh = false) {
    (forceRefresh ? this.api.refresh() : this.api.list()).subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.syncPreviewFromItems(rows);
      },
      error: () =>
        this.error.set('Chưa tải được danh sách chủ đề. Kiểm tra phiên đăng nhập và thử lại.'),
    });
  }

  private syncPreviewFromItems(rows: TopicDto[]) {
    const activeRows = rows.filter((r) => r.active);
    if (!this.orderDirty()) {
      this.previewTopics.set(activeRows);
      return;
    }
    const byId = new Map(activeRows.map((r) => [r.id, r]));
    const kept: TopicDto[] = [];
    for (const prev of this.previewTopics()) {
      const updated = byId.get(prev.id);
      if (updated) {
        kept.push(updated);
        byId.delete(prev.id);
      }
    }
    for (const extra of byId.values()) kept.push(extra);
    this.previewTopics.set(kept);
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

  openCreateModal() {
    if (this.busy() || this.auth.user()?.role !== 'OWNER') return;
    this.editing.set(null);
    this.slugManual = false;
    this.form.reset({
      name: '',
      slug: '',
      description: '',
      coverBookCode: '',
      active: true,
      featuredOnHome: false,
    });
    this.formError.set('');
    this.createUncertain.set(false);
    this.showNativeDialog(this.formDialogRef()?.nativeElement);
  }

  openEditModal(t: TopicDto) {
    if (this.busy() || this.auth.user()?.role !== 'OWNER') return;
    this.editing.set(t);
    this.slugManual = true;
    this.form.reset({
      name: t.name,
      slug: t.slug,
      description: t.description ?? '',
      coverBookCode: t.coverBookCode ?? '',
      active: t.active,
      featuredOnHome: t.featuredOnHome,
    });
    this.formError.set('');
    this.createUncertain.set(false);
    this.showNativeDialog(this.formDialogRef()?.nativeElement);
  }

  closeFormModal() {
    if (this.form.dirty && !window.confirm('Thay đổi chủ đề chưa được lưu. Đóng hộp thoại?')) {
      return;
    }
    this.form.reset();
    this.editing.set(null);
    this.formError.set('');
    this.closeNativeDialog(this.formDialogRef()?.nativeElement);
  }

  onFormCancel(event: Event) {
    if (this.form.dirty && !window.confirm('Thay đổi chủ đề chưa được lưu. Đóng hộp thoại?')) {
      event.preventDefault();
      return;
    }
    this.form.reset();
    this.editing.set(null);
    this.formError.set('');
  }

  /** Chrome closes a dialog on a second Escape without asking the page: unsaved changes bring it back. */
  onFormClosed() {
    if (this.form.dirty) this.showNativeDialog(this.formDialogRef()?.nativeElement);
  }

  save() {
    if (this.busy() || this.auth.user()?.role !== 'OWNER' || this.createUncertain()) return;
    this.form.markAllAsTouched();
    this.formError.set('');
    this.error.set('');
    this.notice.set('');
    if (this.form.invalid || !this.form.controls.name.value.trim()) {
      this.formError.set('Kiểm tra tên, đường dẫn và mô tả.');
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
      active: v.active,
      featuredOnHome: v.featuredOnHome,
    };
    this.busy.set(true);
    (existing
      ? this.api.update(existing.id, { ...payload, version: existing.version })
      : this.api.create(payload)
    ).subscribe({
      next: () => {
        this.busy.set(false);
        this.form.reset();
        this.editing.set(null);
        this.formError.set('');
        this.closeNativeDialog(this.formDialogRef()?.nativeElement);
        this.notice.set('Đã lưu chủ đề.');
        this.load();
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        if (!existing && (e.status === 0 || e.status >= 500)) this.createUncertain.set(true);
        const msg = e.error as {
          message?: string;
          error?: string;
          fieldErrors?: Record<string, string[]>;
        } | undefined;
        const firstFieldMsg = msg?.fieldErrors
          ? Object.values(msg.fieldErrors).flat()[0]
          : undefined;
        this.formError.set(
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

  onDragStart(id: string, event: DragEvent) {
    if (this.auth.user()?.role !== 'OWNER' || this.orderBusy()) return;
    this.draggingId.set(id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
    }
  }

  onDragOver(id: string, event: DragEvent) {
    if (!this.draggingId() || this.draggingId() === id) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    this.dragOverId.set(id);
  }

  onDrop(targetId: string, event: DragEvent) {
    event.preventDefault();
    const sourceId = this.draggingId() || event.dataTransfer?.getData('text/plain') || null;
    this.draggingId.set(null);
    this.dragOverId.set(null);
    if (!sourceId || sourceId === targetId || this.auth.user()?.role !== 'OWNER') return;
    const list = [...this.previewTopics()];
    const fromIndex = list.findIndex((t) => t.id === sourceId);
    const toIndex = list.findIndex((t) => t.id === targetId);
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    this.applyPreviewOrder(list);
  }

  onDragEnd() {
    this.draggingId.set(null);
    this.dragOverId.set(null);
  }

  movePreview(index: number, delta: -1 | 1) {
    if (this.auth.user()?.role !== 'OWNER' || this.orderBusy()) return;
    const list = [...this.previewTopics()];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    this.applyPreviewOrder(list);
  }

  private applyPreviewOrder(nextList: TopicDto[]) {
    this.previewTopics.set(nextList);
    const originalIds = this.items()
      .filter((t) => t.active)
      .map((t) => t.id);
    const nextIds = nextList.map((t) => t.id);
    const dirty =
      originalIds.length !== nextIds.length ||
      originalIds.some((id, idx) => id !== nextIds[idx]);
    this.orderDirty.set(dirty);
    this.error.set('');
    this.notice.set('');
  }

  cancelReorder() {
    this.orderDirty.set(false);
    this.previewTopics.set(this.items().filter((t) => t.active));
    this.error.set('');
  }

  saveReorder() {
    if (!this.orderDirty() || this.orderBusy() || this.auth.user()?.role !== 'OWNER') return;
    this.orderBusy.set(true);
    this.error.set('');
    this.notice.set('');
    const orderedIds = this.previewTopics().map((t) => t.id);
    this.api.reorder(orderedIds).subscribe({
      next: (rows) => {
        this.orderBusy.set(false);
        this.orderDirty.set(false);
        this.items.set(rows);
        this.previewTopics.set(rows.filter((t) => t.active));
        this.notice.set('Đã lưu thứ tự chủ đề.');
      },
      error: () => {
        this.orderBusy.set(false);
        this.error.set('Chưa lưu được thứ tự chủ đề. Thử lại.');
      },
    });
  }

  openBooks(t: TopicDto) {
    if (this.auth.user()?.role !== 'OWNER') return;
    this.booksDialog()?.open(t);
  }

  onBooksChanged() {
    this.load(true);
  }

  askDelete(t: TopicDto, dialog: HTMLDialogElement) {
    if (this.busy() || this.auth.user()?.role !== 'OWNER') return;
    this.deleteTarget.set(t);
    this.error.set('');
    this.notice.set('');
    this.showNativeDialog(dialog);
  }

  closeDeleteDialog(dialog: HTMLDialogElement) {
    this.deleteTarget.set(null);
    this.closeNativeDialog(dialog);
  }

  confirmDelete(dialog: HTMLDialogElement) {
    const target = this.deleteTarget();
    if (!target || this.busy() || this.auth.user()?.role !== 'OWNER') return;
    this.busy.set(true);
    this.api.delete(target.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.closeDeleteDialog(dialog);
        if (this.editing()?.id === target.id) {
          this.editing.set(null);
          this.form.reset();
        }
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

  private showNativeDialog(dialog?: HTMLDialogElement | null) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  private closeNativeDialog(dialog?: HTMLDialogElement | null) {
    if (!dialog) return;
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  private focusInvalid() {
    setTimeout(() => {
      const scope = this.formDialogRef()?.nativeElement ?? this.element.nativeElement;
      const key = Object.entries(this.form.controls).find(([, c]) => c.invalid)?.[0];
      if (key) scope.querySelector<HTMLElement>(`[formControlName="${key}"]`)?.focus();
      else scope.querySelector<HTMLElement>('[role="alert"]')?.focus();
    });
  }

  canLeave() {
    if (this.form.dirty || this.orderDirty()) {
      return window.confirm('Thay đổi chủ đề hoặc thứ tự chưa được lưu. Rời trang này?');
    }
    return true;
  }

  @HostListener('window:beforeunload', ['$event']) unload(event: BeforeUnloadEvent) {
    if (this.form.dirty || this.orderDirty()) event.preventDefault();
  }
}
