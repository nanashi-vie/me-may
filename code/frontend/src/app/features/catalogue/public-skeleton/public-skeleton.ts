import { Component, computed, inject, input } from '@angular/core';
import { PublicI18n } from '../../../core/i18n/public-i18n';

@Component({
  selector: 'app-public-skeleton',
  templateUrl: './public-skeleton.html',
  styleUrl: './public-skeleton.scss',
})
export class PublicSkeleton {
  private readonly i18n = inject(PublicI18n);
  readonly layout = input<'cards' | 'catalogue' | 'detail'>('cards');
  readonly label = input('');
  readonly displayLabel = computed(() => this.label() || this.i18n.t().layout.loadingBooks);
}
