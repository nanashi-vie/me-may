import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, inject, ElementRef, effect, input, afterNextRender, viewChild, OnDestroy } from '@angular/core';
import type { Chart } from 'chart.js';
import { CREATE_CHART, BLUE, GRAY, MUTED, animation } from './chart-options';

const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

@Component({
  selector: 'app-weekday-chart',
  template: `
    <div class="box"><canvas #canvas aria-hidden="true"></canvas></div>
    <div class="sr-only">
      <table>
        <caption>Số sách bán theo thứ trong tuần</caption>
        <thead><tr><th>Thứ</th><th>Số cuốn</th></tr></thead>
        <tbody>
          @for (n of books(); track $index) {
            <tr><td>{{ days[$index] }}</td><td>{{ n }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .box { position: relative; height: 110px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class WeekdayChart implements OnDestroy {
  readonly books = input.required<number[]>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly createChart = inject(CREATE_CHART);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private chart?: Chart;
  readonly days = DAYS;

  constructor() {
    afterNextRender(() => {
      if (!this.browser) return;
      this.chart = this.createChart(this.canvas().nativeElement, {
        type: 'bar',
        data: this.data(),
        options: {
          maintainAspectRatio: false,
          animation: animation(),
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, border: { display: false }, ticks: { color: MUTED } },
            y: { display: false, beginAtZero: true },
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

  private data() {
    const b = this.books();
    const max = Math.max(...b);
    const top = b.indexOf(max);
    return {
      labels: DAYS,
      datasets: [{ label: 'Số cuốn', data: b, borderRadius: 6, backgroundColor: b.map((_, i) => (max > 0 && i === top ? BLUE : GRAY)) }],
    };
  }
}
