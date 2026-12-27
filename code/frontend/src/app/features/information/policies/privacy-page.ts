import { Component, computed, effect, inject, signal } from '@angular/core';
import { PageMetadata } from '../../../core/page-metadata';
import { DeviceData } from '../../../core/device-data';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';
import { Confirm } from '../../../shared/confirm/confirm';

@Component({
  selector: 'app-privacy-page',
  imports: [Breadcrumb],
  templateUrl: './privacy-page.html',
  styleUrl: './policy.scss',
})
export class PrivacyPage {
  protected readonly i18n = inject(PublicI18n);
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { label: this.i18n.t().layout.navHome, link: '/' },
    { label: this.i18n.t().info.privacyTitle },
  ]);
  readonly effective = computed(() => this.i18n.formatPolicyDate(POLICY_EFFECTIVE_DATE));
  private readonly statusCode = signal<'' | 'done' | 'fail'>('');
  readonly status = computed(() => {
    const code = this.statusCode();
    const info = this.i18n.t().info;
    if (code === 'done') return info.privacyClearDone;
    if (code === 'fail') return info.privacyClearFail;
    return '';
  });
  private readonly deviceData = inject(DeviceData);
  private readonly confirm = inject(Confirm);

  constructor() {
    const meta = inject(PageMetadata);
    const syncMeta = () => {
      const info = this.i18n.t().info;
      meta.set(info.privacyMetaTitle, info.privacyMetaDesc, '/chinh-sach-bao-mat');
    };
    syncMeta();
    effect(syncMeta);
  }

  async clearDeviceData() {
    const info = this.i18n.t().info;
    const sure = await this.confirm.ask({
      title: info.privacyClearTitle,
      text: info.privacyClearConfirm,
      yes: info.privacyClearYes,
      no: info.privacyClearNo,
      danger: true,
    });
    if (!sure) return;
    this.statusCode.set(this.deviceData.clear() ? 'done' : 'fail');
  }
}
