import { Component, inject } from '@angular/core';
import { PageMetadata } from '../../../core/page-metadata';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/breadcrumb/breadcrumb';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';
import { HOME_FAQ } from '../../home/home-faq/faq-content';

@Component({
  selector: 'app-shipping-page',
  imports: [Breadcrumb],
  templateUrl: './shipping-page.html',
  styleUrl: './policy.scss',
})
export class ShippingPage {
  readonly breadcrumbs: readonly BreadcrumbItem[] = [
    { label: 'Trang chủ', link: '/' },
    { label: 'Vận chuyển, keep đơn và đổi trả' },
  ];
  readonly effective = POLICY_EFFECTIVE_DATE;
  /** Shipping fee, delivery time, payment and condition answers: one copy shared with the home FAQ. */
  readonly beforeKeep = HOME_FAQ.slice(4, 7);
  readonly afterKeep = HOME_FAQ.slice(7, 8);

  constructor() {
    inject(PageMetadata).set(
      'Vận chuyển, keep đơn và đổi trả | Mẹ Mây',
      'Phí ship, thời gian giao, thanh toán, keep đơn 14 ngày, kiểm hàng khi nhận và đổi trả tại Mẹ Mây.',
      '/van-chuyen-doi-tra',
    );
  }
}
