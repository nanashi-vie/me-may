import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, inject, ElementRef, effect, input, afterNextRender, viewChild, OnDestroy } from '@angular/core';
import type { Chart } from 'chart.js';
import { Point } from './dashboard-models';
import { CREATE_CHART, BLUE, animation, fullDay } from './chart-options';

@Component({
  selector: 'app-visit-sparkline',
  template: `
    <div class="box"><canvas #canvas aria-hidden="true"></canvas></div>
    <div class="sr-only">
      <table>
        <caption>Lượt truy cập theo ngày</caption>
        <thead><tr><th>Ngày</th><th>Lượt truy cập</th></tr></thead>
        <tbody>
          @for (p of points(); track p.date) {
            <tr><td>{{ day(p.date) }}</td><td>{{ p.value }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .box { position: relative; height: 70px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class VisitSparkline implements OnDestroy {
  readonly points = input.required<Point[]>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly createChart = inject(CREATE_CHART);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private chart?: Chart;
  readonly day = fullDay;

  constructor() {
    afterNextRender(() => {
      if (!this.browser) return;
      this.chart = this.createChart(this.canvas().nativeElement, {
        type: 'line',
        data: this.data(),
        options: {
          maintainAspectRatio: false,
          animation: animation(),
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
          scales: { x: { display: false }, y: { display: false, beginAtZero: true } },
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

  private data() {
    const pts = this.points();
    return {
      labels: pts.map((p) => p.date),
      datasets: [{ data: pts.map((p) => p.value), borderColor: BLUE, borderWidth: 2, tension: 0.4, pointRadius: 0 }],
    };
  }
}
