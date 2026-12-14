import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AboutPage } from './about-page';
import { PublicApi, PUBLIC_SITE_ORIGIN } from '../../catalogue/public-api';
import { ContactConfig } from '../../catalogue/public.models';
import { SHOP_ADDRESS } from '../shop-info';
import { SHOP_ZALO_URL } from '../../../core/outage/outage-page';
import { COMMUNITY_URL } from '../../home/community-dialog/community-dialog';

describe('AboutPage', () => {
  function render(contact: PublicApi['contact']) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PUBLIC_SITE_ORIGIN, useValue: 'https://memaybooks.com' },
        { provide: PublicApi, useValue: { contact } },
      ],
    });
    const fixture = TestBed.createComponent(AboutPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const ok = (c: Partial<ContactConfig> = {}) => () => of({ hotlineUrl: null, groupUrl: null, ...c } as ContactConfig);
  const zalo = (el: HTMLElement) => [...el.querySelectorAll('a')].find((a) => a.textContent?.trim() === 'Nhắn Zalo cho tiệm')!;
  const group = (el: HTMLElement) =>
    [...el.querySelectorAll('a')].find((a) => a.textContent?.includes('Tham gia cộng đồng Zalo'))!;

  it('renders approved sections', () => {
    const el = render(ok());
    expect(el.querySelector('.eyebrow')?.textContent?.trim()).toBe('Tiệm sách Mẹ Mây');
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Về Mẹ Mây');
    expect([...el.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual([
      'Điều Mẹ Mây cam kết',
      'Nhắn tiệm nhé.',
      'Địa chỉ tiệm',
      'Theo dõi Mẹ Mây',
      'Chính sách',
    ]);
    expect(el.textContent).toContain('Mẹ Mây là tiệm sách ngoại văn đã qua sử dụng cho bé.');
    expect(el.textContent).toContain(SHOP_ADDRESS);
    expect(el.textContent).toContain('Bạn nhắn tiệm trước khi ghé để tiệm chuẩn bị sách bạn muốn xem.');
    expect(el.textContent).toContain('Tiệm trả lời Zalo và hotline từ 8:30 đến 20:30 mỗi ngày.');
    for (const href of ['tel:0966075005', 'tel:0703260005', 'mailto:support@memaybooks.com'])
      expect(el.querySelector(`a[href="${href}"]`), href).not.toBeNull();
    for (const href of ['/chinh-sach-bao-mat', '/dieu-khoan-su-dung', '/van-chuyen-doi-tra'])
      expect(el.querySelector(`a[href="${href}"]`), href).not.toBeNull();
    for (const href of ['https://www.facebook.com/sachngoaivanmemay/', 'https://www.threads.com/@sachngoaivanmemay', 'https://www.tiktok.com/@andamdaily'])
      expect(el.querySelector(`a[href="${href}"]`), href).not.toBeNull();
    expect(el.textContent).not.toContain('Website không giữ sách');
  });

  it('uses contact links when present', () => {
    const el = render(ok({ hotlineUrl: 'https://zalo.me/0966075005', groupUrl: 'https://zalo.me/g/abc' }));
    expect(zalo(el).getAttribute('href')).toBe('https://zalo.me/0966075005');
    expect(group(el).getAttribute('href')).toBe('https://zalo.me/g/abc');
  });

  it('falls back to shop links when contact fails', () => {
    const el = render(() => throwError(() => new Error('503')));
    expect(zalo(el).getAttribute('href')).toBe(SHOP_ZALO_URL);
    expect(group(el).getAttribute('href')).toBe(COMMUNITY_URL);
  });

  it('sets metadata', () => {
    render(ok());
    expect(document.title).toBe('Về chúng tôi | Mẹ Mây');
    expect(document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href).toBe('https://memaybooks.com/ve-chung-toi');
  });
});
