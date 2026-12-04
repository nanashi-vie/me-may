import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CREATE_CHART, crosshair } from './chart-options';
import { RevenueChart } from './revenue-chart';
import { TrafficChart } from './traffic-chart';
import { WeekdayChart } from './weekday-chart';

const destroy = vi.fn();
const mocked = vi.fn();
const config = () => mocked.mock.calls[0][1] as any;

beforeEach(() => {
  mocked.mockReset();
  destroy.mockReset();
  mocked.mockReturnValue({ destroy, update: vi.fn(), data: {} } as never);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({ providers: [{ provide: CREATE_CHART, useValue: mocked }] });
});
afterEach(() => vi.unstubAllGlobals());

const points = [
  { date: '2026-12-01', value: 1_200_000, previous: 500_000 },
  { date: '2026-12-02', value: 0, previous: 300_000 },
];

function revenue(weekly = false, platform = 'browser') {
  TestBed.overrideProvider(PLATFORM_ID, { useValue: platform });
  const f = TestBed.createComponent(RevenueChart);
  f.componentRef.setInput('points', points);
  f.componentRef.setInput('weekly', weekly);
  f.detectChanges();
  return f;
}

describe('dashboard charts', () => {
  it('revenue renders a hidden table with full-money values', () => {
    const rows = revenue().nativeElement.querySelectorAll('.sr-only table tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('01/12/2026');
    expect(rows[0].textContent).toContain('1.200.000đ');
    expect(rows[0].textContent).toContain('500.000đ');
  });

  it('revenue config: blue filled line, gray previous, index tooltip, short axis labels', () => {
    revenue();
    const c = config();
    expect(c.data.datasets[0].borderColor).toBe('#257DE0');
    expect(c.data.datasets[0].fill).toBe(true);
    expect(c.data.datasets[1].borderColor).toBe('#C4C9D2');
    expect(c.options.plugins.tooltip.mode).toBe('index');
    expect(c.options.plugins.tooltip.intersect).toBe(false);
    expect(c.options.scales.y.ticks.callback(1_200_000)).toBe('1tr2');
    expect(c.options.scales.y.ticks.callback(500_000)).toBe('500k');
    const item = { dataset: { label: 'Kỳ này' }, parsed: { y: 1_200_000 }, dataIndex: 0 };
    expect(c.options.plugins.tooltip.callbacks.label(item)).toBe('Kỳ này: 1.200.000đ');
    expect(c.options.plugins.tooltip.callbacks.title([item])).toBe('01/12/2026');
  });

  it('revenue gradient follows the chart area height', () => {
    revenue();
    const stops: [number, string][] = [];
    const gradient = { addColorStop: (o: number, col: string) => stops.push([o, col]) };
    const createLinearGradient = vi.fn(() => gradient);
    const fill = config().data.datasets[0].backgroundColor({
      chart: { ctx: { createLinearGradient }, chartArea: { top: 10, bottom: 200 } },
    });
    expect(createLinearGradient).toHaveBeenCalledWith(0, 10, 0, 200);
    expect(fill).toBe(gradient);
    expect(stops).toEqual([[0, 'rgba(37,125,224,0.2)'], [1, 'rgba(37,125,224,0)']]);
  });

  it('weekly revenue labels the tooltip by week', () => {
    revenue(true);
    const title = config().options.plugins.tooltip.callbacks.title([{ dataIndex: 1 }]);
    expect(title).toBe('Tuần từ 02/12/2026');
  });

  it('weekday: seven rows, tallest bar blue and the rest gray', () => {
    const f = TestBed.createComponent(WeekdayChart);
    f.componentRef.setInput('books', [1, 0, 5, 2, 0, 3, 1]);
    f.detectChanges();
    const rows = f.nativeElement.querySelectorAll('.sr-only table tbody tr');
    expect(rows.length).toBe(7);
    expect(rows[0].textContent).toContain('T2');
    expect(rows[6].textContent).toContain('CN');
    expect(config().data.datasets[0].backgroundColor).toEqual(
      ['#C4C9D2', '#C4C9D2', '#257DE0', '#C4C9D2', '#C4C9D2', '#C4C9D2', '#C4C9D2'],
    );
  });

  it('weekday: no blue bar when nothing sold', () => {
    const f = TestBed.createComponent(WeekdayChart);
    f.componentRef.setInput('books', [0, 0, 0, 0, 0, 0, 0]);
    f.detectChanges();
    expect(new Set(config().data.datasets[0].backgroundColor)).toEqual(new Set(['#C4C9D2']));
  });

  const traffic = [
    { date: '2026-12-01', visits: 1200, bookViews: 30 },
    { date: '2026-12-02', visits: 0, bookViews: 5 },
  ];
  function trafficChart(weekly = false) {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'browser' });
    const f = TestBed.createComponent(TrafficChart);
    f.componentRef.setInput('points', traffic);
    f.componentRef.setInput('weekly', weekly);
    f.detectChanges();
    return f;
  }

  it('traffic config: blue visit bars and orange monotone book-view line on one y axis', () => {
    trafficChart();
    const c = config();
    const [bars, line] = c.data.datasets;
    expect(bars.type).toBe('bar');
    expect(bars.backgroundColor).toBe('#257DE0');
    expect(bars.label).toBe('Lượt truy cập');
    expect(line.type).toBe('line');
    expect(line.borderColor).toBe('#F79009');
    expect(line.cubicInterpolationMode).toBe('monotone');
    expect(line.label).toBe('Lượt xem sách');
    expect(Object.keys(c.options.scales).sort()).toEqual(['x', 'y']);
    expect(c.options.plugins.legend.display).toBe(true);
    expect(c.plugins).toContain(crosshair);
    const item = { dataset: { label: 'Lượt truy cập' }, parsed: { y: 1200 }, dataIndex: 0 };
    expect(c.options.plugins.tooltip.callbacks.label(item)).toBe('Lượt truy cập: 1.200');
    expect(c.options.plugins.tooltip.callbacks.title([item])).toBe('01/12/2026');
  });

  it('traffic lists visits before book views in legend and tooltip, line still drawn over bars', () => {
    trafficChart();
    const c = config();
    const [bars, line] = c.data.datasets;
    expect(line.order).toBeLessThan(bars.order);
    // Chart.js hands legend/tooltip items sorted by draw order (line first); the sorters restore dataset order.
    const items = [{ datasetIndex: 1 }, { datasetIndex: 0 }];
    expect([...items].sort(c.options.plugins.legend.labels.sort).map((i) => i.datasetIndex)).toEqual([0, 1]);
    expect([...items].sort(c.options.plugins.tooltip.itemSort).map((i) => i.datasetIndex)).toEqual([0, 1]);
  });

  it('traffic renders a hidden table', () => {
    const rows = trafficChart().nativeElement.querySelectorAll('.sr-only table tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('01/12/2026');
    expect(rows[0].textContent).toContain('1.200');
    expect(rows[0].textContent).toContain('30');
  });

  it('weekly traffic labels the tooltip by week', () => {
    trafficChart(true);
    expect(config().options.plugins.tooltip.callbacks.title([{ dataIndex: 1 }])).toBe('Tuần từ 02/12/2026');
  });

  it('does not create charts on the server', () => {
    revenue(false, 'server');
    expect(mocked).not.toHaveBeenCalled();
  });

  it('destroys the chart with the component', () => {
    const f = revenue();
    f.destroy();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('turns animation off for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    revenue();
    expect(config().options.animation).toBe(false);
  });

  it('updates the chart when inputs change', () => {
    const f = revenue();
    const chart = mocked.mock.results[0].value as { update: ReturnType<typeof vi.fn> };
    f.componentRef.setInput('points', [points[0]]);
    f.detectChanges();
    expect(chart.update).toHaveBeenCalled();
  });

  it('revenue lines use monotone interpolation and the crosshair plugin', () => {
    revenue();
    const c = config();
    expect(c.data.datasets.map((d: any) => d.cubicInterpolationMode)).toEqual(['monotone', 'monotone']);
    expect(c.plugins).toContain(crosshair);
  });

  it('crosshair draws a 1px gray line only while the tooltip is active', () => {
    const ctx = { save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), lineWidth: 0, strokeStyle: '' };
    const chart = (active: unknown[]) => ({ ctx, chartArea: { top: 5, bottom: 150 }, tooltip: { getActiveElements: () => active } }) as never;
    crosshair.afterDatasetsDraw!(chart([]), undefined as never, {}, false);
    expect(ctx.stroke).not.toHaveBeenCalled();
    crosshair.afterDatasetsDraw!(chart([{ element: { x: 42 } }]), undefined as never, {}, false);
    expect(ctx.moveTo).toHaveBeenCalledWith(42, 5);
    expect(ctx.lineTo).toHaveBeenCalledWith(42, 150);
    expect(ctx.strokeStyle).toBe('#C4C9D2');
    expect(ctx.lineWidth).toBe(1);
    expect(ctx.stroke).toHaveBeenCalledTimes(1);
  });
});
