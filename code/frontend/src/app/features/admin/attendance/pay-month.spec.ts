import { expect, it } from 'vitest';
import { defaultPayMonth, payMonthRange, payMonths } from './pay-month';

const ranges = (today: string) => payMonths(today).map(({ key, from, to }) => ({ key, from, to }));

it('lists this, last and prior pay months on the 10th', () => {
  expect(ranges('2026-12-10')).toEqual([
    { key: 'this', from: '2026-11-11', to: '2026-12-10' },
    { key: 'last', from: '2026-10-11', to: '2026-11-10' },
    { key: 'prior', from: '2026-09-11', to: '2026-10-10' },
  ]);
  expect(payMonths('2026-12-10').map((month) => month.label)).toEqual([
    'Tháng này · 11/11 – 10/12', 'Tháng trước · 11/10 – 10/11', 'Tháng trước nữa · 11/09 – 10/10',
  ]);
  expect(defaultPayMonth('2026-12-10')).toBe('this');
});

it('starts a new pay month on the 11th, across the year end', () => {
  expect(ranges('2026-12-15')[0]).toEqual({ key: 'this', from: '2026-12-11', to: '2027-01-10' });
  expect(payMonths('2026-12-15')[0].label).toBe('Tháng này · 11/12 – 10/01');
  expect(defaultPayMonth('2026-12-15')).toBe('last');
  expect(ranges('2027-01-01')[0]).toEqual({ key: 'this', from: '2026-12-11', to: '2027-01-10' });
  expect(defaultPayMonth('2027-01-01')).toBe('this');
  expect(ranges('2027-01-31')[0]).toEqual({ key: 'this', from: '2027-01-11', to: '2027-02-10' });
  expect(defaultPayMonth('2027-01-31')).toBe('last');
});

it('shows the days of a pay month named after the month it ends in', () => {
  expect(payMonthRange('2026-12')).toBe('11/11 – 10/12');
  expect(payMonthRange('2027-01')).toBe('11/12 – 10/01');
});
