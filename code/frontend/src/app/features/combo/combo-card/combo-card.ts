import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { ComboCard } from '../../catalogue/public.models';
import { comboPath, comboSmallSrc } from '../combo-url';

/** Card for one combo: square photo kept whole, name, count, combo price, retail and saving when known. */
@Component({
  selector: 'app-combo-card',
  imports: [RouterLink],
  templateUrl: './combo-card.html',
  styleUrl: './combo-card.scss',
})
export class ComboCardView {
  protected readonly i18n = inject(PublicI18n);
  readonly combo = input.required<ComboCard>();
  /** `row` puts the photo beside the text, for the block on a book page. */
  readonly layout = input<'grid' | 'row'>('grid');
  private readonly failed = signal<string | undefined>(undefined);
  readonly path = computed(() => comboPath(this.combo()));
  readonly cover = computed(() => {
    const cover = this.combo().cover;
    const src = cover ? comboSmallSrc(cover) : null;
    return cover && src && src !== this.failed() ? { src, width: cover.width, height: cover.height } : null;
  });
  readonly showSaving = computed(() => {
    const c = this.combo();
    return c.referenceVnd !== null && !!c.savingVnd && c.savingVnd > 0;
  });
  imageFailed(src: string) {
    this.failed.set(src);
  }
}
