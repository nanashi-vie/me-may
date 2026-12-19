import { Component, computed, effect, inject } from '@angular/core';
import { PageMetadata } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';
import { homeFaqContent } from '../../home/home-faq/faq-content';

@Component({
  selector: 'app-shipping-page',
  imports: [Breadcrumb],
  templateUrl: './shipping-page.html',
  styleUrl: './policy.scss',
})
export class ShippingPage {
  protected readonly i18n = inject(PublicI18n);
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { label: this.i18n.t().layout.navHome, link: '/' },
    { label: this.i18n.t().info.shippingTitle },
  ]);
  readonly effective = computed(() => this.i18n.formatPolicyDate(POLICY_EFFECTIVE_DATE));
  /** Shipping fee, delivery time, payment and condition answers: one copy shared with the home FAQ. */
  readonly beforeKeep = computed(() => homeFaqContent(this.i18n.lang()).items.slice(4, 7));
  readonly afterKeep = computed(() => homeFaqContent(this.i18n.lang()).items.slice(7, 8));

  constructor() {
    const meta = inject(PageMetadata);
    const syncMeta = () => {
      const info = this.i18n.t().info;
      meta.set(info.shippingMetaTitle, info.shippingMetaDesc, '/van-chuyen-doi-tra');
    };
    syncMeta();
    effect(syncMeta);
  }
}
