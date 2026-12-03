import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, inject, ElementRef, effect, input, afterNextRender, viewChild, OnDestroy } from '@angular/core';
import type { Chart, Plugin } from 'chart.js';
import { vnd } from '../orders/order-values';
import { Point } from './dashboard-models';
import { CREATE_CHART, BLUE, GRAY, GRID, MUTED, animation, dayLabel, fullDay, shortMoney } from './chart-options';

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

@Component({
  selector: 'app-revenue-chart',
  template: `
    <div class="box"><canvas #canvas aria-hidden="true"></canvas></div>
    <div class="sr-only">
      <table>
        <caption>Doanh thu theo {{ weekly() ? 'tuần' : 'ngày' }}</caption>
        <thead><tr><th>{{ weekly() ? 'Tuần từ' : 'Ngày' }}</th><th>Kỳ này</th><th>Kỳ trước</th></tr></thead>
        <tbody>
          @for (p of points(); track p.date) {
            <tr><td>{{ day(p.date) }}</td><td>{{ money(p.value) }}</td><td>{{ money(p.previous) }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; flex: 1; min-height: 240px; }
    .box { position: relative; flex: 1; min-height: 240px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class RevenueChart implements OnDestroy {
  readonly points = input.required<Point[]>();
  readonly weekly = input(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly createChart = inject(CREATE_CHART);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private chart?: Chart;
  readonly money = vnd;
  readonly day = fullDay;

  constructor() {
    afterNextRender(() => {
      if (!this.browser) return;
      this.chart = this.createChart(this.canvas().nativeElement, {
        type: 'line',
        data: this.data(),
        plugins: [crosshair],
        options: {
          maintainAspectRatio: false,
          animation: animation(),
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              mode: 'index',
              intersect: false,
              callbacks: {
                title: (items) => (items[0] ? this.labelOf(items[0].dataIndex) : ''),
                label: (item) => `${item.dataset.label}: ${vnd(item.parsed.y ?? 0)}`,
              },
            },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: MUTED, maxTicksLimit: 8 } },
            y: { beginAtZero: true, grid: { color: GRID }, border: { display: false }, ticks: { color: MUTED, callback: (v) => shortMoney(Number(v)) } },
          },
        },
      });
    });
    effect(() => {
      const next = this.data();
      if (!this.chart) return;
      this.chart.data = next;
      this.chart.update();
    });
  }

  ngOnDestroy() {
    this.chart?.destroy();
  }

  private labelOf(i: number) {
    const date = this.points()[i]?.date ?? '';
    return (this.weekly() ? 'Tuần từ ' : '') + fullDay(date);
  }

  private data() {
    const pts = this.points();
    return {
      labels: pts.map((p) => dayLabel(p.date)),
      datasets: [
        {
          label: 'Kỳ này',
          data: pts.map((p) => p.value),
          borderColor: BLUE,
          borderWidth: 2,
          tension: 0.4,
          cubicInterpolationMode: 'monotone' as const,
          pointRadius: 0,
          pointHoverRadius: 4,
          fill: true,
          backgroundColor: (ctx: { chart: Chart }) => {
            const { ctx: c, chartArea } = ctx.chart;
            if (!chartArea) return 'rgba(37,125,224,0.2)';
            const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            g.addColorStop(0, 'rgba(37,125,224,0.2)');
            g.addColorStop(1, 'rgba(37,125,224,0)');
            return g;
          },
        },
        {
          label: 'Kỳ trước',
          data: pts.map((p) => p.previous),
          borderColor: GRAY,
          borderWidth: 2,
          tension: 0.4,
          cubicInterpolationMode: 'monotone' as const,
          pointRadius: 0,
          pointHoverRadius: 3,
          fill: false,
        },
      ],
    };
  }
}
