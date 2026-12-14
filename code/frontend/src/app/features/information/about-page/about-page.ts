import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicApi } from '../../catalogue/public-api';
import { PageMetadata } from '../../../core/page-metadata';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { SHOP_ZALO_URL } from '../../../core/outage/outage-page';
import { COMMUNITY_URL } from '../../home/community-dialog/community-dialog';
import { SHOP_ADDRESS } from '../shop-info';

@Component({
  selector: 'app-about-page',
  imports: [Breadcrumb, RouterLink],
  templateUrl: './about-page.html',
  styleUrl: './about-page.scss',
})
export class AboutPage {
  readonly breadcrumbs: readonly BreadcrumbItem[] = [{ label: 'Trang chủ', link: '/' }, { label: 'Về chúng tôi' }];
  readonly address = SHOP_ADDRESS;
  readonly zaloUrl = signal(SHOP_ZALO_URL);
  readonly groupUrl = signal(COMMUNITY_URL);

  constructor() {
    inject(PageMetadata).set(
      'Về chúng tôi | Mẹ Mây',
      'Mẹ Mây – tiệm sách ngoại văn đã qua sử dụng cho bé. Ảnh thật từng cuốn, video tình trạng trước khi chốt, nhắn Zalo 8:30–20:30 mỗi ngày.',
      '/ve-chung-toi',
    );
    inject(PublicApi)
      .contact()
      .subscribe({
        next: (c) => {
          this.zaloUrl.set(c?.hotlineUrl || SHOP_ZALO_URL);
          this.groupUrl.set(c?.groupUrl || COMMUNITY_URL);
        },
        error: () => {},
      });
  }
}
