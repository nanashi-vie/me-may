import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FlashSalePage } from './flash-sale-page';
import { PublicApi } from '../public-api';
import { PublicClock } from '../public-clock';
import { FlashSale } from '../public.models';
import { COMMUNITY_URL } from '../../home/community-dialog/community-dialog';

// 19:00 Asia/Ho_Chi_Minh, Friday 12/12/2025.
const SERVER_NOW = '2025-12-12T12:00:00Z';
const STARTS_AT = '2025-12-12T13:00:00Z';

function setup(response: FlashSale) {
  const sale = vi.fn(() => of(response));
  const now = signal(Date.parse(SERVER_NOW));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: PublicApi, useValue: { sale } },
      { provide: PublicClock, useValue: { now, align: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(FlashSalePage);
  fixture.detectChanges();
  return { fixture, sale, now, el: fixture.nativeElement as HTMLElement };
}

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();

describe('FlashSalePage coming-soon states', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the upcoming campaign without books or prices', () => {
    const { el } = setup({
      serverNow: SERVER_NOW,
      endsAt: null,
      items: [],
      upcoming: { name: 'Sale cuối tuần', startsAt: STARTS_AT },
    });
    expect(text(el.querySelector('h1'))).toBe('Flash Sale');
    expect(text(el.querySelector('.sale-state h2'))).toBe('Sắp mở: Sale cuối tuần');
    expect(text(el.querySelector('.sale-start'))).toBe('Bắt đầu lúc 20:00, thứ Sáu 12/12');
    expect(text(el.querySelector('.sale-state .countdown-boxes'))).toContain('00');
    expect(el.querySelectorAll('.sale-state .time-box').length).toBe(4);
    expect(text(el.querySelector('.sale-state .countdown-boxes'))?.replace(/[^0-9]/g, '')).toBe(
      '00010000',
    );
    expect(el.querySelector('app-book-card')).toBeNull();
    const zalo = el.querySelector<HTMLAnchorElement>('a.zalo-follow')!;
    expect(text(zalo)).toBe('Theo dõi nhóm Zalo để nhận thông báo');
    expect(zalo.href).toBe(COMMUNITY_URL);
    expect(zalo.target).toBe('_blank');
    expect(text(el.querySelector('a[href="/sach"]'))).toBe('Khám phá tất cả sách →');
  });

  it('shows the come-back state when nothing is scheduled', () => {
    const { el } = setup({ serverNow: SERVER_NOW, endsAt: null, items: [], upcoming: null });
    expect(text(el.querySelector('.sale-state h2'))).toBe('Flash Sale sẽ sớm quay lại');
    expect(el.querySelector('.sale-state .countdown-boxes')).toBeNull();
    expect(el.querySelector<HTMLAnchorElement>('a.zalo-follow')!.href).toBe(COMMUNITY_URL);
    expect(text(el.querySelector('a[href="/sach"]'))).toBe('Khám phá tất cả sách →');
    expect(el.querySelector('app-book-card')).toBeNull();
  });

  it('re-fetches once, 1–3 s after the countdown reaches the start time', () => {
    vi.useFakeTimers();
    const { fixture, sale, now } = setup({
      serverNow: SERVER_NOW,
      endsAt: null,
      items: [],
      upcoming: { name: 'Sale cuối tuần', startsAt: STARTS_AT },
    });
    expect(sale).toHaveBeenCalledTimes(1);
    now.set(Date.parse(STARTS_AT));
    fixture.detectChanges();
    vi.advanceTimersByTime(999);
    expect(sale).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2001);
    expect(sale).toHaveBeenCalledTimes(2);
    // Unchanged response: the same boundary must not trigger another request.
    now.set(Date.parse(STARTS_AT) + 5000);
    fixture.detectChanges();
    vi.advanceTimersByTime(10_000);
    expect(sale).toHaveBeenCalledTimes(2);
  });
});
