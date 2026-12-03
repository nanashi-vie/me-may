import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendStatus } from '../outage/backend-status';
import { MetricsBeacon } from './metrics-beacon';

describe('MetricsBeacon', () => {
  const outage = signal<unknown>(null);
  let beacon: ReturnType<typeof vi.fn>;

  function make(platform = 'browser') {
    TestBed.configureTestingModule({ providers: [
      { provide: PLATFORM_ID, useValue: platform },
      { provide: BackendStatus, useValue: { outage } },
    ] });
    return TestBed.inject(MetricsBeacon);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T05:00:00Z'));
    outage.set(null);
    localStorage.clear();
    beacon = vi.fn(() => true);
    Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true, writable: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('sends one visit per shop day', () => {
    const m = make();
    m.visit(); m.visit(); m.visit();
    expect(beacon).toHaveBeenCalledTimes(1);
    expect(beacon).toHaveBeenCalledWith('/api/v1/metrics/visit');
    vi.setSystemTime(new Date('2026-12-04T05:00:00Z'));
    m.visit();
    expect(beacon).toHaveBeenCalledTimes(2);
  });

  it('sends one view per book per day', () => {
    const m = make();
    m.bookView('MM0001'); m.bookView('MM0001'); m.bookView('MM 0002/x');
    expect(beacon).toHaveBeenCalledTimes(2);
    expect(beacon).toHaveBeenCalledWith('/api/v1/metrics/book-views/MM0001');
    expect(beacon).toHaveBeenCalledWith('/api/v1/metrics/book-views/MM%200002%2Fx');
  });

  it('dedupes across instances through storage', () => {
    make().visit();
    TestBed.resetTestingModule();
    make().visit();
    expect(beacon).toHaveBeenCalledTimes(1);
  });

  it('does nothing on the server', () => {
    const m = make('server');
    m.visit(); m.bookView('MM0001');
    expect(beacon).not.toHaveBeenCalled();
  });

  it('does nothing during outage', () => {
    outage.set({ since: 1, code: 502 });
    const m = make();
    m.visit(); m.bookView('MM0001');
    expect(beacon).not.toHaveBeenCalled();
  });

  it('survives blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error('denied'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('denied'); });
    const m = make();
    expect(() => { m.visit(); m.visit(); m.bookView('MM0001'); m.bookView('MM0001'); }).not.toThrow();
    expect(beacon).toHaveBeenCalledTimes(2);
  });

  it('falls back to fetch keepalive and swallows network errors', async () => {
    Object.defineProperty(navigator, 'sendBeacon', { value: undefined, configurable: true, writable: true });
    const fetchMock = vi.fn(() => Promise.reject(new Error('offline')));
    vi.stubGlobal('fetch', fetchMock);
    const m = make();
    expect(() => m.visit()).not.toThrow();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/metrics/visit', { method: 'POST', keepalive: true });
    await Promise.resolve();
    vi.unstubAllGlobals();
  });
});
