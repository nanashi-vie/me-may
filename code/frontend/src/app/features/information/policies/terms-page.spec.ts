import { describe, expect, it } from 'vitest';
import { TermsPage } from './terms-page';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';
import { SHOP_ADDRESS } from '../shop-info';
import { canonical, renderPolicy } from './policy-test-setup';

describe('TermsPage', () => {
  it('renders approved copy and metadata', () => {
    const { el } = renderPolicy(TermsPage);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Điều khoản sử dụng');
    expect(document.title).toBe('Điều khoản sử dụng | Mẹ Mây');
    expect(canonical()).toBe('https://memaybooks.com/dieu-khoan-su-dung');
    expect(el.textContent).toContain('Ngày hiệu lực: ' + POLICY_EFFECTIVE_DATE);
    expect(el.textContent).toContain('Số 31 Khu Tái Định Cư Đường số 3, Khu phố Tây A, Phường Đông Hòa');
    expect(el.textContent).toContain(SHOP_ADDRESS);
    expect(el.textContent).toContain('Đã cọc là cuốn sách đó được chốt cho bạn');
  });
});
