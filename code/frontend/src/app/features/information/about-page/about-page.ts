import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicApi } from '../../catalogue/public-api';
import { PageMetadata } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { SHOP_TIKTOK_URL } from '../shop-info';
import { SHOP_ZALO_URL } from '../../../core/outage/outage-page';
import { COMMUNITY_URL } from '../../home/community-dialog/community-dialog';

@Component({
  selector: 'app-about-page',
  imports: [Breadcrumb, RouterLink],
  templateUrl: './about-page.html',
  styleUrl: './about-page.scss',
})
export class AboutPage {
  protected readonly i18n = inject(PublicI18n);
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { label: this.i18n.t().layout.navHome, link: '/' },
    { label: this.i18n.t().layout.navAbout },
  ]);
  readonly address = computed(() => this.i18n.shopAddress());
  readonly zaloUrl = signal(SHOP_ZALO_URL);
  readonly groupUrl = signal(COMMUNITY_URL);
  readonly tiktokUrl = SHOP_TIKTOK_URL;

  constructor() {
    const meta = inject(PageMetadata);
    const syncMeta = () => {
      const info = this.i18n.t().info;
      meta.set(info.aboutMetaTitle, info.aboutMetaDesc, '/ve-chung-toi');
    };
    syncMeta();
    effect(syncMeta);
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
