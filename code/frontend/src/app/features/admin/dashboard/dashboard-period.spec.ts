import { convertToParamMap } from '@angular/router';
import { periodFromQuery } from './dashboard-period';

const now = new Date('2026-12-03T05:00:00Z');
const at = (q: Record<string, string>) => periodFromQuery(convertToParamMap(q), now);

describe('periodFromQuery', () => {
  it('defaults to this month up to today', () => {
    expect(at({})).toEqual({ key: 'thang-nay', from: '2026-12-01', to: '2026-12-03' });
  });
  it('covers the whole previous month', () => {
    expect(at({ ky: 'thang-truoc' })).toEqual({ key: 'thang-truoc', from: '2026-11-01', to: '2026-11-30' });
  });
  it('counts today in rolling windows', () => {
    expect(at({ ky: '7-ngay' })).toEqual({ key: '7-ngay', from: '2026-11-27', to: '2026-12-03' });
    expect(at({ ky: '30-ngay' })).toEqual({ key: '30-ngay', from: '2026-11-04', to: '2026-12-03' });
  });
  it('accepts a valid custom range', () => {
    expect(at({ ky: 'tuy-chon', tu: '2026-11-10', den: '2026-11-20' }))
      .toEqual({ key: 'tuy-chon', from: '2026-11-10', to: '2026-11-20' });
  });
  it('falls back to this month on missing, reversed, future or unknown input', () => {
    const month = { key: 'thang-nay', from: '2026-12-01', to: '2026-12-03' };
    expect(at({ ky: 'tuy-chon', tu: '2026-11-10' })).toEqual(month);
    expect(at({ ky: 'tuy-chon', tu: '2026-11-20', den: '2026-11-10' })).toEqual(month);
    expect(at({ ky: 'tuy-chon', tu: '2026-11-20', den: '2026-12-04' })).toEqual(month);
    expect(at({ ky: 'tuy-chon', tu: '2026-02-31', den: '2026-03-02' })).toEqual(month);
    expect(at({ ky: 'tuy-chon', tu: '2026-13-01', den: '2026-11-20' })).toEqual(month);
    expect(at({ ky: 'xyz' })).toEqual(month);
  });
  it('uses the shop day near midnight UTC', () => {
    expect(periodFromQuery(convertToParamMap({}), new Date('2026-11-30T18:00:00Z')).to).toBe('2026-12-01');
  });
});
