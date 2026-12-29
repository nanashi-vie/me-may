import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { AuthService } from '../../../../core/auth/auth.service';
import { PhotoRow, PhotoUploads, savedPhoto } from '../../../../shared/photo-uploads/photo-uploads';
import { ComboImage, MAX_IMAGES } from '../combo-model';

/** Combo photos: upload, wait for the worker, reorder. Same job flow as the home banner. */
@Component({
  selector: 'app-combo-images',
  templateUrl: './combo-images.html',
  styleUrl: './combo-images.scss',
})
export class ComboImages {
  private readonly auth = inject(AuthService);
  readonly initial = input<ComboImage[]>([]);
  readonly readOnly = input(false);
  readonly changed = output<void>();
  readonly max = MAX_IMAGES;
  readonly error = signal('');
  private readonly photos = new PhotoUploads({
    path: '/combos/uploads',
    max: MAX_IMAGES,
    full: `Tối đa ${MAX_IMAGES} ảnh cho một combo.`,
    make: (row) => row,
    problem: (message) => this.error.set(message),
    changed: () => this.changed.emit(),
  });
  readonly rows = this.photos.rows;
  readonly pending = this.photos.pending;
  readonly hasFailed = this.photos.hasFailed;
  readonly dragging = signal<PhotoRow | null>(null);
  readonly ids = computed(() => this.rows().filter((r) => r.id).map((r) => r.id as string));
  readonly locked = computed(() => this.readOnly() || this.auth.user()?.role !== 'OWNER');

  constructor() {
    effect(() => {
      const images = this.initial();
      untracked(() => this.photos.reset(images.map((i) => savedPhoto(i.id, i.url))));
    });
  }

  onFiles(event: Event, row?: PhotoRow) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (row) this.replaceFile(files[0], row);
    else this.addFiles(files);
  }

  addFiles(files: File[]) {
    if (this.locked()) return;
    this.error.set('');
    this.photos.add(files);
  }

  replaceFile(file: File | undefined, row: PhotoRow) {
    if (!file || this.locked()) return;
    this.error.set('');
    this.photos.replace(file, row);
  }

  retry(row: PhotoRow) { if (!this.locked()) this.photos.retry(row); }
  replaced(row: PhotoRow) { return this.photos.replaced(row); }
  keepOld(row: PhotoRow) { if (!this.locked()) this.photos.keepOld(row); }
  remove(row: PhotoRow) { if (!this.locked()) this.photos.remove(row); }
  makeCover(row: PhotoRow) { this.moveTo(this.rows().indexOf(row), 0); }
  move(i: number, delta: number) { this.moveTo(i, i + delta); }
  private moveTo(from: number, to: number) { if (!this.locked()) this.photos.moveTo(from, to); }

  dragStart(row: PhotoRow, event: DragEvent) {
    if (this.locked()) return;
    this.dragging.set(row);
    event.dataTransfer?.setData('text/plain', row.key);
  }
  dragOver(event: DragEvent) { if (this.dragging()) event.preventDefault(); }
  drop(target: PhotoRow, event: DragEvent) {
    event.preventDefault();
    const source = this.dragging();
    this.dragging.set(null);
    if (source && source !== target) this.moveTo(this.rows().indexOf(source), this.rows().indexOf(target));
  }
}
