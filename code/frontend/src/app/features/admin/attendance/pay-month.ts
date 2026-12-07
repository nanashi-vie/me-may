/** A pay month runs from the 11th of one calendar month to this day of the next. */
export const PAY_MONTH_END_DAY = 10;

export type PayMonthKey = 'this' | 'last' | 'prior';
export interface PayMonth {
  key: PayMonthKey;
  label: string;
  from: string;
  to: string;
}

const names: Record<PayMonthKey, string> = { this: 'Tháng này', last: 'Tháng trước', prior: 'Tháng trước nữa' };

/** `index` counts months from year 0: the ISO date of `day` in that month. */
function date(index: number, day: number) {
  const month = String(index % 12 + 1).padStart(2, '0');
  return `${Math.floor(index / 12)}-${month}-${String(day).padStart(2, '0')}`;
}

function short(day: string) {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

/** The pay month containing `today` (YYYY-MM-DD) and the two before it. */
export function payMonths(today: string): PayMonth[] {
  const [year, month, day] = today.split('-').map(Number);
  const end = year * 12 + month - 1 + (day > PAY_MONTH_END_DAY ? 1 : 0);
  return (['this', 'last', 'prior'] as const).map((key, back) => {
    const from = date(end - back - 1, PAY_MONTH_END_DAY + 1);
    const to = date(end - back, PAY_MONTH_END_DAY);
    return { key, label: `${names[key]} · ${short(from)} – ${short(to)}`, from, to };
  });
}

/** Days 1–10 preselect the pay month in progress; later days preselect the one that just closed. */
export function defaultPayMonth(today: string): 'this' | 'last' {
  return Number(today.slice(8, 10)) <= PAY_MONTH_END_DAY ? 'this' : 'last';
}
