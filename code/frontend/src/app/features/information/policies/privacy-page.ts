import { Component, inject, signal } from '@angular/core';
import { PageMetadata } from '../../../core/page-metadata';
import { DeviceData } from '../../../core/device-data';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';

@Component({
  selector: 'app-privacy-page',
  imports: [Breadcrumb],
  templateUrl: './privacy-page.html',
  styleUrl: './policy.scss',
})
export class PrivacyPage {
  readonly breadcrumbs: readonly BreadcrumbItem[] = [{ label: 'Trang chủ', link: '/' }, { label: 'Chính sách bảo mật' }];
  readonly effective = POLICY_EFFECTIVE_DATE;
  readonly status = signal('');
  private readonly deviceData = inject(DeviceData);

  constructor() {
    inject(PageMetadata).set(
      'Chính sách bảo mật | Mẹ Mây',
      'Mẹ Mây thu thập gì khi bạn xem web và đặt mua sách, thông tin được dùng và lưu thế nào, và cách xoá dữ liệu trên thiết bị.',
      '/chinh-sach-bao-mat',
    );
  }

  clearDeviceData(): void {
    if (!globalThis.confirm?.('Xoá danh sách quan tâm, lịch sử tìm kiếm và lựa chọn đã lưu trên trình duyệt này?')) return;
    this.status.set(
      this.deviceData.clear()
        ? 'Đã xoá dữ liệu trên thiết bị này.'
        : 'Chưa xoá được hết dữ liệu. Bạn thử xoá dữ liệu duyệt web của trình duyệt nhé.',
    );
  }
}
