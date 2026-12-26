import { publicPicture } from '../catalogue-state';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WishlistButton } from '../../wishlist/wishlist-button';
import { bookPrice, discountPercent, effectiveBook } from '../catalogue-state';
import { PublicBook } from '../public.models';
import { bookPath } from '../book-url';
import { PublicI18n } from '../../../core/i18n/public-i18n';

@Component({
  selector: 'app-book-card',
  imports: [RouterLink, WishlistButton],
  templateUrl: './book-card.html',
  styleUrl: './book-card.scss',
})
export class BookCard {
  protected readonly i18n = inject(PublicI18n);
  readonly failedCover = signal<string | undefined>(undefined);
  readonly cover = computed(() => {
    const front = this.front();
    if (!front) return null;
    const picture = publicPicture(front);
    return picture.src && picture.src !== this.failedCover() ? picture : null;
  });
  readonly book = input.required<PublicBook>();
  readonly now = input(0);
  readonly showCode = input(true);
  /** false giữ chỗ trống cho ảnh mà chưa tải. */
  readonly showCover = input(true);
  /** Thẻ ở hàng đầu trang: tải ảnh bìa ngay vì đây thường là phần lớn nhất khách thấy trước. */
  readonly priority = input(false);
  readonly current = computed(() => effectiveBook(this.book(), this.now()));
  readonly front = computed(() => this.book().media.find((m) => m.role === 'FRONT'));
  readonly range = (min: number | null, max: number | null) => this.i18n.formatPriceRange(min, max);
  readonly path = bookPath;
  readonly price = (b: PublicBook) => bookPrice(b, this.i18n.lang());
  readonly discount = discountPercent;
}
