import {
  BarController, BarElement, CategoryScale, Chart, ChartConfiguration, Filler, LinearScale,
  LineController, LineElement, PointElement, Legend, Tooltip,
} from 'chart.js';

// The only place chart.js is imported, so it stays in the lazy dashboard chunk.
Chart.register(LineController, LineElement, PointElement, BarController, BarElement, CategoryScale, LinearScale, Filler, Legend, Tooltip);

export function createChart(canvas: HTMLCanvasElement, config: ChartConfiguration): Chart {
  return new Chart(canvas, config);
}
