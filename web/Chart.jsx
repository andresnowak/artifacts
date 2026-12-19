import React, { memo, useContext, useEffect, useRef, useState } from 'react';
import { Theme } from './Workspace.jsx';
import {
  Chart, CategoryScale, LinearScale, LogarithmicScale, BarController, BarElement,
  LineController, LineElement, PointElement, Filler, Legend, Tooltip,
} from 'chart.js';
import zoom from 'chartjs-plugin-zoom';
import { axes, validData } from './plot-data.js';

Chart.register(CategoryScale, LinearScale, LogarithmicScale, BarController, BarElement,
  LineController, LineElement, PointElement, Filler, Legend, Tooltip, zoom);

const palette = ['--accent', '--orange', '--green', '--purple', '--pink', '--cyan'];
const types = ['line', 'bar', 'area', 'scatter'];

export function DataTable({ labels, series, xLabel = 'Label' }) {
  return <div className="table-wrap"><table>
    <thead><tr><th>{xLabel}</th>{Object.keys(series).map(name => <th key={name}>{name}</th>)}</tr></thead>
    <tbody>{labels.map((label, i) => <tr key={i}>
      <th scope="row">{label}</th>
      {Object.entries(series).map(([name, data]) => <td key={name}>{data[i]}</td>)}
    </tr>)}</tbody>
  </table></div>;
}

function Plot({ type, title, labels, series, xLabel, yLabel, logX: initialX, logY: initialY }) {
  const theme = useContext(Theme);
  const canvas = useRef(null);
  const [wantX, setX] = useState(initialX);
  const [wantY, setY] = useState(initialY);
  const { numeric, logX, logY, canX, canY, omitted } = axes(labels, series, wantX, wantY);
  const reset = () => Chart.getChart(canvas.current)?.resetZoom();

  useEffect(() => {
    const style = getComputedStyle(canvas.current);
    const color = name => style.getPropertyValue(name).trim();
    const font = { family: style.fontFamily, size: 11 };
    const ticks = { color: color('--muted'), font, maxRotation: 0 };
    const axisTitle = text => ({ display: !!text, text, font, color: color('--fg-secondary') });
    const chart = new Chart(canvas.current, {
      type: type === 'bar' ? 'bar' : 'line',
      data: {
        labels: logX ? labels.filter(x => x > 0) : labels,
        datasets: Object.entries(series).map(([label, values], i) => {
          const ink = color(palette[i]);
          return {
            label, borderColor: ink, backgroundColor: type === 'area' ? ink + '30' : ink,
            fill: type === 'area', showLine: type !== 'scatter',
            borderRadius: 4, maxBarThickness: 38, barThickness: 'flex', pointRadius: 3, pointHoverRadius: 5,
            data: values.flatMap((y, j) => {
              const x = numeric ? Number(labels[j]) : labels[j];
              if (logX && x <= 0) return [];
              return [{ x, y: logY && y <= 0 ? null : y }];
            }),
          };
        }),
      },
      options: {
        maintainAspectRatio: false,
        animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 250 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          zoom: { zoom: { mode: 'xy', drag: {
            enabled: true, threshold: 6, drawTime: 'afterDatasetsDraw',
            backgroundColor: color('--accent-soft'), borderColor: color('--accent'), borderWidth: 1,
          } } },
          legend: { display: Object.keys(series).length > 1, align: 'start',
            labels: { font, color: color('--fg-secondary'), boxWidth: 10, boxHeight: 10, padding: 10 } },
        },
        scales: {
          x: { type: logX ? 'logarithmic' : numeric ? 'linear' : 'category',
            title: axisTitle(xLabel), ticks, grid: { display: false }, border: { color: color('--border') } },
          y: { type: logY ? 'logarithmic' : 'linear', beginAtZero: !logY, title: axisTitle(yLabel),
            ticks, grid: { color: color('--border') }, border: { display: false } },
        },
      },
    });
    return () => chart.destroy();
  }, [type, labels, series, theme, logX, logY, numeric, xLabel, yLabel]);

  return <figure className="chart">
    <div className="chart-head">
      <figcaption>{title}</figcaption>
      <div className="plot-tools" role="group" aria-label={title + ' axes'}>
        <button disabled={!canX} title={canX ? 'Toggle logarithmic X' : 'Requires positive numeric X values'}
          aria-pressed={logX} onClick={() => setX(!logX)}>Log X</button>
        <button disabled={!canY} title={canY ? 'Toggle logarithmic Y' : 'Requires positive Y values'}
          aria-pressed={logY} onClick={() => setY(!logY)}>Log Y</button>
        <button onClick={reset} title="Reset zoom (or double-click the plot)">Reset</button>
      </div>
    </div>
    <div className="plot"><canvas ref={canvas} role="img" aria-label={title} onDoubleClick={reset} /></div>
    {omitted && <div className="plot-warning">Log scale hides non-positive values.</div>}
    <details>
      <summary>View data <span>Drag to zoom</span></summary>
      <DataTable labels={labels} series={series} xLabel={xLabel} />
    </details>
  </figure>;
}

export default memo(function ChartBlock({ type, title, labels, series, xLabel, yLabel, logX = false, logY = false }) {
  if (!types.includes(type) || typeof title !== 'string' || !validData({ labels, series }) ||
      typeof logX !== 'boolean' || typeof logY !== 'boolean' ||
      Object.keys(series).length > palette.length || [xLabel, yLabel].some(t => t != null && typeof t !== 'string')) {
    return <aside className="chart">Use a line, bar, area or scatter chart with a title, 1–1000 labels and up to six named series. Each series needs one number per label.</aside>;
  }
  return <Plot type={type} title={title} labels={labels} series={series}
    xLabel={xLabel} yLabel={yLabel} logX={logX} logY={logY} />;
});
