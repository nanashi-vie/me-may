import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AdminHttp } from '../../../core/auth/admin-http';
import { Confirm, discard } from '../../../shared/confirm/confirm';
import { PhotoRow, PhotoUploads, savedPhoto } from '../../../shared/photo-uploads/photo-uploads';
import { Toast } from '../../../shared/toast/toast';

const PATH = '/home-feedback';
const MAX_PHOTOS = 20;

interface Item { id: string | null; alt: string; visible: boolean }
interface FeedbackConfig { version: number; items: { id: string; alt: string; visible: boolean; previewUrl: string }[] }
interface FeedbackRow extends PhotoRow { alt: string; visible: boolean }

const itemOf = ({ id, alt, visible }: Item): Item => ({ id, alt, visible });

/** The customer feedback photos of the home page. Nothing changes there until the list is saved. */
@Component({
  selector: 'app-home-feedback',
  imports: [FormsModule],
  templateUrl: './home-feedback.html',
  styleUrl: './home-feedback.scss',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class HomeFeedbackPage {
  private readonly http = inject(AdminHttp);
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  private readonly destroy = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly photos = new PhotoUploads<FeedbackRow>({
    path: PATH + '/uploads',
    max: MAX_PHOTOS,
    full: `Tối đa ${MAX_PHOTOS} ảnh feedback. Xóa bớt để thêm ảnh mới.`,
    make: (row) => ({ ...row, alt: '', visible: true }),
    problem: (message) => this.toast.error(message),
    changed: () => {},
  });

  protected readonly max = MAX_PHOTOS;
  readonly rows = this.photos.rows;
  readonly pending = this.photos.pending;
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  /** Null until the list was read. */
  private readonly version = signal<number | null>(null);
  protected readonly loaded = computed(() => this.version() !== null);
  protected readonly saved = signal<Item[]>([]);
  /** The list on the server is not the one that was read, or none was read. */
  protected readonly stale = signal(false);
  protected readonly masked = signal(false);
  protected readonly dragging = signal<FeedbackRow | null>(null);
  protected readonly shown = computed(() => this.rows().filter((r) => r.visible).length);
  private readonly dirty = computed(() => JSON.stringify(this.rows().map(itemOf)) !== JSON.stringify(this.saved()));
  protected readonly hasNew = computed(() => {
    const known = new Set(this.saved().map((i) => i.id));
    return this.rows().some((r) => !known.has(r.id));
  });
  protected readonly canSave = computed(() =>
    this.loaded() && this.dirty() && !this.saving() && !this.loading() && !this.pending() && !this.photos.hasFailed());

  constructor() { this.load(); }

  private load() {
    this.loading.set(true);
    this.http.get<FeedbackConfig>(PATH).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (config) => {
        this.loading.set(false);
        this.accept(config);
      },
      error: () => {
        this.loading.set(false);
        this.stale.set(true);
        this.toast.error('Chưa tải được danh sách feedback. Thử lại sau.');
      },
    });
  }

  /** Cards that stay keep their place in the page, so their photos are not read again. */
  private accept(config: FeedbackConfig) {
    const old = new Map(this.rows().map((r) => [r.id, r]));
    this.photos.reset(config.items.map(({ id, alt, visible, previewUrl }) =>
      Object.assign(old.get(id) ?? savedPhoto(id, previewUrl), { alt, visible })));
    this.saved.set(config.items.map(itemOf));
    this.version.set(config.version);
    this.stale.set(false);
    this.masked.set(false);
  }

  private busy() { return this.saving() || this.loading(); }

  protected async reload() {
    if (this.busy()) return;
    if (this.unsaved() && !(await this.ask())) return;
    if (!this.busy()) this.load();
  }

  protected onFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!this.loaded() || this.busy() || !files.length) return;
    // The answer was about the photos that were there when it was given.
    this.masked.set(false);
    this.photos.add(files);
  }

  protected edit(row: FeedbackRow, change: Partial<Pick<FeedbackRow, 'alt' | 'visible'>>) {
    Object.assign(row, change);
    this.rows.update((rows) => [...rows]);
  }
  protected retry(row: FeedbackRow) { this.photos.retry(row); }
  protected remove(row: FeedbackRow) { this.photos.remove(row); }

  protected move(row: FeedbackRow, delta: number) {
    const from = this.rows().indexOf(row);
    this.photos.moveTo(from, from + delta);
    // The card moves in the page, which takes the focus away from its button.
    afterNextRender(() => {
      const card = this.host.nativeElement.querySelector(`[data-key="${row.key}"]`);
      const buttons = ['up', 'down'].map((way) => card?.querySelector<HTMLButtonElement>(`.${way}`));
      if (delta > 0) buttons.reverse();
      buttons.find((b) => b && !b.disabled)?.focus();
    }, { injector: this.injector });
  }

  protected dragStart(row: FeedbackRow, event: DragEvent) {
    if (this.saving()) return;
    this.dragging.set(row);
    event.dataTransfer?.setData('text/plain', row.key);
  }
  protected dragOver(event: DragEvent) { if (this.dragging()) event.preventDefault(); }
  protected drop(target: FeedbackRow, event: DragEvent) {
    const source = this.dragging();
    if (!source) return;
    event.preventDefault();
    this.dragging.set(null);
    if (!this.saving()) this.photos.moveTo(this.rows().indexOf(source), this.rows().indexOf(target));
  }

  protected save() {
    if (!this.canSave()) return;
    if (this.hasNew() && !this.masked()) {
      this.toast.error('Đánh dấu ô xác nhận ảnh mới đã che thông tin rồi lưu lại.');
      this.host.nativeElement.querySelector<HTMLElement>('.masked input')?.focus();
      return;
    }
    const items = this.rows().map(itemOf);
    const now = new Map(items.map((i) => [i.id, i.visible]));
    const gone = this.saved().some((i) => !now.has(i.id) || (i.visible && !now.get(i.id)));
    this.saving.set(true);
    this.http.mutate<FeedbackConfig>('PUT', PATH, { version: this.version(), items })
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (config) => {
          this.saving.set(false);
          this.accept(config);
          this.toast.show('Đã lưu feedback.' + (gone
            ? ' Ảnh gỡ hoặc ẩn không còn mở được từ máy chủ; máy đã xem có thể còn giữ tối đa 24 giờ.' : ''));
        },
        error: (error: HttpErrorResponse) => {
          this.saving.set(false);
          this.toast.error(this.reason(error));
        },
      });
  }

  private reason(error: HttpErrorResponse) {
    if (error.status === 401) return 'Phiên đã hết hạn. Đăng nhập lại để lưu.';
    if (error.status === 409 && error.error?.error === 'version_conflict') {
      this.stale.set(true);
      return 'Danh sách vừa được sửa ở nơi khác. Bản đang sửa vẫn còn; tải lại để đối chiếu.';
    }
    if (error.status === 409 && error.error?.error === 'feedback_not_available')
      return 'Có ảnh đã hết hạn hoặc không dùng được. Xóa ảnh đó rồi tải lên lại.';
    return 'Chưa lưu được feedback. Thử lại sau.';
  }

  private unsaved() { return this.loaded() && this.dirty(); }
  private ask() { return this.confirm.ask(discard('Danh sách feedback đang sửa chưa được lưu.')); }
  canLeave(): boolean | Promise<boolean> { return !this.unsaved() || this.ask(); }
  protected beforeUnload(event: BeforeUnloadEvent) {
    if (!this.unsaved()) return;
    event.preventDefault();
    event.returnValue = '';
  }
}
