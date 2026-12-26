import { shopDay } from '../../../shared/date-presets/date-presets';

export type PeriodKey = 'thang-nay' | 'thang-truoc' | '7-ngay' | '30-ngay' | 'tuy-chon';
export interface Period { key: PeriodKey; from: string; to: string }

export const PERIOD_OPTIONS: readonly { key: PeriodKey; label: string }[] = [
  { key: 'thang-nay', label: 'Tháng này' },
  { key: 'thang-truoc', label: 'Tháng trước' },
  { key: '7-ngay', label: '7 ngày' },
  { key: '30-ngay', label: '30 ngày' },
  { key: 'tuy-chon', label: 'Tùy chọn' },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const utc = (day: string) => new Date(day + 'T00:00:00Z');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (day: string, days: number) => {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
};
const validDay = (v: string | null) => !!v && ISO.test(v) && !isNaN(utc(v).getTime()) && iso(utc(v)) === v;

/** Resolves the `ky`/`tu`/`den` query to a shop-day range; anything odd falls back to this month. */
export function periodFromQuery(
  params: { get(name: string): string | null },
  now = new Date(),
): Period {
  const today = shopDay(now);
  const month = { key: 'thang-nay' as const, from: today.slice(0, 8) + '01', to: today };
  switch (params.get('ky')) {
    case 'thang-truoc': {
      const last = shift(month.from, -1);
      return { key: 'thang-truoc', from: last.slice(0, 8) + '01', to: last };
    }
    case '7-ngay':
      return { key: '7-ngay', from: shift(today, -6), to: today };
    case '30-ngay':
      return { key: '30-ngay', from: shift(today, -29), to: today };
    case 'tuy-chon': {
      const from = params.get('tu');
      const to = params.get('den');
      return validDay(from) && validDay(to) && from! <= to! && to! <= today
        ? { key: 'tuy-chon', from: from!, to: to! }
        : month;
    }
    default:
      return month;
  }
}
