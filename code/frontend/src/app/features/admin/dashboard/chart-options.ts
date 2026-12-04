import { InjectionToken } from '@angular/core';
import type { Plugin } from 'chart.js';
import { createChart } from './chart-setup';

/** Injectable so tests can swap the canvas-bound factory out. */
export const CREATE_CHART = new InjectionToken<typeof createChart>('CREATE_CHART', { factory: () => createChart });

export const BLUE = '#257DE0';
export const GRAY = '#C4C9D2';
export const GRID = '#EAECF0';
export const MUTED = '#667085';
export const ORANGE = '#F79009';

/** Vertical crosshair at the hovered index (only while the tooltip is active). */
export const crosshair: Plugin = {
  id: 'crosshair',
  afterDatasetsDraw(chart) {
    const active = chart.tooltip?.getActiveElements?.() ?? [];
    if (!active.length) return;
    const { ctx, chartArea } = chart;
    const x = active[0].element.x;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.lineWidth = 1;
    ctx.strokeStyle = GRAY;
    ctx.stroke();
    ctx.restore();
  },
};

/** Chart.js animations are skipped when the visitor asks for reduced motion. */
export const animation = (): false | undefined =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? false : undefined;

/**
 * Compact VND (spec §5), rounded half up on integers: 850000 -> "850k", 8410000 -> "8tr4", 1230000000 -> "1tỷ2".
 * Rounding that reaches the next tier is written in that tier (999600 -> "1tr").
 */
export function shortMoney(value: number): string {
  const v = Math.round(value);
  if (Math.abs(v) < 1_000) return v + 'đ';
  const tenths = (n: number, unit: string) => Math.floor(n / 10) + unit + (n % 10 ? n % 10 : '');
  const thousands = Math.floor((v + 500) / 1_000);
  if (thousands < 1_000) return thousands + 'k';
  const hundredK = Math.floor((v + 50_000) / 100_000);
  if (hundredK < 10_000) return tenths(hundredK, 'tr');
  return tenths(Math.floor((v + 50_000_000) / 100_000_000), 'tỷ');
}

/** yyyy-MM-dd -> dd/MM */
export const dayLabel = (date: string) => date.slice(8, 10) + '/' + date.slice(5, 7);
export const fullDay = (date: string) => dayLabel(date) + '/' + date.slice(0, 4);
