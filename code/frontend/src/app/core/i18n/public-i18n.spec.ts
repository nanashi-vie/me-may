import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EN_MESSAGES, PublicI18n, UI_LANG_KEY, VI_MESSAGES } from './public-i18n';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe('PublicI18n', () => {
  afterEach(() => {
    localStorage.removeItem(UI_LANG_KEY);
    vi.restoreAllMocks();
  });

  it('defaults to vi even when navigator.language is English and persists setLang/reset', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    const i18n = TestBed.inject(PublicI18n);
    expect(i18n.lang()).toBe('vi');
    expect(i18n.isEn()).toBe(false);
    expect(i18n.t().layout.navHome).toBe('Trang chủ');

    i18n.setLang('en-US');
    expect(i18n.lang()).toBe('en-US');
    expect(i18n.isEn()).toBe(true);
    expect(i18n.t().layout.navHome).toBe('Home');
    expect(localStorage.getItem(UI_LANG_KEY)).toBe('en-US');

    i18n.reset();
    expect(i18n.lang()).toBe('vi');
    expect(localStorage.getItem(UI_LANG_KEY)).toBeNull();
  });

  it('loads saved en-US preference after render when present in storage', () => {
    localStorage.setItem(UI_LANG_KEY, 'en-US');
    TestBed.resetTestingModule();
    const i18n = TestBed.inject(PublicI18n);
    TestBed.tick();
    expect(i18n.lang()).toBe('en-US');
    expect(i18n.t().catalogue.contactShop).toBe('Contact Shop');
  });

  it('formats prices, taxonomy labels, shelf titles, dates and shop address in both languages', () => {
    const i18n = TestBed.inject(PublicI18n);
    expect(i18n.formatPrice(120000)).toContain('120.000');
    expect(i18n.formatPriceRange(120000, 150000)).toContain('120.000 - 150.000');
    expect(i18n.shelfTitle({ title: 'Sách mới đăng', href: '/sach' })).toBe('Sách mới đăng');
    expect(i18n.formatPolicyDate('14/12/2026')).toBe('14/12/2026');

    i18n.setLang('en-US');
    expect(i18n.formatPrice(120000)).toBe('120,000 VND');
    expect(i18n.formatPrice(null)).toBe('—');
    expect(i18n.formatPriceRange(120000, 150000)).toBe('120,000 – 150,000 VND');
    expect(i18n.formatPriceRange(120000, 120000)).toBe('120,000 VND');
    expect(i18n.categoryLabel('BOARD_BOOK')).toBe('Board Books');
    expect(i18n.categoryLabel('READING_PRACTICE')).toBe('Early Readers');
    expect(i18n.bindingLabel('PAPERBACK')).toBe('Paperback');
    expect(i18n.bindingLabel('HARDCOVER')).toBe('Hardcover');
    expect(i18n.featureLabel('FLAP', 'Lật mở')).toBe('Lift-the-Flap');
    expect(i18n.mediaLabel('FRONT')).toBe('Front Cover');
    expect(i18n.shelfTitle({ title: 'Sách mới đăng', href: '/sach' })).toBe('New Arrivals');
    expect(i18n.shelfTitle({ title: 'Picture book', href: '/sach?category=PICTURE_BOOK' })).toBe('Picture Books');
    expect(i18n.shelfTitle({ title: 'Khủng long', href: '/chu-de/khung-long' })).toBe('Khủng long');
    expect(i18n.formatPolicyDate('14/12/2026')).toBe('December 14, 2026');
    expect(i18n.shopAddress()).toContain('Dong Hoa Ward, Ho Chi Minh City');
  });

  it('keeps identical message structure between VI_MESSAGES and EN_MESSAGES', () => {
    expect(collectKeys(EN_MESSAGES)).toEqual(collectKeys(VI_MESSAGES));
  });
});
