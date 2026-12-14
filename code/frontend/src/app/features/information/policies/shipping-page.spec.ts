import { describe, expect, it } from 'vitest';
import { ShippingPage } from './shipping-page';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';
import { HOME_FAQ } from '../../home/home-faq/faq-content';
import { canonical, renderPolicy } from './policy-test-setup';

describe('ShippingPage', () => {
  it('reuses FAQ answers 5–8 and adds keep and check rules', () => {
    const { el } = renderPolicy(ShippingPage);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Vận chuyển, keep đơn và đổi trả');
    expect(document.title).toBe('Vận chuyển, keep đơn và đổi trả | Mẹ Mây');
    expect(canonical()).toBe('https://memaybooks.com/van-chuyen-doi-tra');
    expect(el.textContent).toContain('Ngày hiệu lực: ' + POLICY_EFFECTIVE_DATE);
    const headings = [...el.querySelectorAll('h2')].map((h) => h.textContent?.trim());
    for (const item of HOME_FAQ.slice(4, 8)) expect(headings).toContain(item.question);
    expect(el.querySelectorAll('table tbody tr').length).toBe(4);
    expect(headings).toEqual([
      HOME_FAQ[4].question,
      HOME_FAQ[5].question,
      HOME_FAQ[6].question,
      'Keep đơn',
      HOME_FAQ[7].question,
      'Kiểm hàng, đổi trả và đơn hoàn',
    ]);
    expect(el.textContent).toContain('bạn được mở kiện kiểm hàng khi nhận');
    expect(el.textContent).toContain('Giữ đến 14 ngày.');
    expect(el.textContent).toContain('Đổi trả: liên hệ với tiệm để trao đổi.');
  });
});
