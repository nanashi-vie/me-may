import { InjectionToken } from '@angular/core';
import { createChart } from './chart-setup';

/** Injectable so tests can swap the canvas-bound factory out. */
export const CREATE_CHART = new InjectionToken<typeof createChart>('CREATE_CHART', { factory: () => createChart });

export const BLUE = '#257DE0';
export const GRAY = '#C4C9D2';
export const GRID = '#EAECF0';
export const MUTED = '#667085';

/** Chart.js animations are skipped when the visitor asks for reduced motion. */
export const animation = (): false | undefined =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? false : undefined;

/** Axis money label: 1200000 -> "1,2tr", 500000 -> "500k". */
export function shortMoney(value: number): string {
  const trim = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
  if (Math.abs(value) >= 1_000_000) return trim(value / 1_000_000) + 'tr';
  if (Math.abs(value) >= 1_000) return trim(value / 1_000) + 'k';
  return String(value);
}

/** yyyy-MM-dd -> dd/MM */
export const dayLabel = (date: string) => date.slice(8, 10) + '/' + date.slice(5, 7);
export const fullDay = (date: string) => dayLabel(date) + '/' + date.slice(0, 4);
