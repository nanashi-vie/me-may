import { Component, computed, effect, inject } from '@angular/core';
import { PageMetadata } from '../../../core/page-metadata';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';

@Component({
  selector: 'app-terms-page',
  imports: [Breadcrumb],
  templateUrl: './terms-page.html',
  styleUrl: './policy.scss',
})
export class TermsPage {
  protected readonly i18n = inject(PublicI18n);
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { label: this.i18n.t().layout.navHome, link: '/' },
    { label: this.i18n.t().info.termsTitle },
  ]);
  readonly effective = computed(() => this.i18n.formatPolicyDate(POLICY_EFFECTIVE_DATE));
  readonly address = computed(() => this.i18n.shopAddress());

  constructor() {
    const meta = inject(PageMetadata);
    const syncMeta = () => {
      const info = this.i18n.t().info;
      meta.set(info.termsMetaTitle, info.termsMetaDesc, '/dieu-khoan-su-dung');
    };
    syncMeta();
    effect(syncMeta);
  }
}
