import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, inject, ElementRef, effect, input, afterNextRender, viewChild, OnDestroy } from '@angular/core';
import type { Chart } from 'chart.js';
import { TrafficPoint } from './dashboard-models';
import { CREATE_CHART, BLUE, GRID, MUTED, ORANGE, animation, crosshair, dayLabel, fullDay } from './chart-options';

const count = (n: number) => n.toLocaleString('vi-VN');
/** Legend and tooltip follow draw `order` (line on top); list visits first anyway. */
const byDataset = (a: { datasetIndex?: number }, b: { datasetIndex?: number }) => (a.datasetIndex ?? 0) - (b.datasetIndex ?? 0);

@Component({
  selector: 'app-traffic-chart',
  template: `
    <div class="box"><canvas #canvas aria-hidden="true"></canvas></div>
    <div class="sr-only">
      <table>
        <caption>Truy cập và lượt xem sách theo {{ weekly() ? 'tuần' : 'ngày' }}</caption>
        <thead><tr><th>{{ weekly() ? 'Tuần từ' : 'Ngày' }}</th><th>Lượt truy cập</th><th>Lượt xem sách</th></tr></thead>
        <tbody>
          @for (p of points(); track p.date) {
            <tr><td>{{ day(p.date) }}</td><td>{{ count(p.visits) }}</td><td>{{ count(p.bookViews) }}</td></tr>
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
export class TrafficChart implements OnDestroy {
  readonly points = input.required<TrafficPoint[]>();
  readonly weekly = input(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly createChart = inject(CREATE_CHART);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private chart?: Chart;
  readonly day = fullDay;
  readonly count = count;

  constructor() {
    afterNextRender(() => {
      if (!this.browser) return;
      this.chart = this.createChart(this.canvas().nativeElement, {
        type: 'bar',
        data: this.data(),
        plugins: [crosshair],
        options: {
          maintainAspectRatio: false,
          animation: animation(),
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: true, position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8, color: MUTED, sort: byDataset } },
            tooltip: {
              mode: 'index',
              intersect: false,
              itemSort: byDataset,
              callbacks: {
                title: (items) => (items[0] ? this.labelOf(items[0].dataIndex) : ''),
                label: (item) => `${item.dataset.label}: ${count(item.parsed.y ?? 0)}`,
              },
            },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: MUTED, maxTicksLimit: 8 } },
            y: { beginAtZero: true, grid: { color: GRID }, border: { display: false }, ticks: { color: MUTED, precision: 0 } },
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
          type: 'bar' as const,
          label: 'Lượt truy cập',
          data: pts.map((p) => p.visits),
          backgroundColor: BLUE,
          borderRadius: 3,
          order: 1,
        },
        {
          type: 'line' as const,
          label: 'Lượt xem sách',
          data: pts.map((p) => p.bookViews),
          borderColor: ORANGE,
          backgroundColor: ORANGE,
          borderWidth: 2,
          tension: 0.4,
          cubicInterpolationMode: 'monotone' as const,
          pointRadius: 0,
          pointHoverRadius: 4,
          order: 0,
        },
      ],
    };
  }
}
