import { Component, inject } from '@angular/core';
import { PageMetadata } from '../../../core/page-metadata';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';
import { SHOP_ADDRESS } from '../shop-info';

@Component({
  selector: 'app-terms-page',
  imports: [Breadcrumb],
  templateUrl: './terms-page.html',
  styleUrl: './policy.scss',
})
export class TermsPage {
  readonly breadcrumbs: readonly BreadcrumbItem[] = [{ label: 'Trang chủ', link: '/' }, { label: 'Điều khoản sử dụng' }];
  readonly effective = POLICY_EFFECTIVE_DATE;
  readonly address = SHOP_ADDRESS;

  constructor() {
    inject(PageMetadata).set(
      'Điều khoản sử dụng | Mẹ Mây',
      'Điều khoản khi xem và hỏi mua sách tại Mẹ Mây: giá tham khảo, chốt sách qua Zalo, cọc giữ sách và địa chỉ tiệm.',
      '/dieu-khoan-su-dung',
    );
  }
}
