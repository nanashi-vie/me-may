import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeviceData, DEVICE_DATA_KEYS } from './device-data';
import { WishlistStore, WISHLIST_STORAGE } from '../features/wishlist/wishlist-store';

describe('DeviceData', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  function setup() {
    TestBed.configureTestingModule({
      providers: [{ provide: WISHLIST_STORAGE, useValue: () => localStorage }],
    });
    const wishlist = TestBed.inject(WishlistStore);
    wishlist.initialize();
    return { data: TestBed.inject(DeviceData), wishlist };
  }

  it('removes customer keys and keeps admin hint', () => {
    for (const key of DEVICE_DATA_KEYS) localStorage.setItem(key, 'x');
    localStorage.setItem('memay.wishlist.v1', '["MM-000001"]');
    localStorage.setItem('memay.admin.v1', '1');
    const { data, wishlist } = setup();
    expect(wishlist.codes()).toEqual(['MM-000001']);
    expect(data.clear()).toBe(true);
    for (const key of DEVICE_DATA_KEYS) expect(localStorage.getItem(key), key).toBeNull();
    expect(localStorage.getItem('memay.admin.v1')).toBe('1');
    expect(wishlist.codes()).toEqual([]);
    expect([...DEVICE_DATA_KEYS].sort()).toEqual([
      'memay.live.v1',
      'memay.metrics.views.v1',
      'memay.metrics.visit.v1',
      'memay.searchHistory.v1',
      'memay.theme.v1',
      'memay.uiLang.v1',
      'memay.wishlist.v1',
    ]);
  });

  it('returns false without throwing when storage throws', () => {
    const { data } = setup();
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => data.clear()).not.toThrow();
    expect(data.clear()).toBe(false);
  });
});
