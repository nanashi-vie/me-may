import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrivacyPage } from './privacy-page';
import { POLICY_EFFECTIVE_DATE } from './policy-dates';
import { DeviceData } from '../../../core/device-data';
import { PublicI18n, UI_LANG_KEY } from '../../../core/i18n/public-i18n';
import { canonical, renderPolicy } from './policy-test-setup';
import { Confirm } from '../../../shared/confirm/confirm';

describe('PrivacyPage', () => {
  afterEach(() => {
    localStorage.removeItem(UI_LANG_KEY);
    vi.restoreAllMocks();
  });
  const clear = vi.fn(() => true);
  const render = () => renderPolicy(PrivacyPage, [{ provide: DeviceData, useValue: { clear } }]);
  const button = (el: HTMLElement) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Xoá dữ liệu trên thiết bị này')!;

  it('renders approved copy and metadata', () => {
    const { el } = render();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Chính sách bảo mật');
    expect(document.title).toBe('Chính sách bảo mật | Mẹ Mây');
    expect(canonical()).toBe('https://memaybooks.com/chinh-sach-bao-mat');
    expect(el.textContent).toContain('Ngày hiệu lực: ' + POLICY_EFFECTIVE_DATE);
    expect(el.textContent).toContain('J&T hoặc SPX');
    expect(el.textContent).toContain('1 năm sau đơn cuối');
    expect(el.textContent).toContain('lịch sử tìm kiếm và lựa chọn hiển thị (ngôn ngữ, sáng/tối, tiếng của clip live) chỉ lưu trên trình duyệt');
    expect(el.textContent).toContain('Fanpage Facebook');
    expect(el.textContent).toContain('Meta');
  });

  it('says that receipts go to an outside service, right after what is stored', () => {
    const { el, fixture } = render();
    const orders = () => [...el.querySelectorAll('li')].map((li) => li.textContent!.trim());
    const vi = 'Ảnh xác nhận chuyển khoản được gửi tới dịch vụ bên ngoài để đọc số tiền. Hoàn toàn không dùng vì mục đích khác.';
    expect(orders()).toContain(vi);
    expect(orders()[orders().indexOf(vi) - 1]).toContain('ảnh xác nhận chuyển khoản');
    expect(orders()).toContain('Ngoài các trường hợp nêu trên, thông tin chỉ nhân viên tiệm có tài khoản quản trị mới xem được.');
    TestBed.inject(PublicI18n).setLang('en-US');
    fixture.detectChanges();
    const en = 'Transfer confirmation images are sent to an external service to read the amount. They are never used for any other purpose.';
    expect(orders()).toContain(en);
    expect(orders()[orders().indexOf(en) - 1]).toContain('transfer confirmation images');
    expect(orders()).toContain('Except as described above, order records are accessible only to authorized shop staff with admin accounts.');
  });

  it('asks before clearing and does nothing when declined', async () => {
    clear.mockClear();
    const { el, fixture } = render();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    button(el).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(clear).not.toHaveBeenCalled();
    expect(el.textContent).not.toContain('Đã xoá dữ liệu trên thiết bị này');
  });

  it('clears once and confirms when accepted', async () => {
    clear.mockClear();
    const { el, fixture } = render();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    button(el).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe('Đã xoá dữ liệu trên thiết bị này.');
  });

  it('says when the browser kept some data', async () => {
    clear.mockClear();
    clear.mockReturnValueOnce(false);
    const { el, fixture } = render();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    button(el).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Chưa xoá được hết dữ liệu. Bạn thử xoá dữ liệu duyệt web của trình duyệt nhé.',
    );
  });

  it('renders English privacy policy and resets language immediately when clearing device data', async () => {
    const { el, fixture } = renderPolicy(PrivacyPage);
    const i18n = TestBed.inject(PublicI18n);
    i18n.setLang('en-US');
    fixture.detectChanges();

    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Privacy Policy');
    expect(document.title).toBe('Privacy Policy | Mẹ Mây');
    expect(el.textContent).toContain('Effective date: ' + i18n.formatPolicyDate(POLICY_EFFECTIVE_DATE));
    expect(el.textContent).toContain('display preferences (language, light/dark theme, live clip sound) are stored only in your browser');
    const clearBtn = [...el.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Delete data on this device',
    )!;
    expect(clearBtn).toBeTruthy();

    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    clearBtn.click();
    await fixture.whenStable();
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Delete data on this device?', yes: 'Delete data', no: 'Go back', danger: true }));
    fixture.detectChanges();

    expect(i18n.lang()).toBe('vi');
    expect(localStorage.getItem(UI_LANG_KEY)).toBeNull();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Chính sách bảo mật');
    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Đã xoá dữ liệu trên thiết bị này.',
    );
  });
});
